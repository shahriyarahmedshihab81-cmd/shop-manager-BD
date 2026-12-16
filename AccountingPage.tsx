import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Calculator,
  Plus,
  Trash2,
  Download,
  TrendingUp,
  TrendingDown,
  Lock,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useStoreData } from '../../contexts/StoreDataContext';
import { useToast } from '../../contexts/ToastContext';
import { createSafeId, exportToCSV, formatBDT } from '../../lib/formatters';

type AccTab = 'overview' | 'income' | 'expense' | 'pnl' | 'accounts' | 'order_payments' | 'cod';

interface CashAccount {
  id: string;
  storeId: string;
  name: string;
  accountType: string;
  balance: number;
  accountNumber?: string;
}

const EXPENSE_CATEGORIES = [
  'ফেসবুক/মার্কেটিং বিজ্ঞাপন',
  'দোকান/অফিস ভাড়া',
  'কর্মচারী বেতন',
  'প্যাকেজিং ও বক্স',
  'বিদ্যুৎ ও ইন্টারনেট',
  'প্রোডাক্ট ক্রয়',
  'অন্যান্য খরচ',
];

const INCOME_CATEGORIES = [
  'প্রোডাক্ট বিক্রি',
  'POS দোকান বিক্রি',
  'পাইকারি বিক্রি',
  'অন্যান্য আয়',
];

