import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, Search, Plus, Phone, MapPin, Eye, X, ShieldAlert, Download } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useStoreData } from '../../contexts/StoreDataContext';
import { useToast } from '../../contexts/ToastContext';
import { Customer } from '../../types';
import {
  analyzeCustomerFraud,
  BD_DISTRICTS,
  createSafeId,
  exportToCSV,
  formatBDT,
  formatDateBD,
  normalizeBDPhone,
} from '../../lib/formatters';

export const CustomersPage: React.FC = () => {
  const { activeStore } = useAuth();
  const { customers, orders } = useStoreData();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState<'all' | 'repeat' | 'risky'>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Add/Edit form
  const [editing, setEditing] = useState<Customer | null>(null);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cAddress, setCAddress] = useState('');
  const [cDistrict, setCDistrict] = useState('ঢাকা');
  const [cNotes, setCNotes] = useState('');

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      openAdd();
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  function openAdd() {
    setEditing(null);
    setCName('');
    setCPhone('');
    setCAddress('');
    setCDistrict('ঢাকা');
    setCNotes('');
    setModalOpen(true);
  }

  function openEdit(c: Customer) {
    setEditing(c);
    setCName(c.name);
    setCPhone(c.phone);
    setCAddress(c.address || '');
    setCDistrict(c.district || 'ঢাকা');
    setCNotes(c.notes || '');
    setModalOpen(true);
  }

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (tagFilter === 'repeat' && c.totalOrders < 2) return false;
      if (tagFilter === 'risky' && c.returnedOrders === 0 && c.cancelledOrders < 2) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.address || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [customers, tagFilter, search]);

  const customerOrders = useMemo(() => {
    if (!selectedCustomer) return [];
    const norm = normalizeBDPhone(selectedCustomer.phone);
    return orders.filter((o) => normalizeBDPhone(o.customerPhone) === norm);
  }, [selectedCustomer, orders]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore) return;
    if (!cName.trim() || !cPhone.trim()) {
      showToast('কাস্টমারের নাম ও ফোন নম্বর দিন।', 'error');
      return;
    }
    const normPhone = normalizeBDPhone(cPhone);
    try {
      if (editing) {
        await updateDoc(doc(db, 'stores', activeStore.id, 'customers', editing.id), {
          name: cName.trim(),
          phone: normPhone,
          address: cAddress.trim(),
          district: cDistrict,
          notes: cNotes.trim(),
          updatedAt: serverTimestamp(),
        });
        showToast('কাস্টমারের তথ্য আপডেট হয়েছে।', 'success');
      } else {
        const id = createSafeId('cust');
        await setDoc(doc(db, 'stores', activeStore.id, 'customers', id), {
          id,
          storeId: activeStore.id,
          name: cName.trim(),
          phone: normPhone,
          address: cAddress.trim(),
          district: cDistrict,
          totalOrders: 0,
          deliveredOrders: 0,
          returnedOrders: 0,
          cancelledOrders: 0,
          totalSpent: 0,
          tags: [],
          notes: cNotes.trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('নতুন কাস্টমার যুক্ত হয়েছে।', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `stores/${activeStore.id}/customers`);
    }
  };

  const handleExport = () => {
    exportToCSV(
      'customers',
      ['নাম', 'মোবাইল', 'জেলা', 'মোট অর্ডার', 'ডেলিভারি', 'ফেরত', 'মোট কেনাকাটা'],
      filtered.map((c) => [
        c.name,
        c.phone,
        c.district || '-',
        c.totalOrders,
        c.deliveredOrders,
        c.returnedOrders,
        c.totalSpent,
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172033]">কাস্টমার তালিকা ও CRM</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            প্রতিটি কাস্টমারের অর্ডার হিস্ট্রি, ডেলিভারি সফলতা ও ঝুঁকির মাত্রা দেখুন
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" /> CSV ডাউনলোড
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" /> নতুন কাস্টমার
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="নাম, মোবাইল নম্বর বা ঠিকানা দিয়ে খুঁজুন..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#07865F]"
          />
        </div>
        <div className="flex items-center gap-2">
          {(
            [
              ['all', `সব (${customers.length})`],
              ['repeat', 'রিপিট কাস্টমার'],
              ['risky', 'ফেরত ঝুঁকিপূর্ণ'],
            ] as ['all' | 'repeat' | 'risky', string][]
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTagFilter(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tagFilter === k ? 'bg-[#07865F] text-white' : 'bg-slate-50 text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-[#E5E7EB] text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">কাস্টমার</th>
                <th className="py-3 px-3 font-semibold">এলাকা</th>
                <th className="py-3 px-3 font-semibold">মোট অর্ডার</th>
                <th className="py-3 px-3 font-semibold">ডেলিভারি / ফেরত</th>
                <th className="py-3 px-3 font-semibold">ঝুঁকি যাচাই</th>
                <th className="py-3 px-3 font-semibold">মোট খরচ</th>
                <th className="py-3 px-4 font-semibold text-right">বিস্তারিত</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    কোনো কাস্টমার পাওয়া যায়নি
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const fraud = analyzeCustomerFraud(c.phone, orders);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#172033]">{c.name}</p>
                        <p className="text-[11px] font-mono-num text-slate-500">{c.phone}</p>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        <p>{c.district || '-'}</p>
                        {c.address && <p className="text-[11px] text-slate-400 truncate max-w-[180px]">{c.address}</p>}
                      </td>
                      <td className="py-3 px-3 font-mono-num font-bold">{c.totalOrders}</td>
                      <td className="py-3 px-3 font-mono-num">
                        <span className="text-[#07865F]">{c.deliveredOrders} ডেলিভারি</span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className="text-red-600">{c.returnedOrders} ফেরত</span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${
                            fraud.riskLevel === 'High Risk'
                              ? 'bg-red-50 text-red-700'
                              : fraud.riskLevel === 'Medium Risk'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-[#07865F]'
                          }`}
                        >
                          {fraud.riskLevel === 'High Risk' && <ShieldAlert className="w-3 h-3" />}
                          {fraud.riskLevel === 'High Risk'
                            ? `উচ্চ ঝুঁকি (${fraud.riskScore}%)`
                            : fraud.riskLevel === 'Medium Risk'
                              ? `মাঝারি (${fraud.riskScore}%)`
                              : 'নিরাপদ'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono-num font-bold text-[#172033]">
                        {formatBDT(c.totalSpent)}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="text-slate-500 hover:text-[#07865F] font-semibold"
                        >
                          এডিট
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedCustomer(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E5E7EB] rounded-lg hover:border-[#07865F] font-semibold"
                        >
                          <Eye className="w-3 h-3" /> দেখুন
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Detail Drawer */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end">
          <div className="bg-white w-full max-w-md h-full p-5 overflow-y-auto shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div>
                <h3 className="text-base font-bold">{selectedCustomer.name}</h3>
                <p className="text-xs font-mono-num text-slate-500 flex items-center gap-1">
                  <Phone className="w-3 h-3" /> {selectedCustomer.phone}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedCustomer(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
              <p className="flex items-start gap-1.5 text-slate-700">
                <MapPin className="w-3.5 h-3.5 mt-0.5 text-[#07865F] shrink-0" />
                <span>
                  {selectedCustomer.address || 'ঠিকানা নেই'} ({selectedCustomer.district || '-'})
                </span>
              </p>
              {selectedCustomer.notes && (
                <p className="text-slate-500 pt-1">নোট: {selectedCustomer.notes}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2.5 border border-[#E5E7EB] rounded-lg">
                <p className="text-slate-500">অর্ডার</p>
                <p className="text-base font-bold font-mono-num">{selectedCustomer.totalOrders}</p>
              </div>
              <div className="p-2.5 border border-[#E5E7EB] rounded-lg">
                <p className="text-slate-500">ডেলিভারি</p>
                <p className="text-base font-bold font-mono-num text-[#07865F]">
                  {selectedCustomer.deliveredOrders}
                </p>
              </div>
              <div className="p-2.5 border border-[#E5E7EB] rounded-lg">
                <p className="text-slate-500">মোট খরচ</p>
                <p className="text-base font-bold font-mono-num">{formatBDT(selectedCustomer.totalSpent)}</p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold mb-2">অর্ডার হিস্ট্রি ({customerOrders.length})</h4>
              <div className="space-y-2">
                {customerOrders.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">কোনো অর্ডার নেই</p>
                ) : (
                  customerOrders.map((o) => (
                    <div key={o.id} className="p-3 border border-[#E5E7EB] rounded-lg text-xs">
                      <div className="flex items-center justify-between font-bold">
                        <span className="font-mono-num text-[#07865F]">{o.orderNumber}</span>
                        <span className="font-mono-num">{formatBDT(o.totalAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-500 mt-1">
                        <span>{formatDateBD(o.createdAt)}</span>
                        <span className="font-semibold text-[#172033]">{o.status}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Customer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E7EB] max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold">
                {editing ? 'কাস্টমার তথ্য আপডেট' : 'নতুন কাস্টমার যোগ করুন'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">কাস্টমারের নাম *</label>
                <input
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">মোবাইল নম্বর *</label>
                <input
                  required
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">জেলা</label>
                <select
                  value={cDistrict}
                  onChange={(e) => setCDistrict(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg bg-white"
                >
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">ঠিকানা</label>
                <textarea
                  rows={2}
                  value={cAddress}
                  onChange={(e) => setCAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">নোট</label>
                <input
                  value={cNotes}
                  onChange={(e) => setCNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-[#E5E7EB] rounded-lg font-semibold"
                >
                  বাতিল
                </button>
                <button type="submit" className="px-4 py-2 bg-[#07865F] text-white rounded-lg font-semibold">
                  সেভ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
