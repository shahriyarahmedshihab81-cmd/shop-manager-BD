import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  UserCheck,
  Plus,
  Trash2,
  BarChart3,
  Download,
  Printer,
  X,
  Lock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useStoreData } from '../../contexts/StoreDataContext';
import { useToast } from '../../contexts/ToastContext';
import { MemberRole, StoreMember } from '../../types';
import { createSafeId, exportToCSV, formatBDT, normalizeBDPhone } from '../../lib/formatters';

const ROLE_LABELS: Record<MemberRole, string> = {
  owner: 'মালিক (Owner)',
  admin: 'অ্যাডমিন (Admin)',
  manager: 'ম্যানেজার (Manager)',
  order_agent: 'অর্ডার এজেন্ট',
  delivery_manager: 'ডেলিভারি ম্যানেজার',
  accountant: 'অ্যাকাউন্ট্যান্ট',
  inventory_manager: 'ইনভেন্টরি ম্যানেজার',
  support_agent: 'সাপোর্ট এজেন্ট',
};

const ATTENDANCE_LABELS: Record<NonNullable<StoreMember['attendanceToday']>, string> = {
  present: 'উপস্থিত',
  late: 'বিলম্ব',
  absent: 'অনুপস্থিত',
  leave: 'ছুটি',
};

