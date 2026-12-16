import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Truck, Printer, CheckCircle2, AlertTriangle, RefreshCw, X } from 'lucide-react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useStoreData } from '../../contexts/StoreDataContext';
import { useToast } from '../../contexts/ToastContext';
import { CourierName, CourierParcel, Order } from '../../types';
import { formatBDT, formatDateBD } from '../../lib/formatters';

interface DeliveryCourierPageProps {
  initialSection?: 'delivery' | 'returns' | 'accounts';
}

type DeliveryTabKey =
  | 'parcels'
  | 'pending_booking'
  | 'unbooked'
  | 'pickup_pending'
  | 'in_transit'
  | 'delivered'
  | 'issues'
  | 'packing_desk'
  | 'pickup_check'
  | 'rider_delivery';

export const DeliveryCourierPage: React.FC<DeliveryCourierPageProps> = ({ initialSection = 'delivery' }) => {
  const { activeStore } = useAuth();
  const { orders, parcels, bookCourierParcel, updateOrderStatus, addTransaction } = useStoreData();
  const { showToast, confirmAction } = useToast();
  const [searchParams] = useSearchParams();

  const [section, setSection] = useState<'delivery' | 'returns' | 'accounts'>(initialSection);
  const [deliveryTab, setDeliveryTab] = useState<DeliveryTabKey>('pending_booking');
  const [returnsTab, setReturnsTab] = useState<'coming' | 'at_risk' | 'received' | 'lost'>('coming');
  const [accountsTab, setAccountsTab] = useState<'reconcile' | 'claims'>('reconcile');
  const [selectedCourier, setSelectedCourier] = useState<CourierName>('Steadfast');
  const [bookingOrderId, setBookingOrderId] = useState<string | null>(null);
  const [labelParcel, setLabelParcel] = useState<CourierParcel | null>(null);
  const [reconcileParcel, setReconcileParcel] = useState<CourierParcel | null>(null);
  const [receivedInput, setReceivedInput] = useState('');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (!t) return;
    if (section === 'delivery') {
      setDeliveryTab(t as DeliveryTabKey);
    } else if (section === 'returns' && ['coming', 'at_risk', 'received', 'lost'].includes(t)) {
      setReturnsTab(t as typeof returnsTab);
    } else if (section === 'accounts' && ['reconcile', 'claims'].includes(t)) {
      setAccountsTab(t as typeof accountsTab);
    }
  }, [searchParams, section]);

  const pendingBookingOrders = useMemo(
    () => orders.filter((o) => ['Confirmed', 'Processing', 'Ready to Ship', 'Packed'].includes(o.status)),
    [orders]
  );

  const returnedOrders = useMemo(() => orders.filter((o) => o.status === 'Returned'), [orders]);

  const codStats = useMemo(() => {
    const totalExpected = parcels.reduce((s, p) => s + p.expectedCod, 0);
    const totalReceived = parcels.reduce((s, p) => s + p.receivedCod, 0);
    const pendingDue = parcels
      .filter((p) => p.reconciliationStatus === 'pending')
      .reduce((s, p) => s + p.expectedCod, 0);
    const shortTotal = parcels
      .filter((p) => p.reconciliationStatus === 'short')
      .reduce((s, p) => s + Math.max(0, p.expectedCod - p.receivedCod), 0);
    return { totalExpected, totalReceived, pendingDue, shortTotal };
  }, [parcels]);

  const handleBookSingle = async (ord: Order) => {
    setBookingOrderId(ord.id);
    try {
      const pcl = await bookCourierParcel(ord, selectedCourier);
      showToast(
        `${selectedCourier}-এ পার্সেল বুক হয়েছে!`,
        'success',
        `ট্র্যাকিং: ${pcl.trackingCode} (${pcl.mode === 'demo' ? 'Demo Mode' : 'Live API'})`
      );
    } catch (err) {
      showToast('বুকিং ব্যর্থ হয়েছে', 'error', err instanceof Error ? err.message : '');
    } finally {
      setBookingOrderId(null);
    }
  };

  const handleSyncParcelStatus = async (pcl: CourierParcel, nextStatus: CourierParcel['status']) => {
    if (!activeStore) return;
    await updateDoc(doc(db, 'stores', activeStore.id, 'courier_parcels', pcl.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    const ord = orders.find((o) => o.id === pcl.orderId);
    if (ord) {
      if (nextStatus === 'Delivered') await updateOrderStatus(ord, 'Delivered');
      else if (nextStatus === 'In Transit') await updateOrderStatus(ord, 'In Transit');
      else if (nextStatus === 'Returned') await updateOrderStatus(ord, 'Returned');
    }
    showToast(`পার্সেল স্ট্যাটাস "${nextStatus}" আপডেট হয়েছে।`, 'success');
  };

  const handleSaveReconciliation = async () => {
    if (!activeStore || !reconcileParcel) return;
    const received = Number(receivedInput) || 0;
    const diff = received - reconcileParcel.expectedCod;
    const recStatus: CourierParcel['reconciliationStatus'] =
      diff === 0 ? 'matched' : diff < 0 ? 'short' : 'excess';

    await updateDoc(doc(db, 'stores', activeStore.id, 'courier_parcels', reconcileParcel.id), {
      receivedCod: received,
      reconciliationStatus: recStatus,
      updatedAt: serverTimestamp(),
    });

    if (received > 0) {
      await addTransaction({
        type: 'cod_settlement',
        category: `${reconcileParcel.courier} COD সেটেলমেন্ট`,
        amount: received,
        description: `ট্র্যাকিং ${reconcileParcel.trackingCode}`,
        referenceId: reconcileParcel.id,
        date: new Date().toISOString().slice(0, 10),
      });
    }

    setReconcileParcel(null);
    showToast('COD টাকা মেলানো সেভ হয়েছে।', 'success');
  };

  const handleClaimShortage = async (pcl: CourierParcel) => {
    if (!activeStore) return;
    const ok = await confirmAction({
      title: 'কুরিয়ার দাবি (Claim) সাবমিট করবেন?',
      message: `${pcl.courier} পার্সেল ${pcl.trackingCode}-এ ${formatBDT(pcl.expectedCod - pcl.receivedCod)} ঘাটতির জন্য দাবি রেকর্ড করবেন?`,
    });
    if (!ok) return;
    await updateDoc(doc(db, 'stores', activeStore.id, 'courier_parcels', pcl.id), {
      reconciliationStatus: 'claimed',
      updatedAt: serverTimestamp(),
    });
    showToast('ঘাটতি দাবি (Claim) রেকর্ড হয়েছে।', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Top Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E7EB] rounded-lg">
          <button
            type="button"
            onClick={() => setSection('delivery')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${
              section === 'delivery' ? 'bg-[#07865F] text-white' : 'text-slate-600'
            }`}
          >
            ডেলিভারি ও পার্সেল বুকিং
          </button>
          <button
            type="button"
            onClick={() => setSection('returns')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${
              section === 'returns' ? 'bg-[#07865F] text-white' : 'text-slate-600'
            }`}
          >
            ফেরত ({returnedOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('accounts')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${
              section === 'accounts' ? 'bg-[#07865F] text-white' : 'text-slate-600'
            }`}
          >
            কুরিয়ার হিসাব (COD)
          </button>
        </div>

        <p className="text-xs text-slate-500">
          সক্রিয় কুরিয়ার মোড: <strong className="text-[#07865F]">Demo Adapter</strong> (সেটিংস / .env-এ API Key যুক্ত করলে Live হবে)
        </p>
      </div>

      {section === 'delivery' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E7EB] rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                ['parcels', `সব পার্সেল (${parcels.length})`],
                ['pending_booking', `বুকিং বাকি (${pendingBookingOrders.length})`],
                ['unbooked', `বুকিং হয়নি (${orders.filter((o) => o.status === 'Confirmed').length})`],
                ['pickup_pending', `পিকআপ বাকি (${parcels.filter((p) => p.status === 'Booked' || p.status === 'Pickup Pending').length})`],
                ['in_transit', `পথে আছে (${parcels.filter((p) => p.status === 'In Transit').length})`],
                ['delivered', `ডেলিভারি হয়েছে (${parcels.filter((p) => p.status === 'Delivered').length})`],
                ['issues', `ডেলিভারি সমস্যা (${parcels.filter((p) => p.status === 'Issue').length})`],
                ['packing_desk', 'প্যাকিং ডেস্ক'],
                ['pickup_check', 'পিকআপ চেক'],
                ['rider_delivery', 'রাইডার ডেলিভারি'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDeliveryTab(id as DeliveryTabKey)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                    deliveryTab === id ? 'bg-emerald-50 text-[#07865F] border border-[#07865F]/30' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">কুরিয়ার:</span>
              <select
                value={selectedCourier}
                onChange={(e) => setSelectedCourier(e.target.value as CourierName)}
                className="px-3 py-1.5 border border-[#E5E7EB] rounded-lg text-xs font-semibold bg-white"
              >
                {['Steadfast', 'Pathao', 'RedX', 'Paperfly', 'CarryBee'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {(deliveryTab === 'pending_booking' || deliveryTab === 'unbooked' || deliveryTab === 'packing_desk') ? (
            <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
              {pendingBookingOrders.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  {deliveryTab === 'packing_desk'
                    ? 'প্যাকিংয়ের জন্য কোনো কনফার্মড অর্ডার নেই।'
                    : 'বুকিংয়ের জন্য কোনো কনফার্মড অর্ডার বাকি নেই।'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-[#E5E7EB]">
                      <tr>
                        <th className="py-3 px-4">অর্ডার</th>
                        <th className="py-3 px-4">কাস্টমার ও ঠিকানা</th>
                        <th className="py-3 px-4">COD পরিমাণ</th>
                        <th className="py-3 px-4 text-right">বুকিং</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {pendingBookingOrders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="py-3 px-4 font-mono-num font-bold text-xs text-[#07865F]">{ord.orderNumber}</td>
                          <td className="py-3 px-4 text-xs">
                            <p className="font-semibold">{ord.customerName} · {ord.customerPhone}</p>
                            <p className="text-slate-500">{ord.address} ({ord.district})</p>
                          </td>
                          <td className="py-3 px-4 font-mono-num font-bold text-xs">
                            {formatBDT(ord.totalAmount - (ord.advancePaid || 0))}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              disabled={bookingOrderId === ord.id}
                              onClick={() => handleBookSingle(ord)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#07865F] hover:bg-[#066d4d] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              {bookingOrderId === ord.id ? 'বুক হচ্ছে...' : `${selectedCourier}-এ বুক করুন`}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-[#E5E7EB]">
                    <tr>
                      <th className="py-3 px-4">ট্র্যাকিং কোড</th>
                      <th className="py-3 px-4">অর্ডার ও কাস্টমার</th>
                      <th className="py-3 px-4">কুরিয়ার</th>
                      <th className="py-3 px-4">স্ট্যাটাস সিঙ্ক</th>
                      <th className="py-3 px-4 text-right">COD</th>
                      <th className="py-3 px-4 text-right">লেবেল</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {parcels
                      .filter((p) => {
                        if (deliveryTab === 'pickup_pending' || deliveryTab === 'pickup_check') {
                          return p.status === 'Booked' || p.status === 'Pickup Pending';
                        }
                        if (deliveryTab === 'in_transit' || deliveryTab === 'rider_delivery') return p.status === 'In Transit';
                        if (deliveryTab === 'delivered') return p.status === 'Delivered';
                        if (deliveryTab === 'issues') return p.status === 'Issue';
                        return true;
                      })
                      .map((pcl) => (
                        <tr key={pcl.id}>
                          <td className="py-3 px-4">
                            <p className="font-mono-num font-bold text-xs text-[#07865F]">{pcl.trackingCode}</p>
                            <p className="text-[10px] text-slate-400">{pcl.mode === 'demo' ? 'Demo Mode' : 'Live'}</p>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <p className="font-semibold">{pcl.orderNumber} · {pcl.recipientName}</p>
                            <p className="text-slate-400 font-mono-num">{pcl.recipientPhone}</p>
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">{pcl.courier}</td>
                          <td className="py-3 px-4">
                            <select
                              value={pcl.status}
                              onChange={(e) => handleSyncParcelStatus(pcl, e.target.value as CourierParcel['status'])}
                              className="px-2 py-1 border border-[#E5E7EB] rounded text-xs bg-white"
                            >
                              {['Booked', 'Pickup Pending', 'In Transit', 'Delivered', 'Issue', 'Returned', 'Cancelled'].map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right font-mono-num text-xs font-bold">{formatBDT(pcl.expectedCod)}</td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setLabelParcel(pcl)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E5E7EB] rounded-lg text-xs font-semibold hover:bg-slate-50"
                            >
                              <Printer className="w-3.5 h-3.5" /> লেবেল
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {section === 'returns' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['coming', 'ফেরত আসছে'],
                ['at_risk', 'হারিয়ে যেতে পারে'],
                ['received', 'বুঝে নেওয়া হয়েছে'],
                ['lost', 'হারিয়ে গেছে'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setReturnsTab(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  returnsTab === k ? 'bg-[#07865F] text-white' : 'bg-white border border-[#E5E7EB]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
              <h3 className="text-sm font-bold">ফেরত আসা অর্ডার ও রিটার্ন ম্যানেজমেন্ট</h3>
            </div>
            {(() => {
              const filteredReturns =
                returnsTab === 'lost'
                  ? orders.filter((o) => o.status === 'Lost')
                  : returnsTab === 'at_risk'
                    ? orders.filter((o) => o.status === 'Returned' && !o.stockDeducted)
                    : returnedOrders;
              if (filteredReturns.length === 0) {
                return (
                  <div className="p-10 text-center text-xs text-slate-500">
                    এই বিভাগে কোনো রিটার্ন বা হারানো অর্ডার নেই।
                  </div>
                );
              }
              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-[#E5E7EB]">
                      <tr>
                        <th className="py-3 px-4">অর্ডার</th>
                        <th className="py-3 px-4">কাস্টমার</th>
                        <th className="py-3 px-4">কুরিয়ার</th>
                        <th className="py-3 px-4">মোট টাকা</th>
                        <th className="py-3 px-4">তারিখ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredReturns.map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 px-4 font-mono-num font-bold text-xs text-red-600">{o.orderNumber}</td>
                          <td className="py-3 px-4 text-xs">{o.customerName} · {o.district}</td>
                          <td className="py-3 px-4 text-xs">{o.courierName || '-'}</td>
                          <td className="py-3 px-4 font-mono-num text-xs font-semibold">{formatBDT(o.totalAmount)}</td>
                          <td className="py-3 px-4 text-xs text-slate-500">{formatDateBD(o.updatedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {section === 'accounts' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['reconcile', 'টাকা মেলানো'],
                ['claims', `দাবি (${parcels.filter((p) => p.reconciliationStatus === 'short' || p.reconciliationStatus === 'claimed').length})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setAccountsTab(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  accountsTab === k ? 'bg-[#07865F] text-white' : 'bg-white border border-[#E5E7EB] text-slate-600'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
              <p className="text-xs text-slate-500">মোট COD পাওনা</p>
              <p className="text-xl font-bold font-mono-num mt-1">{formatBDT(codStats.totalExpected)}</p>
            </div>
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
              <p className="text-xs text-slate-500">পেমেন্ট পাওয়া গেছে</p>
              <p className="text-xl font-bold font-mono-num text-[#07865F] mt-1">{formatBDT(codStats.totalReceived)}</p>
            </div>
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
              <p className="text-xs text-slate-500">পেমেন্ট বাকি</p>
              <p className="text-xl font-bold font-mono-num text-amber-600 mt-1">{formatBDT(codStats.pendingDue)}</p>
            </div>
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
              <p className="text-xs text-slate-500">কম এসেছে (ঘাটতি)</p>
              <p className="text-xl font-bold font-mono-num text-red-600 mt-1">{formatBDT(codStats.shortTotal)}</p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {accountsTab === 'claims' ? 'কুরিয়ার ঘাটতি ও দাবি (Claims)' : 'পার্সেল অনুযায়ী COD টাকা মেলানো'}
              </h3>
              <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                <RefreshCw className="w-3.5 h-3.5" /> Expected বনাম Received তুলনা
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-[#E5E7EB]">
                  <tr>
                    <th className="py-3 px-4">অর্ডার / ট্র্যাকিং</th>
                    <th className="py-3 px-4">কুরিয়ার</th>
                    <th className="py-3 px-4 text-right">পাওয়ার কথা</th>
                    <th className="py-3 px-4 text-right">পেয়েছি</th>
                    <th className="py-3 px-4">অবস্থা</th>
                    <th className="py-3 px-4 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {parcels
                    .filter((pcl) =>
                      accountsTab === 'claims'
                        ? pcl.reconciliationStatus === 'short' || pcl.reconciliationStatus === 'claimed'
                        : true
                    )
                    .map((pcl) => {
                    const diff = pcl.receivedCod - pcl.expectedCod;
                    return (
                      <tr key={pcl.id}>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-mono-num font-bold">{pcl.orderNumber}</p>
                          <p className="text-slate-400 font-mono-num">{pcl.trackingCode}</p>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">{pcl.courier}</td>
                        <td className="py-3 px-4 text-right font-mono-num text-xs">{formatBDT(pcl.expectedCod)}</td>
                        <td className="py-3 px-4 text-right font-mono-num text-xs font-bold">{formatBDT(pcl.receivedCod)}</td>
                        <td className="py-3 px-4 text-xs">
                          {pcl.reconciliationStatus === 'matched' && (
                            <span className="inline-flex items-center gap-1 text-[#07865F] font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> মিলেছে
                            </span>
                          )}
                          {pcl.reconciliationStatus === 'short' && (
                            <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                              <AlertTriangle className="w-3.5 h-3.5" /> কম ({formatBDT(Math.abs(diff))})
                            </span>
                          )}
                          {pcl.reconciliationStatus === 'claimed' && (
                            <span className="text-amber-700 font-semibold">দাবি করা হয়েছে</span>
                          )}
                          {pcl.reconciliationStatus === 'pending' && (
                            <span className="text-slate-500">অপেক্ষমাণ</span>
                          )}
                          {pcl.reconciliationStatus === 'excess' && (
                            <span className="text-sky-700 font-semibold">বেশি (+{formatBDT(diff)})</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setReconcileParcel(pcl);
                              setReceivedInput(String(pcl.receivedCod || pcl.expectedCod));
                            }}
                            className="px-2.5 py-1 bg-[#07865F] text-white text-xs font-semibold rounded"
                          >
                            টাকা মেলান
                          </button>
                          {pcl.reconciliationStatus === 'short' && (
                            <button
                              type="button"
                              onClick={() => handleClaimShortage(pcl)}
                              className="px-2.5 py-1 bg-red-50 text-red-700 text-xs font-semibold rounded"
                            >
                              দাবি করুন
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Courier Label Print Modal */}
      {labelParcel && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 border border-[#E5E7EB] space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-[#E5E7EB] no-print">
              <h3 className="font-bold text-sm">কুরিয়ার লেবেল</h3>
              <button type="button" onClick={() => setLabelParcel(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="border-2 border-dashed border-slate-300 p-4 rounded-lg space-y-2 text-xs">
              <div className="flex justify-between font-bold text-sm">
                <span>{labelParcel.courier}</span>
                <span className="font-mono-num">{labelParcel.orderNumber}</span>
              </div>
              <p className="font-mono-num text-center py-2 bg-slate-100 rounded font-bold tracking-widest">
                ||| {labelParcel.trackingCode} |||
              </p>
              <p><strong>প্রাপক:</strong> {labelParcel.recipientName}</p>
              <p className="font-mono-num"><strong>মোবাইল:</strong> {labelParcel.recipientPhone}</p>
              <p className="text-sm font-bold pt-2 border-t border-slate-200 flex justify-between">
                <span>COD পরিমাণ:</span>
                <span className="font-mono-num">{formatBDT(labelParcel.expectedCod)}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2 bg-[#07865F] text-white text-xs font-bold rounded-lg no-print"
            >
              লেবেল প্রিন্ট করুন
            </button>
          </div>
        </div>
      )}

      {/* Reconcile Modal */}
      {reconcileParcel && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 border border-[#E5E7EB] space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm">COD টাকা মেলানো · {reconcileParcel.orderNumber}</h3>
              <button type="button" onClick={() => setReconcileParcel(null)}><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-500">
              পাওয়ার কথা (Expected COD): <strong className="font-mono-num">{formatBDT(reconcileParcel.expectedCod)}</strong>
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">কুরিয়ার থেকে পাওয়া টাকা (৳)</label>
              <input
                type="number"
                min={0}
                value={receivedInput}
                onChange={(e) => setReceivedInput(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono-num"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReconcileParcel(null)} className="px-3 py-2 text-xs bg-slate-100 rounded-lg">
                বাতিল
              </button>
              <button type="button" onClick={handleSaveReconciliation} className="px-4 py-2 text-xs bg-[#07865F] text-white font-semibold rounded-lg">
                সেভ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
