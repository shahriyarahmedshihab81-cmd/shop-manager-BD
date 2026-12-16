import React, { useEffect, useState } from 'react';
import {
  Code2,
  Settings,
  CreditCard,
  Headphones,
  Plus,
  Trash2,
  Send,
  CheckCircle2,
  PlaySquare,
  X,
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
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useStoreData } from '../../contexts/StoreDataContext';
import { useToast } from '../../contexts/ToastContext';
import { PlanId, SupportTicket } from '../../types';
import { createSafeId, formatBDT, formatDateBD } from '../../lib/formatters';

// 1. Developer Console (API Keys & SSRF-Safe Webhooks)
export const DeveloperPage: React.FC = () => {
  const { activeStore } = useAuth();
  const { apiKeys, webhooks } = useStoreData();
  const { showToast } = useToast();

  const [keyLabel, setKeyLabel] = useState('');
  const [newlyCreatedKey, setNewlyCreatedKey] = useState('');

  const [whUrl, setWhUrl] = useState('');
  const [whSecret, setWhSecret] = useState('');
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string>('');

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !keyLabel.trim()) return;
    const id = createSafeId('key');
    const rawKey = `smbd_live_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    const maskedKey = `${rawKey.slice(0, 14)}••••••${rawKey.slice(-4)}`;
    await setDoc(doc(db, 'stores', activeStore.id, 'api_keys', id), {
      id,
      storeId: activeStore.id,
      label: keyLabel.trim(),
      maskedKey,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setNewlyCreatedKey(rawKey);
    setKeyLabel('');
    showToast('নতুন API কী তৈরি হয়েছে!', 'success');
  };

  const handleAddWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !whUrl.trim()) return;
    const id = createSafeId('wh');
    await setDoc(doc(db, 'stores', activeStore.id, 'webhooks', id), {
      id,
      storeId: activeStore.id,
      url: whUrl.trim(),
      secretHint: whSecret ? `${whSecret.slice(0, 4)}****` : 'auto',
      events: ['order.created', 'order.status_updated', 'parcel.booked'],
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setWhUrl('');
    setWhSecret('');
    showToast('Webhook Endpoint যুক্ত হয়েছে।', 'success');
  };

  const handleTestWebhook = async (whId: string, url: string) => {
    setTestingId(whId);
    setTestResult('');
    try {
      const resp = await fetch('/api/webhooks/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, event: 'order.created' }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setTestResult(`ত্রুটি: ${data.error}`);
        showToast('Webhook টেস্ট ব্যর্থ', 'error', data.error);
      } else {
        setTestResult(
          data.delivered
            ? `সফল! HTTP Status ${data.statusCode} · Signature: ${String(data.signature).slice(0, 16)}...`
            : `রিমোট সার্ভার সাড়া দেয়নি (${data.error || `Status ${data.statusCode}`})`
        );
        if (activeStore) {
          await updateDoc(doc(db, 'stores', activeStore.id, 'webhooks', whId), {
            lastStatus: data.statusCode || 0,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">ডেভেলপার কনসোল (API ও Webhook)</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          WooCommerce, Shopify বা কাস্টম ওয়েবসাইটের সাথে রিয়েল-টাইম ইন্টিগ্রেশন করুন
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* API Keys */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[#07865F]" /> REST API Keys
          </h3>
          <form onSubmit={handleGenerateKey} className="flex gap-2 text-xs">
            <input
              required
              value={keyLabel}
              onChange={(e) => setKeyLabel(e.target.value)}
              placeholder="কী লেবেল (যেমন: WooCommerce Main)"
              className="flex-1 px-3 py-2 border border-[#E5E7EB] rounded-lg"
            />
            <button type="submit" className="px-4 py-2 bg-[#07865F] text-white font-semibold rounded-lg whitespace-nowrap">
              <Plus className="w-3.5 h-3.5 inline mr-1" /> কী তৈরি
            </button>
          </form>

          {newlyCreatedKey && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs">
              <p className="font-bold text-[#07865F]">নতুন API কী (এখনই কপি করে সংরক্ষণ করুন):</p>
              <p className="font-mono-num break-all mt-1 select-all text-[#172033]">{newlyCreatedKey}</p>
            </div>
          )}

          <div className="divide-y divide-[#E5E7EB] text-xs">
            {apiKeys.map((k) => (
              <div key={k.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-semibold">{k.label}</p>
                  <p className="font-mono-num text-slate-500">{k.maskedKey}</p>
                </div>
                <button
                  type="button"
                  onClick={() => activeStore && deleteDoc(doc(db, 'stores', activeStore.id, 'api_keys', k.id))}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Webhooks */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold">Webhook ইভেন্টস</h3>
          <form onSubmit={handleAddWebhook} className="space-y-2 text-xs">
            <input
              required
              type="url"
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              placeholder="https://yoursite.com/api/shopmanager-webhook"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
            />
            <div className="flex gap-2">
              <input
                value={whSecret}
                onChange={(e) => setWhSecret(e.target.value)}
                placeholder="Signing Secret (ঐচ্ছিক)"
                className="flex-1 px-3 py-2 border border-[#E5E7EB] rounded-lg"
              />
              <button type="submit" className="px-4 py-2 bg-[#172033] text-white font-semibold rounded-lg">
                যোগ করুন
              </button>
            </div>
          </form>

          {testResult && (
            <div className="p-2.5 bg-slate-50 border border-[#E5E7EB] rounded-lg text-xs font-mono-num">
              {testResult}
            </div>
          )}

          <div className="divide-y divide-[#E5E7EB] text-xs">
            {webhooks.map((w) => (
              <div key={w.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-mono-num truncate font-semibold">{w.url}</p>
                  <p className="text-[11px] text-slate-500">ইভেন্ট: {w.events.join(', ')}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={testingId === w.id}
                    onClick={() => handleTestWebhook(w.id, w.url)}
                    className="px-2.5 py-1 border border-[#E5E7EB] hover:border-[#07865F] rounded font-semibold inline-flex items-center gap-1"
                  >
                    <Send className="w-3 h-3" /> {testingId === w.id ? 'টেস্ট হচ্ছে...' : 'টেস্ট'}
                  </button>
                  <button
                    type="button"
                    onClick={() => activeStore && deleteDoc(doc(db, 'stores', activeStore.id, 'webhooks', w.id))}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// 2. Settings Page
export const SettingsPage: React.FC = () => {
  const { activeStore, refreshStores } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(activeStore?.name || '');
  const [phone, setPhone] = useState(activeStore?.phone || '');
  const [address, setAddress] = useState(activeStore?.address || '');
  const [prefix, setPrefix] = useState(activeStore?.orderPrefix || 'ORD');
  const [inDhaka, setInDhaka] = useState(String(activeStore?.deliveryInsideDhaka ?? 60));
  const [suburb, setSuburb] = useState(String(activeStore?.deliverySuburbs ?? 100));
  const [outDhaka, setOutDhaka] = useState(String(activeStore?.deliveryOutsideDhaka ?? 120));

  const [autoCallEnabled, setAutoCallEnabled] = useState(activeStore?.autoCallEnabled ?? false);
  const [startHour, setStartHour] = useState(String(activeStore?.autoCallStartHour ?? 9));
  const [endHour, setEndHour] = useState(String(activeStore?.autoCallEndHour ?? 21));
  const [script, setScript] = useState(activeStore?.autoCallScript || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (activeStore) {
      setName(activeStore.name);
      setPhone(activeStore.phone);
      setAddress(activeStore.address || '');
      setPrefix(activeStore.orderPrefix || 'ORD');
      setInDhaka(String(activeStore.deliveryInsideDhaka ?? 60));
      setSuburb(String(activeStore.deliverySuburbs ?? 100));
      setOutDhaka(String(activeStore.deliveryOutsideDhaka ?? 120));
      setAutoCallEnabled(Boolean(activeStore.autoCallEnabled));
      setStartHour(String(activeStore.autoCallStartHour ?? 9));
      setEndHour(String(activeStore.autoCallEndHour ?? 21));
      setScript(activeStore.autoCallScript || '');
    }
  }, [activeStore]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'stores', activeStore.id), {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        orderPrefix: prefix.trim().toUpperCase() || 'ORD',
        deliveryInsideDhaka: Math.max(0, Number(inDhaka) || 60),
        deliverySuburbs: Math.max(0, Number(suburb) || 100),
        deliveryOutsideDhaka: Math.max(0, Number(outDhaka) || 120),
        autoCallEnabled,
        autoCallStartHour: Math.min(23, Math.max(0, Number(startHour) || 9)),
        autoCallEndHour: Math.min(23, Math.max(0, Number(endHour) || 21)),
        autoCallScript: script.trim(),
        updatedAt: serverTimestamp(),
      });
      await refreshStores();
      showToast('দোকানের সেটিংস সফলভাবে সেভ হয়েছে!', 'success');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">দোকানের সেটিংস ও অটোমেশন</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          ব্যবসার তথ্য, ডেলিভারি চার্জ, অর্ডার প্রিফিক্স এবং অটো-কল IVR কনফিগারেশন
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5 text-xs">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold flex items-center gap-2 pb-2 border-b border-[#E5E7EB]">
            <Settings className="w-4 h-4 text-[#07865F]" /> সাধারণ তথ্য ও ডেলিভারি চার্জ
          </h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">দোকানের নাম</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">ব্যবসার মোবাইল নম্বর</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">অর্ডার প্রিফিক্স</label>
              <input
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">দোকানের ঠিকানা</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block font-semibold mb-1">ঢাকার ভেতরে চার্জ (৳)</label>
              <input
                type="number"
                value={inDhaka}
                onChange={(e) => setInDhaka(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">ঢাকার পার্শ্ববর্তী চার্জ (৳)</label>
              <input
                type="number"
                value={suburb}
                onChange={(e) => setSuburb(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">ঢাকার বাইরে চার্জ (৳)</label>
              <input
                type="number"
                value={outDhaka}
                onChange={(e) => setOutDhaka(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
          </div>
        </div>

        {/* Auto Call IVR */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
            <h3 className="text-sm font-bold">অটো কনফার্মেশন কল (IVR Demo)</h3>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCallEnabled}
                onChange={(e) => setAutoCallEnabled(e.target.checked)}
                className="accent-[#07865F]"
              />
              <span className="font-semibold">চালু রাখুন</span>
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">শুরুর সময় (ঘণ্টা 0-23)</label>
              <input
                type="number"
                min="0"
                max="23"
                value={startHour}
                onChange={(e) => setStartHour(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">শেষের সময় (ঘণ্টা 0-23)</label>
              <input
                type="number"
                min="0"
                max="23"
                value={endHour}
                onChange={(e) => setEndHour(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">ভয়েস কল স্ক্রিপ্ট (বাংলা)</label>
            <textarea
              rows={2}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-[#07865F] hover:bg-[#066d4d] text-white font-semibold rounded-lg"
        >
          {saving ? 'সেভ হচ্ছে...' : 'সব সেটিংস সেভ করুন'}
        </button>
      </form>
    </div>
  );
};

// 3. Subscription & Billing Page
const PLANS: { id: PlanId; name: string; price: number; features: string[] }[] = [
  { id: 'free_trial', name: 'ফ্রি ট্রায়াল', price: 0, features: ['মাসিক ৩০টি অর্ডার', '১টি স্টাফ অ্যাকাউন্ট', '৫০ SMS ক্রেডিট'] },
  { id: 'starter', name: 'স্টার্টার', price: 790, features: ['মাসিক ১,০০০ অর্ডার', '৩টি স্টাফ অ্যাকাউন্ট', 'সব কুরিয়ার ও AI পার্সার'] },
  { id: 'business', name: 'বিজনেস', price: 1990, features: ['আনলিমিটেড অর্ডার', '১০টি স্টাফ অ্যাকাউন্ট', 'POS + অনলাইন শপ + Webhook'] },
  { id: 'enterprise', name: 'এন্টারপ্রাইজ', price: 4500, features: ['মাল্টি-স্টোর ও কাস্টম ডোমেইন', 'আনলিমিটেড স্টাফ', 'ডেডিকেটেড সাপোর্ট'] },
];

export const SubscriptionPage: React.FC = () => {
  const { activeStore, user, refreshStores } = useAuth();
  const { showToast } = useToast();
  const [gateway, setGateway] = useState<'bkash' | 'nagad' | 'sslcommerz'>('bkash');
  const [processingPlan, setProcessingPlan] = useState<PlanId | null>(null);

  const handleSubscribe = async (plan: (typeof PLANS)[number]) => {
    if (!activeStore || !user) return;
    setProcessingPlan(plan.id);
    try {
      let txRef = `FREE-${Date.now()}`;
      let notice = 'প্ল্যান আপডেট হয়েছে।';

      if (plan.price > 0) {
        const resp = await fetch('/api/payments/create-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ gateway, amount: plan.price, purpose: 'subscription', plan: plan.id }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'পেমেন্ট তৈরি ব্যর্থ');
        txRef = data.txRef;
        notice = data.notice;

        const payId = createSafeId('pay');
        await setDoc(doc(db, 'payments', payId), {
          id: payId,
          storeId: activeStore.id,
          ownerUid: user.uid,
          amount: plan.price,
          gateway,
          txRef,
          purpose: `Subscription: ${plan.name}`,
          status: data.verifiedByGateway ? 'verified' : 'sandbox_demo',
          createdAt: serverTimestamp(),
        });
      }

      const subId = createSafeId('sub');
      await setDoc(doc(db, 'subscriptions', subId), {
        id: subId,
        storeId: activeStore.id,
        ownerUid: user.uid,
        plan: plan.id,
        billingCycle: 'monthly',
        amount: plan.price,
        status: plan.price === 0 ? 'trial' : 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'stores', activeStore.id), {
        plan: plan.id,
        subscriptionStatus: plan.price === 0 ? 'trial' : 'active',
        updatedAt: serverTimestamp(),
      });

      await refreshStores();
      showToast(`${plan.name} প্ল্যান সক্রিয় হয়েছে`, 'success', notice);
    } catch (err) {
      showToast('সাবস্ক্রিপশন আপডেট ব্যর্থ', 'error', err instanceof Error ? err.message : '');
    } finally {
      setProcessingPlan(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">সাবস্ক্রিপশন, প্ল্যান ও বিলিং</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          আপনার বর্তমান প্ল্যান ও ক্রেডিট ব্যালেন্স পরিচালনা করুন
        </p>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 flex items-start gap-2">
        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p>
          লাইভ bKash, Nagad বা SSLCommerz মার্চেন্ট কী `.env`-এ যুক্ত না থাকলে পেমেন্ট যাচাইকরণ <strong>Demo Sandbox Mode</strong> হিসেবে রেকর্ড হবে।
        </p>
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <CreditCard className="w-5 h-5 text-[#07865F]" />
          <div>
            <p className="text-slate-500">বর্তমান সক্রিয় প্ল্যান</p>
            <p className="text-sm font-bold text-[#172033] uppercase">
              {activeStore?.plan} · {activeStore?.subscriptionStatus}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-semibold">পেমেন্ট মাধ্যম:</span>
          {(['bkash', 'nagad', 'sslcommerz'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGateway(g)}
              className={`px-3 py-1.5 rounded-lg font-semibold uppercase ${
                gateway === g ? 'bg-[#07865F] text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {PLANS.map((p) => {
          const isCurrent = activeStore?.plan === p.id;
          return (
            <div
              key={p.id}
              className={`bg-white border rounded-xl p-5 flex flex-col justify-between ${
                isCurrent ? 'border-[#07865F] ring-1 ring-[#07865F]' : 'border-[#E5E7EB]'
              }`}
            >
              <div>
                <h3 className="text-sm font-bold text-[#172033]">{p.name}</h3>
                <p className="text-2xl font-bold font-mono-num text-[#07865F] mt-2">
                  {formatBDT(p.price)}
                  <span className="text-xs font-normal text-slate-500">/মাস</span>
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-600">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#07865F] shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                disabled={isCurrent || processingPlan === p.id}
                onClick={() => handleSubscribe(p)}
                className={`mt-5 w-full py-2 rounded-lg text-xs font-semibold ${
                  isCurrent
                    ? 'bg-emerald-50 text-[#07865F]'
                    : 'bg-[#07865F] hover:bg-[#066d4d] text-white'
                }`}
              >
                {isCurrent ? 'বর্তমান প্ল্যান' : processingPlan === p.id ? 'প্রসেস হচ্ছে...' : 'নির্বাচন করুন'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// 4. Support & Video Guides Page
const VIDEO_GUIDES = [
  { id: 'g1', title: 'কিভাবে ৫ মিনিটে দোকান সেটআপ ও প্রথম অর্ডার তৈরি করবেন', duration: '০৪:২০', steps: ['দোকানের ডেলিভারি চার্জ সেট করুন', 'প্রোডাক্ট ও স্টক যোগ করুন', 'মেসেজ পেস্ট করে AI দিয়ে অর্ডার তৈরি করুন'] },
  { id: 'g2', title: 'কনফার্মেশন ডেস্ক ও ফ্রড চেক ব্যবহারের নিয়ম', duration: '০৩:৪৫', steps: ['পেন্ডিং অর্ডার সিরিয়ালি কল করুন', 'গ্রাহকের পুরনো ডেলিভারি-রিটার্ন ঝুঁকি দেখুন', '১ ক্লিকে কনফার্ম বা ক্যানসেল করুন'] },
  { id: 'g3', title: 'Steadfast, Pathao ও RedX কুরিয়ার বুকিং ও COD হিসাব', duration: '০৫:১০', steps: ['কনফার্মড অর্ডার কুরিয়ারে পাঠান', 'লেবেল প্রিন্ট করুন', 'COD টাকা কুরিয়ার হিসাব পেজে মিলিয়ে নিন'] },
];

export const SupportPage: React.FC = () => {
  const { activeStore, user } = useAuth();
  const { showToast } = useToast();

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('অর্ডার/কুরিয়ার');
  const [message, setMessage] = useState('');
  const [activeGuide, setActiveGuide] = useState<(typeof VIDEO_GUIDES)[number] | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    const q = query(
      collection(db, 'support_tickets'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => setTickets(snap.docs.map((d) => d.data() as SupportTicket)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'support_tickets')
    );
    return unsub;
  }, [user?.uid]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !user || !subject.trim() || !message.trim()) return;
    const id = createSafeId('tkt');
    await setDoc(doc(db, 'support_tickets', id), {
      id,
      storeId: activeStore.id,
      userId: user.uid,
      storeName: activeStore.name,
      subject: subject.trim(),
      category,
      message: message.trim(),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setSubject('');
    setMessage('');
    showToast('সাপোর্ট টিকেট সাবমিট হয়েছে!', 'success');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">সাপোর্ট ও বাংলা ভিডিও গাইড</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          টিউটোরিয়াল দেখুন অথবা যেকোনো সমস্যার জন্য সরাসরি সাপোর্ট টিকেট খুলুন
        </p>
      </div>

      {/* Video Guides */}
      <div className="grid md:grid-cols-3 gap-4">
        {VIDEO_GUIDES.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setActiveGuide(g)}
            className="bg-white border border-[#E5E7EB] hover:border-[#07865F] rounded-xl p-4 text-left space-y-2 transition-colors"
          >
            <div className="flex items-center justify-between text-[#07865F]">
              <PlaySquare className="w-6 h-6" />
              <span className="text-xs font-mono-num font-semibold">{g.duration}</span>
            </div>
            <p className="text-xs font-bold text-[#172033]">{g.title}</p>
            <p className="text-[11px] text-[#07865F] font-semibold">গাইড দেখুন →</p>
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <form onSubmit={handleCreateTicket} className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Headphones className="w-4 h-4 text-[#07865F]" /> নতুন সাপোর্ট টিকেট খুলুন
          </h3>
          <div>
            <label className="block font-semibold mb-1">বিষয় *</label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="আপনার সমস্যার সংক্ষিপ্ত শিরোনাম"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">বিভাগ</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg bg-white"
            >
              <option>অর্ডার/কুরিয়ার</option>
              <option>বিলিং ও পেমেন্ট</option>
              <option>API ও ইন্টিগ্রেশন</option>
              <option>অন্যান্য</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">বিস্তারিত *</label>
            <textarea
              required
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
            />
          </div>
          <button type="submit" className="px-4 py-2 bg-[#07865F] text-white font-semibold rounded-lg">
            টিকেট পাঠান
          </button>
        </form>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold">আপনার সাপোর্ট টিকেট ({tickets.length})</h3>
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {tickets.length === 0 ? (
              <p className="py-8 text-center text-slate-400">কোনো টিকেট নেই</p>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#172033]">{t.subject}</span>
                    <span className="px-2 py-0.5 bg-slate-100 rounded font-semibold">{t.status}</span>
                  </div>
                  <p className="text-slate-600">{t.message}</p>
                  {t.adminReply && (
                    <p className="p-2 bg-emerald-50 text-[#07865F] rounded mt-1">
                      <strong>অ্যাডমিন উত্তর:</strong> {t.adminReply}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400">{formatDateBD(t.createdAt)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {activeGuide && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold">{activeGuide.title}</h3>
              <button type="button" onClick={() => setActiveGuide(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2 text-xs text-slate-700 list-decimal pl-4">
              {activeGuide.steps.map((st, idx) => (
                <li key={idx}>{st}</li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => setActiveGuide(null)}
              className="w-full py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