export const AccountingPage: React.FC = () => {
  const { activeStore, currentMember } = useAuth();
  const { transactions, orders, parcels, addTransaction, deleteTransaction } = useStoreData();
  const { showToast, confirmAction } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canViewFinancials = currentMember?.canViewFinancials ?? true;

  const [tab, setTab] = useState<AccTab>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txCat, setTxCat] = useState(EXPENSE_CATEGORIES[0]);
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txDesc, setTxDesc] = useState('');

  const [cashAccounts, setCashAccounts] = useState<CashAccount[]>([]);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState('ক্যাশ বাক্স');
  const [accBalance, setAccBalance] = useState('0');
  const [accNumber, setAccNumber] = useState('');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t && ['overview', 'income', 'expense', 'pnl', 'accounts', 'order_payments', 'cod'].includes(t)) {
      setTab(t as AccTab);
    }
    if (searchParams.get('action') === 'expense') {
      setTxType('expense');
      setTxCat(EXPENSE_CATEGORIES[0]);
      setModalOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!activeStore?.id) return;
    return onSnapshot(
      query(collection(db, 'stores', activeStore.id, 'cash_accounts'), orderBy('createdAt', 'desc'), limit(25)),
      (snap) => setCashAccounts(snap.docs.map((d) => d.data() as CashAccount)),
      () => {}
    );
  }, [activeStore?.id]);

  const metrics = useMemo(() => {
    const totalIncome = transactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const totalExpense = transactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const codSettled = transactions
      .filter((t) => t.type === 'cod_settlement')
      .reduce((s, t) => s + t.amount, 0);

    const deliveredOrders = orders.filter((o) => o.status === 'Delivered');
    const cogs = deliveredOrders.reduce((sum, ord) => {
      const cost = (ord.items || []).reduce((c, it) => c + (it.purchasePrice || 0) * it.quantity, 0);
      return sum + cost;
    }, 0);

    const grossProfit = totalIncome - cogs;
    const netProfit = grossProfit - totalExpense;
    const courierReceivable = parcels
      .filter((p) => p.reconciliationStatus === 'pending' || p.reconciliationStatus === 'short')
      .reduce((s, p) => s + Math.max(0, p.expectedCod - p.receivedCod), 0);

    return { totalIncome, totalExpense, codSettled, cogs, grossProfit, netProfit, courierReceivable };
  }, [transactions, orders, parcels]);

  const chartData = useMemo(() => {
    const byDate: Record<string, { date: string; আয়: number; খরচ: number }> = {};
    transactions.forEach((t) => {
      const key = t.date || new Date().toISOString().slice(0, 10);
      if (!byDate[key]) byDate[key] = { date: key.slice(5), আয়: 0, খরচ: 0 };
      if (t.type === 'income') byDate[key].আয় += t.amount;
      if (t.type === 'expense') byDate[key].খরচ += t.amount;
    });
    return Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-10)
      .map(([, v]) => v);
  }, [transactions]);

  if (!canViewFinancials) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-10 text-center max-w-md mx-auto mt-10">
        <Lock className="w-10 h-10 text-amber-600 mx-auto mb-3" />
        <h2 className="text-base font-bold text-[#172033]">আর্থিক তথ্য দেখার অনুমতি নেই</h2>
        <p className="text-xs text-slate-500 mt-1">
          আপনার বর্তমান টিম রোলের জন্য লাভ-ক্ষতি ও ক্রয়মূল্যের হিসাব সীমাবদ্ধ করা আছে।
        </p>
      </div>
    );
  }

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(txAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('সঠিক টাকার পরিমাণ দিন।', 'error');
      return;
    }
    await addTransaction({
      type: txType,
      category: txCat,
      amount,
      description: txDesc.trim(),
      date: txDate,
    });
    setModalOpen(false);
    setTxAmount('');
    setTxDesc('');
    showToast(txType === 'income' ? 'আয় রেকর্ড হয়েছে।' : 'খরচ রেকর্ড হয়েছে।', 'success');
  };

  const handleDelete = async (id: string) => {
    const ok = await confirmAction({
      title: 'লেনদেন ডিলিট করবেন?',
      message: 'এই আর্থিক এন্ট্রিটি মুছে ফেললে লাভ-ক্ষতির হিসাব আপডেট হবে।',
      confirmLabel: 'ডিলিট',
      danger: true,
    });
    if (!ok) return;
    await deleteTransaction(id);
    showToast('লেনদেন মুছে ফেলা হয়েছে।', 'info');
  };

  const handleAddCashAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !accName.trim()) return;
    const id = createSafeId('acc');
    await setDoc(doc(db, 'stores', activeStore.id, 'cash_accounts', id), {
      id,
      storeId: activeStore.id,
      name: accName.trim(),
      accountType: accType,
      balance: Number(accBalance) || 0,
      accountNumber: accNumber.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setAccName('');
    setAccBalance('0');
    setAccNumber('');
    showToast('টাকার খাতা যুক্ত হয়েছে।', 'success');
  };

  const filteredTx = transactions.filter((t) => {
    if (tab === 'income') return t.type === 'income';
    if (tab === 'expense') return t.type === 'expense';
    if (tab === 'cod') return t.type === 'cod_settlement';
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172033]">টাকার হিসাব ও লাভ-ক্ষতি</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            বিক্রি - ক্রয়মূল্য - ব্যবসার খরচ = প্রকৃত লাভ (Net Profit)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportToCSV(
                'accounting_ledger',
                ['তারিখ', 'ধরন', 'খাত', 'বিবরণ', 'টাকা'],
                filteredTx.map((t) => [t.date, t.type, t.category, t.description || '', t.amount])
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> এক্সপোর্ট
          </button>
          <button
            type="button"
            onClick={() => {
              setTxType('income');
              setTxCat(INCOME_CATEGORIES[0]);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-2 bg-white border border-[#07865F] text-[#07865F] text-xs font-semibold rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" /> আয় যোগ
          </button>
          <button
            type="button"
            onClick={() => {
              setTxType('expense');
              setTxCat(EXPENSE_CATEGORIES[0]);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" /> খরচ যোগ
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-[#07865F]" /> মোট আয় (বিক্রি)
          </p>
          <p className="text-2xl font-bold font-mono-num text-[#07865F] mt-1">{formatBDT(metrics.totalIncome)}</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5 text-red-600" /> মোট খরচ (অপারেটিং)
          </p>
          <p className="text-2xl font-bold font-mono-num text-red-600 mt-1">{formatBDT(metrics.totalExpense)}</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">নিট লাভ (Net Profit)</p>
          <p
            className={`text-2xl font-bold font-mono-num mt-1 ${
              metrics.netProfit >= 0 ? 'text-[#07865F]' : 'text-red-600'
            }`}
          >
            {formatBDT(metrics.netProfit)}
          </p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">কুরিয়ার থেকে পাওনা</p>
          <p className="text-2xl font-bold font-mono-num text-amber-600 mt-1">
            {formatBDT(metrics.courierReceivable)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['pnl', 'লাভ-ক্ষতি বিবরণী'],
            ['expense', 'খরচের খাতা'],
            ['accounts', `টাকার খাতা (${cashAccounts.length})`],
            ['overview', 'টাকা আসা-যাওয়া'],
            ['order_payments', 'অর্ডারের পেমেন্ট'],
            ['income', 'আয়ের খাতা'],
            ['cod', 'কুরিয়ার COD সেটেলমেন্ট'],
          ] as [AccTab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              tab === k ? 'bg-[#07865F] text-white' : 'bg-white border border-[#E5E7EB] text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <h3 className="text-sm font-bold mb-4">আয় বনাম খরচ গ্রাফ</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="আয়" fill="#07865F" radius={[4, 4, 0, 0]} />
                <Bar dataKey="খরচ" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'pnl' && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 max-w-2xl space-y-3 text-xs">
          <h3 className="text-sm font-bold pb-2 border-b border-[#E5E7EB]">লাভ-ক্ষতির বিবরণী (Profit & Loss)</h3>
          <div className="flex justify-between py-1">
            <span>মোট বিক্রয় আয় (ডেলিভারি + POS + অন্যান্য)</span>
            <span className="font-mono-num font-bold text-[#07865F]">{formatBDT(metrics.totalIncome)}</span>
          </div>
          <div className="flex justify-between py-1 text-slate-600">
            <span>বাদ: বিক্রিত প্রোডাক্টের ক্রয়মূল্য (COGS)</span>
            <span className="font-mono-num">(-) {formatBDT(metrics.cogs)}</span>
          </div>
          <div className="flex justify-between py-2 border-t border-[#E5E7EB] font-bold">
            <span>মোট গ্রস লাভ (Gross Profit)</span>
            <span className="font-mono-num">{formatBDT(metrics.grossProfit)}</span>
          </div>
          <div className="flex justify-between py-1 text-red-600">
            <span>বাদ: বিজ্ঞাপন, বেতন ও ব্যবসার খরচ</span>
            <span className="font-mono-num">(-) {formatBDT(metrics.totalExpense)}</span>
          </div>
          <div className="flex justify-between py-3 border-t-2 border-[#172033] text-sm font-bold">
            <span>প্রকৃত নিট লাভ (Net Profit)</span>
            <span className={`font-mono-num ${metrics.netProfit >= 0 ? 'text-[#07865F]' : 'text-red-600'}`}>
              {formatBDT(metrics.netProfit)}
            </span>
          </div>
        </div>
      )}

      {tab === 'accounts' && (
        <div className="grid md:grid-cols-12 gap-5">
          <form onSubmit={handleAddCashAccount} className="md:col-span-5 bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 text-xs h-fit">
            <h3 className="text-sm font-bold">নতুন টাকার খাতা (ক্যাশ / ব্যাংক / বিকাশ)</h3>
            <input
              required
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              placeholder="খাতার নাম (যেমন: মূল ক্যাশ বাক্স, বিকাশ মার্চেন্ট) *"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={accType}
                onChange={(e) => setAccType(e.target.value)}
                className="px-3 py-2 border border-[#E5E7EB] rounded-lg bg-white"
              >
                <option value="ক্যাশ বাক্স">ক্যাশ বাক্স</option>
                <option value="বিকাশ">বিকাশ</option>
                <option value="নগদ">নগদ</option>
                <option value="ব্যাংক">ব্যাংক অ্যাকাউন্ট</option>
              </select>
              <input
                type="number"
                value={accBalance}
                onChange={(e) => setAccBalance(e.target.value)}
                placeholder="বর্তমান ব্যালেন্স (৳)"
                className="px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
            <input
              value={accNumber}
              onChange={(e) => setAccNumber(e.target.value)}
              placeholder="অ্যাকাউন্ট / মোবাইল নম্বর (ঐচ্ছিক)"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
            />
            <button type="submit" className="px-4 py-2 bg-[#07865F] text-white font-semibold rounded-lg">
              খাতা যোগ করুন
            </button>
          </form>

          <div className="md:col-span-7 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex justify-between items-center">
              <h3 className="text-sm font-bold">সক্রিয় টাকার খাতা</h3>
              <span className="text-xs font-mono-num font-bold text-[#07865F]">
                মোট: {formatBDT(cashAccounts.reduce((s, a) => s + a.balance, 0))}
              </span>
            </div>
            <div className="divide-y divide-[#E5E7EB] text-xs">
              {cashAccounts.length === 0 ? (
                <p className="py-10 text-center text-slate-400">কোনো টাকার খাতা যোগ করা হয়নি</p>
              ) : (
                cashAccounts.map((a) => (
                  <div key={a.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-[#172033]">{a.name}</p>
                      <p className="text-slate-500">
                        {a.accountType} {a.accountNumber ? `· ${a.accountNumber}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num font-bold text-[#07865F] text-sm">{formatBDT(a.balance)}</span>
                      <button
                        type="button"
                        onClick={() => activeStore && deleteDoc(doc(db, 'stores', activeStore.id, 'cash_accounts', a.id))}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'order_payments' && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5E7EB]">
            <h3 className="text-sm font-bold">অর্ডার অনুযায়ী অগ্রিম ও বাকি পেমেন্ট</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-[#E5E7EB] text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">অর্ডার</th>
                  <th className="py-3 px-3 font-semibold">কাস্টমার</th>
                  <th className="py-3 px-3 font-semibold">মাধ্যম</th>
                  <th className="py-3 px-3 font-semibold">মোট বিল</th>
                  <th className="py-3 px-3 font-semibold">অগ্রিম</th>
                  <th className="py-3 px-4 font-semibold text-right">COD বাকি</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {orders.slice(0, 50).map((o) => (
                  <tr key={o.id}>
                    <td className="py-2.5 px-4 font-mono-num font-bold text-[#07865F]">{o.orderNumber}</td>
                    <td className="py-2.5 px-3">{o.customerName}</td>
                    <td className="py-2.5 px-3 uppercase">{o.paymentMethod || 'cod'}</td>
                    <td className="py-2.5 px-3 font-mono-num font-semibold">{formatBDT(o.totalAmount)}</td>
                    <td className="py-2.5 px-3 font-mono-num text-[#07865F]">{formatBDT(o.advancePaid || 0)}</td>
                    <td className="py-2.5 px-4 text-right font-mono-num font-bold">
                      {formatBDT(Math.max(0, o.totalAmount - (o.advancePaid || 0)))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Ledger Table */}
      {tab !== 'accounts' && tab !== 'order_payments' && (
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-[#E5E7EB] text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">তারিখ</th>
                <th className="py-3 px-3 font-semibold">ধরন</th>
                <th className="py-3 px-3 font-semibold">খাত</th>
                <th className="py-3 px-3 font-semibold">বিবরণ</th>
                <th className="py-3 px-3 font-semibold">পরিমাণ</th>
                <th className="py-3 px-4 font-semibold text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredTx.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <Calculator className="w-7 h-7 mx-auto mb-1 opacity-40" />
                    কোনো লেনদেন পাওয়া যায়নি
                  </td>
                </tr>
              ) : (
                filteredTx.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono-num text-slate-500">{t.date}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          t.type === 'income'
                            ? 'bg-emerald-50 text-[#07865F]'
                            : t.type === 'expense'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-blue-50 text-blue-700'
                        }`}
                      >
                        {t.type === 'income' ? 'আয়' : t.type === 'expense' ? 'খরচ' : 'COD সেটেলমেন্ট'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold">{t.category}</td>
                    <td className="py-2.5 px-3 text-slate-500">{t.description || '-'}</td>
                    <td
                      className={`py-2.5 px-3 font-mono-num font-bold ${
                        t.type === 'expense' ? 'text-red-600' : 'text-[#07865F]'
                      }`}
                    >
                      {t.type === 'expense' ? '-' : '+'}
                      {formatBDT(t.amount)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(t.id)}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Add Transaction Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E7EB] max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold">
                {txType === 'income' ? 'নতুন আয় যোগ করুন' : 'নতুন খরচ যোগ করুন'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveTx} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">খাত নির্বাচন করুন</label>
                <select
                  value={txCat}
                  onChange={(e) => setTxCat(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg bg-white"
                >
                  {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">টাকার পরিমাণ (৳) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">তারিখ</label>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">বিবরণ / নোট</label>
                <input
                  value={txDesc}
                  onChange={(e) => setTxDesc(e.target.value)}
                  placeholder="যেমন: আজকের ফেসবুক বুস্ট বিল"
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