export const TeamPage: React.FC = () => {
  const { activeStore, currentMember } = useAuth();
  const { members } = useStoreData();
  const { showToast, confirmAction } = useToast();

  const canManageTeam = currentMember?.canManageTeam ?? true;
  const canViewFinancials = currentMember?.canViewFinancials ?? true;

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MemberRole>('order_agent');
  const [salary, setSalary] = useState('12000');
  const [canFin, setCanFin] = useState(false);
  const [canOrd, setCanOrd] = useState(true);
  const [canInv, setCanInv] = useState(false);
  const [canCour, setCanCour] = useState(true);
  const [canTeam, setCanTeam] = useState(false);

  const totalSalary = useMemo(() => members.reduce((s, m) => s + (m.salary || 0), 0), [members]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !name.trim()) {
      showToast('কর্মচারীর নাম দিন।', 'error');
      return;
    }
    const id = createSafeId('mem');
    try {
      await setDoc(doc(db, 'stores', activeStore.id, 'members', id), {
        id,
        uid: id,
        storeId: activeStore.id,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() ? normalizeBDPhone(phone) : '',
        role,
        salary: Math.max(0, Number(salary) || 0),
        status: 'active',
        attendanceToday: 'present',
        canViewFinancials: canFin,
        canManageOrders: canOrd,
        canManageInventory: canInv,
        canManageCourier: canCour,
        canManageTeam: canTeam,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setModalOpen(false);
      setName('');
      setPhone('');
      setEmail('');
      showToast('নতুন টিম মেম্বার যুক্ত হয়েছে।', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `stores/${activeStore.id}/members/${id}`);
    }
  };

  const handleAttendanceChange = async (m: StoreMember, status: NonNullable<StoreMember['attendanceToday']>) => {
    if (!activeStore) return;
    await updateDoc(doc(db, 'stores', activeStore.id, 'members', m.id), {
      attendanceToday: status,
      updatedAt: serverTimestamp(),
    });
    showToast(`${m.name}-এর হাজিরা "${ATTENDANCE_LABELS[status]}" আপডেট হয়েছে।`, 'info');
  };

  const handleDeleteMember = async (m: StoreMember) => {
    if (!activeStore || m.role === 'owner') return;
    const ok = await confirmAction({
      title: 'কর্মচারী সরিয়ে দেবেন?',
      message: `${m.name}-কে টিম থেকে অপসারণ করবেন?`,
      confirmLabel: 'অপসারণ করুন',
      danger: true,
    });
    if (!ok) return;
    await deleteDoc(doc(db, 'stores', activeStore.id, 'members', m.id));
    showToast('মেম্বার অপসারণ করা হয়েছে।', 'info');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172033]">টিম ম্যানেজমেন্ট, রোল ও হাজিরা</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ৮টি RBAC রোল অনুযায়ী স্টাফ অ্যাক্সেস নিয়ন্ত্রণ, দৈনিক হাজিরা এবং বেতন হিসাব
          </p>
        </div>
        {canManageTeam && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" /> নতুন স্টাফ যোগ করুন
          </button>
        )}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">মোট টিম মেম্বার</p>
          <p className="text-2xl font-bold font-mono-num mt-1">{members.length} জন</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">আজ উপস্থিত</p>
          <p className="text-2xl font-bold font-mono-num text-[#07865F] mt-1">
            {members.filter((m) => m.attendanceToday === 'present').length} জন
          </p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">মাসিক বেতন বিল</p>
          <p className="text-2xl font-bold font-mono-num mt-1">
            {canViewFinancials ? formatBDT(totalSalary) : 'গোপন'}
          </p>
        </div>
      </div>

      {/* Members Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-[#E5E7EB] text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">নাম ও যোগাযোগ</th>
                <th className="py-3 px-3 font-semibold">রোল (RBAC)</th>
                <th className="py-3 px-3 font-semibold">অনুমতি</th>
                {canViewFinancials && <th className="py-3 px-3 font-semibold">মাসিক বেতন</th>}
                <th className="py-3 px-3 font-semibold">আজকের হাজিরা</th>
                <th className="py-3 px-4 font-semibold text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <p className="font-bold text-[#172033]">{m.name}</p>
                    <p className="text-[11px] font-mono-num text-slate-500">{m.phone || m.email || '-'}</p>
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 bg-slate-100 rounded font-semibold">
                      {ROLE_LABELS[m.role] || m.role}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[11px] text-slate-600">
                    {[
                      m.canViewFinancials && 'আর্থিক হিসাব',
                      m.canManageOrders && 'অর্ডার',
                      m.canManageInventory && 'স্টক',
                      m.canManageCourier && 'কুরিয়ার',
                    ]
                      .filter(Boolean)
                      .join(', ') || 'সীমিত'}
                  </td>
                  {canViewFinancials && (
                    <td className="py-3 px-3 font-mono-num font-semibold">{formatBDT(m.salary || 0)}</td>
                  )}
                  <td className="py-3 px-3">
                    <select
                      disabled={!canManageTeam}
                      value={m.attendanceToday || 'present'}
                      onChange={(e) =>
                        handleAttendanceChange(m, e.target.value as NonNullable<StoreMember['attendanceToday']>)
                      }
                      className="px-2 py-1 border border-[#E5E7EB] rounded bg-white text-xs"
                    >
                      <option value="present">উপস্থিত</option>
                      <option value="late">বিলম্ব</option>
                      <option value="absent">অনুপস্থিত</option>
                      <option value="leave">ছুটি</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {m.role !== 'owner' && canManageTeam && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMember(m)}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Member Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E7EB] max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#07865F]" /> নতুন টিম মেম্বার যোগ করুন
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleAddMember} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">নাম *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">মোবাইল</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">ইমেইল</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">রোল</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as MemberRole)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg bg-white"
                  >
                    {Object.entries(ROLE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">মাসিক বেতন (৳)</label>
                  <input
                    type="number"
                    min="0"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                  />
                </div>
              </div>
              <div className="space-y-1.5 pt-1">
                <p className="font-semibold">অ্যাক্সেস অনুমতি (Permissions)</p>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={canOrd} onChange={(e) => setCanOrd(e.target.checked)} className="accent-[#07865F]" />
                  অর্ডার ও কনফার্মেশন ডেস্ক পরিচালনা
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={canCour} onChange={(e) => setCanCour(e.target.checked)} className="accent-[#07865F]" />
                  কুরিয়ার বুকিং ও ডেলিভারি
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={canInv} onChange={(e) => setCanInv(e.target.checked)} className="accent-[#07865F]" />
                  প্রোডাক্ট ও ইনভেন্টরি ম্যানেজমেন্ট
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={canFin} onChange={(e) => setCanFin(e.target.checked)} className="accent-[#07865F]" />
                  আর্থিক হিসাব, ক্রয়মূল্য ও লাভ-ক্ষতি দেখা
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={canTeam} onChange={(e) => setCanTeam(e.target.checked)} className="accent-[#07865F]" />
                  টিম ও হাজিরা পরিচালনা
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border border-[#E5E7EB] rounded-lg">
                  বাতিল
                </button>
                <button type="submit" className="px-4 py-2 bg-[#07865F] text-white font-semibold rounded-lg">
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

const PIE_COLORS = ['#07865F', '#13B981', '#F59E0B', '#EF4444', '#6366F1'];

export const ReportsPage: React.FC = () => {
  const { currentMember } = useAuth();
  const { orders, parcels, products, customers, transactions } = useStoreData();
  const [searchParams] = useSearchParams();
  const [reportTab, setReportTab] = useState<'sales' | 'delivery' | 'inventory' | 'courier' | 'statement' | 'returns' | 'stock' | 'customers'>('sales');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t && ['sales', 'delivery', 'inventory', 'courier', 'statement', 'returns', 'stock', 'customers'].includes(t)) {
      setReportTab(t as typeof reportTab);
    }
  }, [searchParams]);

  const canViewFinancials = currentMember?.canViewFinancials ?? true;

  const courierData = useMemo(() => {
    const map: Record<string, { name: string; মোট: number; ডেলিভারি: number; ফেরত: number }> = {};
    parcels.forEach((p) => {
      if (!map[p.courier]) map[p.courier] = { name: p.courier, মোট: 0, ডেলিভারি: 0, ফেরত: 0 };
      map[p.courier].মোট += 1;
      if (p.status === 'Delivered') map[p.courier].ডেলিভারি += 1;
      if (p.status === 'Returned') map[p.courier].ফেরত += 1;
    });
    return Object.values(map);
  }, [parcels]);

  const statusData = useMemo(() => {
    const counts: Record<string, number> = {};
    orders.forEach((o) => {
      counts[o.status] = (counts[o.status] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [orders]);

  const totalRevenue = orders
    .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
    .reduce((s, o) => s + o.totalAmount, 0);
  const totalExpenses = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172033]">রিপোর্ট ও বিজনেস অ্যানালিটিক্স</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            বিক্রি, কুরিয়ার পারফরম্যান্স, স্টক ভ্যালুয়েশন ও কাস্টমার রিপোর্ট এক্সপোর্ট করুন
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() =>
              exportToCSV(
                `report_${reportTab}`,
                ['ক্রমিক', 'নাম/নম্বর', 'তথ্য ১', 'তথ্য ২'],
                reportTab === 'courier'
                  ? courierData.map((c, idx) => [idx + 1, c.name, `মোট ${c.মোট}`, `ডেলিভারি ${c.ডেলিভারি}`])
                  : reportTab === 'inventory'
                    ? products.map((p, idx) => [idx + 1, p.name, `স্টক ${p.stockQty}`, formatBDT(p.sellingPrice)])
                    : orders.map((o, idx) => [idx + 1, o.orderNumber, o.status, formatBDT(o.totalAmount)])
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> CSV ডাউনলোড
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#07865F] text-white rounded-lg text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" /> প্রিন্ট / PDF
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        {(
          [
            ['sales', 'অর্ডার রিপোর্ট'],
            ['delivery', 'ডেলিভারি রিপোর্ট'],
            ['inventory', 'প্রোডাক্ট রিপোর্ট'],
            ['courier', 'কুরিয়ারের টাকার রিপোর্ট'],
            ['statement', 'কুরিয়ার স্টেটমেন্ট'],
            ['returns', 'ফেরতের রিপোর্ট'],
            ['stock', 'স্টক রিপোর্ট'],
            ['customers', 'কাস্টমার রিপোর্ট'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setReportTab(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              reportTab === k ? 'bg-[#07865F] text-white' : 'bg-white border border-[#E5E7EB]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {reportTab === 'sales' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#07865F]" /> বিক্রয় সারসংক্ষেপ
            </h3>
            {!canViewFinancials ? (
              <div className="py-10 text-center text-xs text-slate-400">
                <Lock className="w-6 h-6 mx-auto mb-2" /> আর্থিক রিপোর্ট দেখার অনুমতি নেই
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-slate-500">মোট অর্ডার</p>
                  <p className="text-xl font-bold font-mono-num">{orders.length}</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-slate-500">মোট বিক্রয় মূল্য</p>
                  <p className="text-xl font-bold font-mono-num text-[#07865F]">{formatBDT(totalRevenue)}</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-slate-500">অপারেটিং খরচ</p>
                  <p className="text-xl font-bold font-mono-num text-red-600">{formatBDT(totalExpenses)}</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-slate-500">গড় অর্ডার ভ্যালু</p>
                  <p className="text-xl font-bold font-mono-num">
                    {formatBDT(orders.length > 0 ? Math.round(totalRevenue / orders.length) : 0)}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
            <h3 className="text-sm font-bold mb-3">অর্ডার স্ট্যাটাস বিভাজন</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" outerRadius={80} label>
                    {statusData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {(reportTab === 'courier' || reportTab === 'delivery') && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <h3 className="text-sm font-bold mb-4">কুরিয়ার অনুযায়ী ডেলিভারি বনাম ফেরত</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courierData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="মোট" fill="#101A2E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ডেলিভারি" fill="#07865F" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ফেরত" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {reportTab === 'statement' && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-[#E5E7EB]">
              <tr>
                <th className="py-3 px-4 font-semibold">ট্র্যাকিং কোড</th>
                <th className="py-3 px-3 font-semibold">কুরিয়ার</th>
                <th className="py-3 px-3 font-semibold">পাওয়ার কথা</th>
                <th className="py-3 px-3 font-semibold">পেয়েছি</th>
                <th className="py-3 px-4 font-semibold text-right">স্ট্যাটাস</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {parcels.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 font-mono-num font-bold">{p.trackingCode}</td>
                  <td className="py-2.5 px-3">{p.courier}</td>
                  <td className="py-2.5 px-3 font-mono-num">{formatBDT(p.expectedCod)}</td>
                  <td className="py-2.5 px-3 font-mono-num font-bold text-[#07865F]">{formatBDT(p.receivedCod)}</td>
                  <td className="py-2.5 px-4 text-right">{p.reconciliationStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {reportTab === 'returns' && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-[#E5E7EB]">
              <tr>
                <th className="py-3 px-4 font-semibold">অর্ডার নম্বর</th>
                <th className="py-3 px-3 font-semibold">কাস্টমার</th>
                <th className="py-3 px-3 font-semibold">কুরিয়ার</th>
                <th className="py-3 px-4 font-semibold text-right">মূল্য</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {orders.filter((o) => o.status === 'Returned' || o.status === 'Lost').map((o) => (
                <tr key={o.id}>
                  <td className="py-2.5 px-4 font-mono-num font-bold text-red-600">{o.orderNumber}</td>
                  <td className="py-2.5 px-3">{o.customerName}</td>
                  <td className="py-2.5 px-3">{o.courierName || '-'}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">{formatBDT(o.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(reportTab === 'inventory' || reportTab === 'stock') && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-[#E5E7EB]">
              <tr>
                <th className="py-3 px-4 font-semibold">প্রোডাক্ট</th>
                <th className="py-3 px-3 font-semibold">SKU</th>
                <th className="py-3 px-3 font-semibold">স্টক</th>
                <th className="py-3 px-3 font-semibold">বিক্রয়মূল্য</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 font-medium">{p.name}</td>
                  <td className="py-2.5 px-3 font-mono-num">{p.sku}</td>
                  <td className="py-2.5 px-3 font-mono-num font-bold">{p.stockQty}</td>
                  <td className="py-2.5 px-3 font-mono-num">{formatBDT(p.sellingPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {reportTab === 'customers' && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-[#E5E7EB]">
              <tr>
                <th className="py-3 px-4 font-semibold">কাস্টমার</th>
                <th className="py-3 px-3 font-semibold">মোবাইল</th>
                <th className="py-3 px-3 font-semibold">মোট অর্ডার</th>
                <th className="py-3 px-3 font-semibold">মোট কেনাকাটা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 px-4 font-medium">{c.name}</td>
                  <td className="py-2.5 px-3 font-mono-num">{c.phone}</td>
                  <td className="py-2.5 px-3 font-mono-num">{c.totalOrders}</td>
                  <td className="py-2.5 px-3 font-mono-num font-bold text-[#07865F]">{formatBDT(c.totalSpent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
