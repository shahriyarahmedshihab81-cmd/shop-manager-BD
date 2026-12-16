import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Download,
  Upload,
  Plus,
  Printer,
  Copy,
  Trash2,
  Eye,
  X,
  Truck,
} from 'lucide-react';
import { useStoreData } from '../../contexts/StoreDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Order, OrderStatus, CourierName } from '../../types';
import { formatBDT, formatDateBD, exportToCSV, BD_DISTRICTS } from '../../lib/formatters';

const STATUS_LIST: ('All' | OrderStatus)[] = [
  'All',
  'Pending',
  'Confirmed',
  'On Hold',
  'Processing',
  'Packed',
  'Ready to Ship',
  'Booked',
  'In Transit',
  'Partial Delivery',
  'Delivered',
  'Returned',
  'Lost',
  'Cancelled',
];

const STATUS_BN: Record<string, string> = {
  All: 'সব অর্ডার',
  Pending: 'পেন্ডিং',
  Confirmed: 'কনফার্ম',
  'On Hold': 'হোল্ডে আছে',
  Processing: 'প্রসেসিং',
  Packed: 'প্যাক হয়েছে',
  'Ready to Ship': 'রেডি টু শিপ',
  Booked: 'বুক হয়েছে',
  'Picked Up': 'পিকআপ হয়েছে',
  'In Transit': 'পথে আছে',
  'Partial Delivery': 'আংশিক ডেলিভারি',
  Delivered: 'ডেলিভারি',
  Returned: 'ফেরত',
  Lost: 'হারিয়ে গেছে',
  Cancelled: 'ক্যানসেল',
};

