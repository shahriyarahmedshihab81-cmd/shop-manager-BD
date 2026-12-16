import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  PhoneCall,
  PhoneIncoming,
  BarChart3,
  ShieldCheck,
  ShieldAlert,
  Plus,
  Trash2,
  Info,
} from 'lucide-react';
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
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useStoreData } from '../../contexts/StoreDataContext';
import { useToast } from '../../contexts/ToastContext';
import { createSafeId, formatBDT, formatDateBD, normalizeBDPhone } from '../../lib/formatters';

// 1. টিমের কাজ (/dashboard/orders/team-work)
export const TeamWorkPage: React.FC = () => {
  const { orders, members } = useStoreData();

  const agentStats = useMemo(() => {
    const map: Record<string, { name: string; calls: number; confirmed: number; cancelled: number }> = {};
    members.forEach((m) => {
      map[m.name] = { name: m.name, calls: 0, confirmed: 0, cancelled: 0 };
    });
    orders.forEach((o) => {
      (o.callHistory || []).forEach((ch) => {
        const agent = ch.agentName || 'মালিক';
        if (!map[agent]) map[agent] = { name: agent, calls: 0, confirmed: 0, cancelled: 0 };
        map[agent].calls += 1;
        if (ch.outcome === 'confirmed') map[agent].confirmed += 1;
        if (ch.outcome === 'cancelled') map[agent].cancelled += 1;
      });
    });
    return Object.values(map);
  }, [orders, members]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">টিমের কাজের হিসাব</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          কোন এজেন্ট কতটি অর্ডারে কল করেছে এবং কনফার্ম করেছে তার রিয়েল-টাইম সারাংশ
        </p>
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-[#E5E7EB] text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">স্টাফ / এজেন্ট</th>
                <th className="py-3 px-3 font-semibold">মোট কল চেষ্টা</th>
                <th className="py-3 px-3 font-semibold">কনফার্ম করেছে</th>
                <th className="py-3 px-3 font-semibold">ক্যানসেল করেছে</th>
                <th className="py-3 px-4 font-semibold text-right">সফলতা হার</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {agentStats.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    আজ এখনো কোনো স্টাফ অর্ডারে কল করেননি
                  </td>
                </tr>
              ) : (
                agentStats.map((a) => {
                  const rate = a.calls > 0 ? Math.round((a.confirmed / a.calls) * 100) : 0;
                  return (
                    <tr key={a.name}>
                      <td className="py-3 px-4 font-bold">{a.name}</td>
                      <td className="py-3 px-3 font-mono-num">{a.calls}</td>
                      <td className="py-3 px-3 font-mono-num text-[#07865F] font-bold">{a.confirmed}</td>
                      <td className="py-3 px-3 font-mono-num text-red-600">{a.cancelled}</td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold">{rate}%</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 2. অটো কল (/dashboard/orders/auto-call)
export const AutoCallPage: React.FC = () => {
  const { activeStore, refreshStores } = useAuth();
  const { orders, updateOrderFields } = useStoreData();
  const { showToast } = useToast();

  const [enabled, setEnabled] = useState(activeStore?.autoCallEnabled ?? false);
  const [script, setScript] = useState(activeStore?.autoCallScript || '');
  const [callingId, setCallingId] = useState<string | null>(null);

  useEffect(() => {
    if (activeStore) {
      setEnabled(Boolean(activeStore.autoCallEnabled));
      setScript(activeStore.autoCallScript || '');
    }
  }, [activeStore]);

  const pendingOrders = orders.filter((o) => o.status === 'Pending');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore) return;
    await updateDoc(doc(db, 'stores', activeStore.id), {
      autoCallEnabled: enabled,
      autoCallScript: script.trim(),
      updatedAt: serverTimestamp(),
    });
    await refreshStores();
    showToast('অটো কল সেটিংস সেভ হয়েছে', 'success');
  };

  const handleSimulateAutoCall = async (orderId: string) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    setCallingId(orderId);
    try {
      const nextHistory = [
        ...(ord.callHistory || []),
        {
          timestamp: new Date().toISOString(),
          outcome: 'auto_call' as const,
          note: 'IVR ডেমো কল পাঠানো হয়েছে (১ চাপলে কনফার্ম)',
          agentName: 'Auto IVR (Demo)',
        },
      ];
      await updateOrderFields(ord.id, {
        callAttempts: (ord.callAttempts || 0) + 1,
        callHistory: nextHistory,
      });
      showToast(`ডেমো অটো কল লগ হয়েছে: ${ord.customerPhone}`, 'info');
    } finally {
      setCallingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">অটো কল কনফার্মেশন (IVR)</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          অর্ডার আসার সাথে সাথে স্বয়ংক্রিয় ভয়েস কলের মাধ্যমে ১ চেপে অর্ডার কনফার্মেশন নিন
        </p>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 flex items-start gap-2">
        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p>
          <strong>Demo Mode:</strong> লাইভ ভয়েস কলিং (Twilio/Bangladeshi SIP Gateway) ক্রেডেনশিয়াল `.env`-এ যুক্ত না থাকায় এখানে অটো-কল কিউ ও লগিং সিমুলেশন হিসেবে কাজ করে।
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-[#07865F]" /> IVR স্ক্রিপ্ট ও অটো-ট্রিগার
          </h3>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="accent-[#07865F]"
            />
            <span className="font-semibold">অটো কল চালু</span>
          </label>
        </div>
        <textarea
          rows={2}
          value={script}
          onChange={(e) => setScript(e.target.value)}
          className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
        />
        <button type="submit" className="px-4 py-2 bg-[#07865F] text-white font-semibold rounded-lg">
          স্ক্রিপ্ট সেভ করুন
        </button>
      </form>

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E5E7EB] text-sm font-bold">
          অপেক্ষমাণ পেন্ডিং অর্ডার ({pendingOrders.length})
        </div>
        <div className="divide-y divide-[#E5E7EB] text-xs">
          {pendingOrders.length === 0 ? (
            <p className="py-8 text-center text-slate-400">কোনো পেন্ডিং অর্ডার নেই</p>
          ) : (
            pendingOrders.map((o) => (
              <div key={o.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold">
                    <span className="font-mono-num text-[#07865F]">{o.orderNumber}</span> · {o.customerName}
                  </p>
                  <p className="font-mono-num text-slate-500">
                    {o.customerPhone} · কল চেষ্টা: {o.callAttempts || 0}বার
                  </p>
                </div>
                <button
                  type="button"
                  disabled={callingId === o.id}
                  onClick={() => handleSimulateAutoCall(o.id)}
                  className="px-3 py-1.5 bg-[#07865F] text-white font-semibold rounded-lg disabled:opacity-50"
                >
                  {callingId === o.id ? 'কল যাচ্ছে...' : 'ডেমো IVR কল পাঠান'}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// 3. কল লগ (/dashboard/orders/call-log)
export const CallLogPage: React.FC = () => {
  const { orders } = useStoreData();
  const logs = useMemo(() => {
    const items: {
      orderNumber: string;
      customerName: string;
      customerPhone: string;
      outcome: string;
      agentName: string;
      note: string;
      timestamp: string;
    }[] = [];
    orders.forEach((o) => {
      (o.callHistory || []).forEach((ch) => {
        items.push({
          orderNumber: o.orderNumber,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          outcome: ch.outcome,
          agentName: ch.agentName || 'এজেন্ট',
          note: ch.note || '',
          timestamp: ch.timestamp,
        });
      });
    });
    return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [orders]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">কল লগ</h2>
        <p className="text-xs text-slate-500 mt-0.5">কনফার্মেশন ডেস্ক ও অটো কল থেকে করা সব কলের তালিকা</p>
      </div>
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-50 border-b border-[#E5E7EB] text-slate-600">
            <tr>
              <th className="py-3 px-4 font-semibold">অর্ডার</th>
              <th className="py-3 px-3 font-semibold">কাস্টমার</th>
              <th className="py-3 px-3 font-semibold">ফলাফল</th>
              <th className="py-3 px-3 font-semibold">এজেন্ট</th>
              <th className="py-3 px-4 font-semibold">সময়</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-slate-400">
                  <PhoneIncoming className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  এখনো কোনো কল লগ তৈরি হয়নি
                </td>
              </tr>
            ) : (
              logs.map((l, i) => (
                <tr key={i}>
                  <td className="py-3 px-4 font-mono-num font-bold text-[#07865F]">{l.orderNumber}</td>
                  <td className="py-3 px-3">
                    <p className="font-semibold">{l.customerName}</p>
                    <p className="font-mono-num text-slate-400">{l.customerPhone}</p>
                  </td>
                  <td className="py-3 px-3 font-semibold">{l.outcome}</td>
                  <td className="py-3 px-3">{l.agentName}</td>
                  <td className="py-3 px-4 font-mono-num text-slate-500">{formatDateBD(l.timestamp)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 4. কলের রিপোর্ট (/dashboard/orders/call-report)
export const CallReportPage: React.FC = () => {
  const { orders } = useStoreData();
  const summary = useMemo(() => {
    let total = 0;
    let confirmed = 0;
    let noAnswer = 0;
    let callLater = 0;
    let cancelled = 0;
    orders.forEach((o) => {
      (o.callHistory || []).forEach((ch) => {
        total++;
        if (ch.outcome === 'confirmed') confirmed++;
        else if (ch.outcome === 'no_answer') noAnswer++;
        else if (ch.outcome === 'call_later') callLater++;
        else if (ch.outcome === 'cancelled') cancelled++;
      });
    });
    return { total, confirmed, noAnswer, callLater, cancelled };
  }, [orders]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">কলের রিপোর্ট</h2>
        <p className="text-xs text-slate-500 mt-0.5">কল রিসিভ, কনফার্মেশন এবং ক্যানসেল অনুপাত</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          ['মোট কল', summary.total, 'text-[#172033]'],
          ['কনফার্ম', summary.confirmed, 'text-[#07865F]'],
          ['ফোন ধরেনি', summary.noAnswer, 'text-amber-600'],
          ['পরে কল', summary.callLater, 'text-sky-600'],
          ['ক্যানসেল', summary.cancelled, 'text-red-600'],
        ].map(([lbl, val, cls]) => (
          <div key={String(lbl)} className="bg-white border border-[#E5E7EB] rounded-xl p-4">
            <p className="text-xs text-slate-500">{lbl}</p>
            <p className={`text-2xl font-bold font-mono-num mt-1 ${cls}`}>{val}</p>
          </div>
        ))}
      </div>
      {summary.total === 0 && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-10 text-center text-xs text-slate-400">
          <BarChart3 className="w-8 h-8 mx-auto mb-2 opacity-40" />
          কনফার্মেশন ডেস্ক থেকে কল করলে এখানে গ্রাফ ও রিপোর্ট দেখা যাবে
        </div>
      )}
    </div>
  );
};

// 5. অর্ডার সুরক্ষা (/dashboard/orders/protection)
export const OrderProtectionPage: React.FC = () => {
  const { orders } = useStoreData();
  const riskyOrders = orders.filter((o) => o.riskLevel === 'High Risk' || (o.fraudScore || 0) >= 45);
  const mediumOrders = orders.filter((o) => o.riskLevel === 'Medium Risk');

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">অর্ডার সুরক্ষা (Fraud Shield)</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          রিটার্ন হিস্ট্রি ও ফোন নম্বরের প্যাটার্ন দেখে স্বয়ংক্রিয়ভাবে ঝুঁকিপূর্ণ অর্ডার চিহ্নিত করুন
        </p>
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">উচ্চ ঝুঁকিপূর্ণ অর্ডার</p>
          <p className="text-2xl font-bold font-mono-num text-red-600 mt-1">{riskyOrders.length}</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">মাঝারি ঝুঁকি</p>
          <p className="text-2xl font-bold font-mono-num text-amber-600 mt-1">{mediumOrders.length}</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">নিরাপদ অর্ডার</p>
          <p className="text-2xl font-bold font-mono-num text-[#07865F] mt-1">
            {orders.length - riskyOrders.length - mediumOrders.length}
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E5E7EB] text-sm font-bold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#07865F]" /> ঝুঁকিপূর্ণ হিসেবে চিহ্নিত অর্ডার
        </div>
        <div className="divide-y divide-[#E5E7EB] text-xs">
          {riskyOrders.length === 0 ? (
            <p className="py-10 text-center text-slate-400">বর্তমানে কোনো উচ্চ ঝুঁকিপূর্ণ অর্ডার নেই</p>
          ) : (
            riskyOrders.map((o) => (
              <div key={o.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-bold">
                    <span className="font-mono-num text-[#07865F]">{o.orderNumber}</span> · {o.customerName}
                  </p>
                  <p className="text-slate-500 font-mono-num">{o.customerPhone} · {o.district}</p>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 bg-red-50 text-red-700 font-bold rounded font-mono-num">
                    ঝুঁকি {o.fraudScore || 50}%
                  </span>
                  <p className="font-mono-num font-bold mt-1">{formatBDT(o.totalAmount)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// 6. আমার ফ্রড রিপোর্ট (/dashboard/orders/fraud-report)
interface FraudEntry {
  id: string;
  phone: string;
  customerName: string;
  reason: string;
  createdAt?: { toDate: () => Date };
}

export const FraudReportPage: React.FC = () => {
  const { activeStore } = useAuth();
  const { showToast } = useToast();
  const [reports, setReports] = useState<FraudEntry[]>([]);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!activeStore?.id) return;
    return onSnapshot(
      query(collection(db, 'stores', activeStore.id, 'fraud_reports'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => setReports(snap.docs.map((d) => d.data() as FraudEntry))
    );
  }, [activeStore?.id]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !phone.trim() || !reason.trim()) return;
    const id = createSafeId('frd');
    await setDoc(doc(db, 'stores', activeStore.id, 'fraud_reports', id), {
      id,
      storeId: activeStore.id,
      phone: normalizeBDPhone(phone),
      customerName: name.trim() || 'অজানা কাস্টমার',
      reason: reason.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setPhone('');
    setName('');
    setReason('');
    showToast('ফ্রড রিপোর্ট যুক্ত হয়েছে', 'success');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">আমার ফ্রড রিপোর্ট তালিকা</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          পার্সেল রিসিভ না করা বা ভুয়া কাস্টমারদের নম্বর আপনার নিজস্ব ব্লকলিস্টে সংরক্ষণ করুন
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <form onSubmit={handleAdd} className="lg:col-span-4 bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 text-xs h-fit">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-red-600" /> নতুন ফ্রড নম্বর যোগ
          </h3>
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="মোবাইল নম্বর (01XXXXXXXXX) *"
            className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
          />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="কাস্টমারের নাম"
            className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
          />
          <textarea
            required
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="রিপোর্টের কারণ (যেমন: রাইডারের ফোন ধরেনি / ভুয়া ঠিকানা)"
            className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
          />
          <button type="submit" className="w-full py-2 bg-red-600 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1">
            <Plus className="w-3.5 h-3.5" /> রিপোর্ট যোগ করুন
          </button>
        </form>

        <div className="lg:col-span-8 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {reports.length === 0 ? (
              <p className="py-12 text-center text-slate-400">আপনার দোকানে কোনো ফ্রড রিপোর্ট সংরক্ষিত নেই</p>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-red-700 font-mono-num">
                      {r.phone} <span className="text-[#172033] font-sans ml-1">({r.customerName})</span>
                    </p>
                    <p className="text-slate-600 mt-0.5">{r.reason}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{formatDateBD(r.createdAt)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => activeStore && deleteDoc(doc(db, 'stores', activeStore.id, 'fraud_reports', r.id))}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