export const OrdersPage: React.FC = () => {
  const { activeStore } = useAuth();
  const { orders, updateOrderStatus, deleteOrder, createOrder, bookCourierParcel } = useStoreData();
  const { showToast, confirmAction } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialStatus = (searchParams.get('status') as 'All' | OrderStatus) || 'All';
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>(initialStatus);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');

  useEffect(() => {
    const st = (searchParams.get('status') as 'All' | OrderStatus) || 'All';
    setStatusFilter(st);
    const sq = searchParams.get('search');
    if (sq !== null) setSearchQuery(sq);
  }, [searchParams]);

  const [districtFilter, setDistrictFilter] = useState('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>('Confirmed');
  const [bulkCourier, setBulkCourier] = useState<CourierName>('Steadfast');
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (districtFilter !== 'All' && o.district !== districtFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q) ||
          (o.trackingCode || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [orders, statusFilter, districtFilter, searchQuery]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredOrders.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredOrders.map((o) => o.id));
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    const ok = await confirmAction({
      title: 'বাল্ক স্ট্যাটাস আপডেট',
      message: `নির্বাচিত ${selectedIds.length}টি অর্ডারের স্ট্যাটাস "${STATUS_BN[bulkStatus] || bulkStatus}" করবেন?`,
    });
    if (!ok) return;
    for (const id of selectedIds) {
      const ord = orders.find((o) => o.id === id);
      if (ord) await updateOrderStatus(ord, bulkStatus);
    }
    setSelectedIds([]);
    showToast(`${selectedIds.length}টি অর্ডার আপডেট হয়েছে।`, 'success');
  };

  const handleBulkBook = async () => {
    if (selectedIds.length === 0) return;
    const ok = await confirmAction({
      title: `${bulkCourier}-এ বাল্ক বুকিং`,
      message: `নির্বাচিত ${selectedIds.length}টি অর্ডার ${bulkCourier} কুরিয়ারে বুক করবেন?`,
    });
    if (!ok) return;
    let count = 0;
    for (const id of selectedIds) {
      const ord = orders.find((o) => o.id === id);
      if (ord && !ord.trackingCode) {
        await bookCourierParcel(ord, bulkCourier);
        count++;
      }
    }
    setSelectedIds([]);
    showToast(`${count}টি পার্সেল ${bulkCourier}-এ বুক হয়েছে।`, 'success');
  };

  const handleDuplicate = async (ord: Order) => {
    try {
      await createOrder({
        customerName: ord.customerName,
        customerPhone: ord.customerPhone,
        altPhone: ord.altPhone,
        address: ord.address,
        district: ord.district,
        upazila: ord.upazila,
        source: ord.source || 'phone',
        items: ord.items || [],
        discount: ord.discount || 0,
        deliveryCharge: ord.deliveryCharge || 60,
        advancePaid: 0,
        paymentMethod: ord.paymentMethod || 'cod',
        notes: `ডুপ্লিকেট (${ord.orderNumber})`,
        status: 'Pending',
      });
      showToast('অর্ডারটি ডুপ্লিকেট করা হয়েছে।', 'success');
    } catch {
      showToast('ডুপ্লিকেট করতে সমস্যা হয়েছে।', 'error');
    }
  };

  const handleDelete = async (ord: Order) => {
    const ok = await confirmAction({
      title: 'অর্ডার মুছে ফেলবেন?',
      message: `অর্ডার ${ord.orderNumber} (${ord.customerName}) স্থায়ীভাবে মুছে যাবে।`,
      confirmLabel: 'হ্যাঁ, মুছে ফেলুন',
      danger: true,
    });
    if (!ok) return;
    await deleteOrder(ord.id);
    showToast('অর্ডার মুছে ফেলা হয়েছে।', 'success');
  };

  const handleExportCSV = () => {
    exportToCSV(
      `orders_${activeStore?.slug || 'store'}.csv`,
      ['অর্ডার নম্বর', 'তারিখ', 'কাস্টমার', 'ফোন', 'ঠিকানা', 'জেলা', 'মোট টাকা', 'স্ট্যাটাস', 'কুরিয়ার', 'ট্র্যাকিং'],
      filteredOrders.map((o) => [
        o.orderNumber,
        formatDateBD(o.createdAt),
        o.customerName,
        o.customerPhone,
        o.address,
        o.district || '',
        o.totalAmount,
        o.status,
        o.courierName || '',
        o.trackingCode || '',
      ])
    );
    showToast('Excel/CSV ফাইল ডাউনলোড হয়েছে।', 'success');
  };

  const handleImportCSV = async () => {
    const lines = csvText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    let imported = 0;
    for (const line of lines) {
      const [name, phone, address, district, amountStr] = line.split(',').map((s) => s?.trim() || '');
      if (!name || !phone || !address) continue;
      const amt = Number(amountStr) || 1000;
      await createOrder({
        customerName: name,
        customerPhone: phone,
        address,
        district: district || 'ঢাকা',
        source: 'website',
        items: [{ productId: 'imported', name: 'ইম্পোর্টেড প্রোডাক্ট', quantity: 1, unitPrice: amt, total: amt }],
        discount: 0,
        deliveryCharge: 60,
        advancePaid: 0,
        paymentMethod: 'cod',
        status: 'Pending',
      });
      imported++;
    }
    setImportOpen(false);
    setCsvText('');
    showToast(`${imported}টি অর্ডার ইম্পোর্ট হয়েছে।`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* Status Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STATUS_LIST.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setSearchParams(st === 'All' ? {} : { status: st });
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
              statusFilter === st
                ? 'bg-[#07865F] text-white'
                : 'bg-white border border-[#E5E7EB] text-slate-600 hover:text-[#172033]'
            }`}
          >
            {STATUS_BN[st] || st}
          </button>
        ))}
      </div>

      {/* Filter & Action Toolbar */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="অর্ডার নম্বর, মোবাইল, নাম বা ট্র্যাকিং কোড"
              className="w-full pl-9 pr-3 py-2 border border-[#E5E7EB] rounded-lg text-xs focus:outline-none focus:border-[#07865F]"
            />
          </div>
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="px-3 py-2 border border-[#E5E7EB] rounded-lg text-xs font-medium bg-white"
          >
            <option value="All">সব জেলা</option>
            {BD_DISTRICTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E5E7EB] hover:bg-slate-50 text-xs font-semibold rounded-lg"
          >
            <Upload className="w-3.5 h-3.5" /> CSV ইম্পোর্ট
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E5E7EB] hover:bg-slate-50 text-xs font-semibold rounded-lg"
          >
            <Download className="w-3.5 h-3.5" /> এক্সপোর্ট
          </button>
          <Link
            to="/dashboard/orders/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#07865F] hover:bg-[#066d4d] text-white text-xs font-semibold rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" /> নতুন অর্ডার
          </Link>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-emerald-50 border border-[#07865F]/30 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-[#07865F]">{selectedIds.length}টি অর্ডার নির্বাচিত</span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as OrderStatus)}
              className="px-2.5 py-1.5 border border-[#E5E7EB] rounded-lg text-xs bg-white"
            >
              {STATUS_LIST.filter((s) => s !== 'All').map((s) => (
                <option key={s} value={s}>{STATUS_BN[s] || s}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleBulkUpdate}
              className="px-3 py-1.5 bg-[#07865F] text-white text-xs font-semibold rounded-lg"
            >
              স্ট্যাটাস আপডেট
            </button>
            <select
              value={bulkCourier}
              onChange={(e) => setBulkCourier(e.target.value as CourierName)}
              className="px-2.5 py-1.5 border border-[#E5E7EB] rounded-lg text-xs bg-white"
            >
              {['Steadfast', 'Pathao', 'RedX', 'Paperfly', 'CarryBee'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleBulkBook}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg"
            >
              <Truck className="w-3.5 h-3.5" /> বাল্ক বুকিং
            </button>
          </div>
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-600">কোনো অর্ডার পাওয়া যায়নি</p>
            <p className="text-xs text-slate-400 mt-1">ফিল্টার পরিবর্তন করুন অথবা নতুন অর্ডার তৈরি করুন।</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-[#E5E7EB]">
                <tr>
                  <th className="py-3 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === filteredOrders.length && filteredOrders.length > 0}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="py-3 px-3">অর্ডার</th>
                  <th className="py-3 px-3">কাস্টমার</th>
                  <th className="py-3 px-3">প্রোডাক্ট</th>
                  <th className="py-3 px-3">স্ট্যাটাস</th>
                  <th className="py-3 px-3">ফ্রড চেক</th>
                  <th className="py-3 px-3 text-right">মোট</th>
                  <th className="py-3 px-4 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredOrders.map((o) => {
                  const riskColor =
                    o.riskLevel === 'High Risk'
                      ? 'text-red-700'
                      : o.riskLevel === 'Medium Risk'
                        ? 'text-amber-700'
                        : 'text-[#07865F]';
                  const firstItem = o.items?.[0];
                  return (
                    <tr key={o.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(o.id)}
                          onChange={() => toggleSelect(o.id)}
                        />
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-mono-num font-bold text-[#07865F] text-xs">{o.orderNumber}</p>
                        <p className="text-[11px] text-slate-400">{formatDateBD(o.createdAt)}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-xs text-[#172033]">{o.customerName}</p>
                        <p className="text-[11px] font-mono-num text-slate-500">{o.customerPhone}</p>
                        <p className="text-[11px] text-slate-400 truncate max-w-[180px]">{o.district || o.address}</p>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        {firstItem ? (
                          <>
                            <p className="font-medium truncate max-w-[180px]">
                              {firstItem.name} x{firstItem.quantity}
                            </p>
                            {(o.items?.length || 0) > 1 && (
                              <p className="text-[11px] text-slate-400">আরও {(o.items?.length || 1) - 1}টি প্রোডাক্ট</p>
                            )}
                          </>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={o.status}
                          onChange={(e) => updateOrderStatus(o, e.target.value as OrderStatus)}
                          className="text-xs font-semibold border border-[#E5E7EB] rounded-md px-2 py-1 bg-white"
                        >
                          {STATUS_LIST.filter((s) => s !== 'All').map((st) => (
                            <option key={st} value={st}>{STATUS_BN[st] || st}</option>
                          ))}
                        </select>
                        {o.trackingCode && (
                          <p className="text-[10px] font-mono-num text-slate-400 mt-0.5">
                            {o.courierName}: {o.trackingCode}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <span className={`font-semibold tabular-nums ${riskColor}`}>
                          {o.riskLevel === 'High Risk' ? 'উচ্চ ঝুঁকি' : o.riskLevel === 'Medium Risk' ? 'মাঝারি ঝুঁকি' : 'নিরাপদ'}{' '}
                          ({100 - (o.fraudScore || 10)}%)
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <p className="font-mono-num font-bold text-xs">{formatBDT(o.totalAmount)}</p>
                        <p className="text-[10px] text-slate-400 uppercase">{o.paymentMethod || 'COD'}</p>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailOrder(o)}
                            className="p-1.5 text-slate-500 hover:text-[#07865F] rounded"
                            title="বিস্তারিত"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(o)}
                            className="p-1.5 text-slate-500 hover:text-[#07865F] rounded"
                            title="ইনভয়েস প্রিন্ট"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(o)}
                            className="p-1.5 text-slate-500 hover:text-sky-600 rounded"
                            title="ডুপ্লিকেট"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(o)}
                            className="p-1.5 text-slate-500 hover:text-red-600 rounded"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 border border-[#E5E7EB] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB] no-print">
              <h3 className="font-bold text-sm">ইনভয়েস প্রিভিউ</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#07865F] text-white text-xs font-semibold rounded-lg"
                >
                  <Printer className="w-3.5 h-3.5" /> প্রিন্ট / PDF
                </button>
                <button type="button" onClick={() => setInvoiceOrder(null)} className="p-1 text-slate-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="mt-4 space-y-4 text-sm">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="text-lg font-bold text-[#172033]">{activeStore?.name}</h4>
                  <p className="text-xs text-slate-500">{activeStore?.address}</p>
                  <p className="text-xs text-slate-500">{activeStore?.phone}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono-num font-bold text-[#07865F]">{invoiceOrder.orderNumber}</p>
                  <p className="text-xs text-slate-500">{formatDateBD(invoiceOrder.createdAt)}</p>
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-[#E5E7EB] text-xs space-y-1">
                <p className="font-bold">{invoiceOrder.customerName}</p>
                <p className="font-mono-num">{invoiceOrder.customerPhone}</p>
                <p>{invoiceOrder.address}</p>
              </div>
              <table className="w-full text-xs border-t border-b border-[#E5E7EB]">
                <thead>
                  <tr className="text-slate-500 border-b border-[#E5E7EB]">
                    <th className="py-2 text-left">প্রোডাক্ট</th>
                    <th className="py-2 text-center">পরিমাণ</th>
                    <th className="py-2 text-right">মোট</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {(invoiceOrder.items || []).map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2">{it.name}</td>
                      <td className="py-2 text-center font-mono-num">{it.quantity}</td>
                      <td className="py-2 text-right font-mono-num">{formatBDT(it.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-1 text-xs text-right">
                <p>ডেলিভারি চার্জ: <span className="font-mono-num">{formatBDT(invoiceOrder.deliveryCharge)}</span></p>
                {(invoiceOrder.discount || 0) > 0 && (
                  <p>ডিসকাউন্ট: <span className="font-mono-num">-{formatBDT(invoiceOrder.discount)}</span></p>
                )}
                {(invoiceOrder.advancePaid || 0) > 0 && (
                  <p>অগ্রিম: <span className="font-mono-num">-{formatBDT(invoiceOrder.advancePaid)}</span></p>
                )}
                <p className="text-base font-bold text-[#07865F] pt-1">
                  মোট প্রদেয় (COD): <span className="font-mono-num">{formatBDT(invoiceOrder.totalAmount - (invoiceOrder.advancePaid || 0))}</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 border border-[#E5E7EB] shadow-xl space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-[#E5E7EB]">
              <h3 className="font-bold text-sm">অর্ডার বিস্তারিত · {detailOrder.orderNumber}</h3>
              <button type="button" onClick={() => setDetailOrder(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="text-xs space-y-2">
              <p><strong>কাস্টমার:</strong> {detailOrder.customerName} ({detailOrder.customerPhone})</p>
              <p><strong>ঠিকানা:</strong> {detailOrder.address} ({detailOrder.district})</p>
              <p><strong>স্ট্যাটাস:</strong> {STATUS_BN[detailOrder.status] || detailOrder.status}</p>
              <p><strong>কুরিয়ার:</strong> {detailOrder.courierName || 'এখনো বুক হয়নি'} {detailOrder.trackingCode ? `(${detailOrder.trackingCode})` : ''}</p>
              <p><strong>স্টক আপডেট:</strong> {detailOrder.stockDeducted ? 'স্টক থেকে কাটা হয়েছে' : 'কাটা হয়নি'}</p>
              {detailOrder.notes && <p><strong>নোট:</strong> {detailOrder.notes}</p>}
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 border border-[#E5E7EB] space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm">বাল্ক অর্ডার CSV ইম্পোর্ট</h3>
              <button type="button" onClick={() => setImportOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-500">
              প্রতি লাইনে লিখুন: <code className="bg-slate-100 px-1">নাম, মোবাইল, ঠিকানা, জেলা, মোট টাকা</code>
            </p>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={'রহিম উদ্দিন, 01711223344, মিরপুর ১০, ঢাকা, 1450\nসালমা বেগম, 01811223344, আগ্রাবাদ, চট্টগ্রাম, 2650'}
              className="w-full p-3 border border-[#E5E7EB] rounded-lg text-xs font-mono-num"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setImportOpen(false)} className="px-4 py-2 text-xs bg-slate-100 rounded-lg">
                বাতিল
              </button>
              <button type="button" onClick={handleImportCSV} className="px-4 py-2 text-xs bg-[#07865F] text-white font-semibold rounded-lg">
                ইম্পোর্ট করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
