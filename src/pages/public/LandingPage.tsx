import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Truck,
  PhoneCall,
  Sparkles,
  BarChart3,
  Package,
  Users,
  MessageSquare,
  Store,
  Code2,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';

const PREVIEW_TABS = [
  { id: 'orders', label: 'অর্ডার' },
  { id: 'confirm', label: 'কনফার্মেশন ডেস্ক' },
  { id: 'cod', label: 'COD হিসাব' },
] as const;

const CHANNELS = [
  'Steadfast',
  'Pathao',
  'RedX',
  'Paperfly',
  'CarryBee',
  'Facebook',
  'Messenger',
  'WhatsApp',
  'Instagram',
  'WooCommerce',
  'Shopify',
  'Daraz',
  'নিজের অনলাইন শপ',
];

const CORE_FEATURES = [
  { icon: Package, title: 'অর্ডার ম্যানেজমেন্ট', desc: 'ফেসবুক, ওয়েবসাইট, ইনবক্স ও ফোনের সব অর্ডার এক তালিকায়।' },
  { icon: PhoneCall, title: 'অটো ও ম্যানুয়াল কনফার্মেশন', desc: 'কনফার্মেশন ডেস্ক ও বাংলা অটো কল স্ক্রিপ্টে ভুয়া অর্ডার ছাঁটাই।' },
  { icon: ShieldCheck, title: 'ফ্রড চেক সিস্টেম', desc: 'কাস্টমারের আগের ডেলিভারি ও রিটার্ন ইতিহাস দেখে রিস্ক স্কোর।' },
  { icon: Truck, title: 'কুরিয়ার বুকিং', desc: 'Steadfast, Pathao, RedX, Paperfly ও CarryBee-তে এক ক্লিকে বুকিং।' },
  { icon: BarChart3, title: 'COD ও টাকা মেলানো', desc: 'কুরিয়ার থেকে পাওনা বনাম হাতে পাওয়া টাকার নিখুঁত হিসাব।' },
  { icon: Package, title: 'ইনভেন্টরি ও স্টক', desc: 'ক্রয়মূল্য, কম স্টক অ্যালার্ট ও ডাবল-কাটা ছাড়াই অটো স্টক আপডেট।' },
  { icon: Users, title: 'কাস্টমার ডিরেক্টরি', desc: 'কাস্টমারের মোট অর্ডার, রিটার্ন ও নোটসহ পূর্ণাঙ্গ প্রোফাইল।' },
  { icon: MessageSquare, title: 'ইউনিফাইড ইনবক্স', desc: 'Messenger, WhatsApp, Instagram ও ওয়েব চ্যাট এক জায়গায়।' },
  { icon: Sparkles, title: 'আলো AI সহকারী', desc: 'বাংলায় জিজ্ঞেস করেই জানুন আজকের বিক্রি, লাভ, স্টক ও রিটার্ন।' },
  { icon: BarChart3, title: 'রিপোর্ট ও অ্যানালিটিক্স', desc: 'বিক্রি, লাভ-ক্ষতি, কুরিয়ার ও স্টক রিপোর্ট CSV/PDF ডাউনলোড।' },
  { icon: Store, title: 'দোকানে বিক্রি (POS)', desc: 'বারকোড স্ক্যান, ক্যাশ/বিকাশ/নগদ পেমেন্ট ও রসিদ প্রিন্ট।' },
  { icon: Code2, title: 'API ও Webhook', desc: 'নিজের ওয়েবসাইট ও ইআরপি সংযোগের জন্য নিরাপদ REST API।' },
];

const FAQS = [
  {
    q: 'ShopManager BD ব্যবহার করতে কি আলাদা কোনো সফটওয়্যার ইনস্টল করতে হবে?',
    a: 'না, এটি সম্পূর্ণ ক্লাউড-ভিত্তিক ওয়েব প্ল্যাটফর্ম। কম্পিউটার, ট্যাবলেট বা মোবাইল ব্রাউজার থেকেই যেকোনো সময় ব্যবহার করতে পারবেন।',
  },
  {
    q: 'একটি অ্যাকাউন্ট থেকে কি একাধিক দোকান পরিচালনা করা যাবে?',
    a: 'হ্যাঁ, Business ও Enterprise প্ল্যানে একটি লগইন থেকেই একাধিক স্টোর তৈরি ও আলাদাভাবে পরিচালনা করা যায়। প্রতিটি স্টোরের ডেটা সম্পূর্ণ পৃথক থাকে।',
  },
  {
    q: 'Steadfast, Pathao ও RedX কুরিয়ার কিভাবে যুক্ত করব?',
    a: 'সেটিংস > কুরিয়ার সেটিংস থেকে আপনার কুরিয়ার API Key যুক্ত করলে সরাসরি লাইভ বুকিং হবে। আর কী না থাকলে Demo Mode-এ পুরো সিস্টেম পরীক্ষা করে দেখতে পারবেন।',
  },
  {
    q: 'আমার দোকানের তথ্য কি অন্য ব্যবসায়ী দেখতে পারবেন?',
    a: 'কখনোই না। প্রতিটি স্টোর Multi-Tenant নিরাপত্তা নিয়ম দিয়ে সুরক্ষিত। আপনার দোকানের অর্ডার, কাস্টমার ও লাভের হিসাব শুধু আপনি ও আপনার অনুমোদিত কর্মচারীরাই দেখতে পারবেন।',
  },
];

export const LandingPage: React.FC = () => {
  const [previewTab, setPreviewTab] = useState<'orders' | 'confirm' | 'cod'>('orders');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#172033]">
      {/* Top Navigation Bar (Strict 3-zone layout) */}
      <header className="sticky top-0 z-40 bg-[#04281D]/95 backdrop-blur border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="shrink-0">
            <BrandLogo variant="light" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-emerald-100/90">
            <Link to="/features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              ফিচারসমূহ
            </Link>
            <Link to="/pricing" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              মূল্য তালিকা
            </Link>
            <Link to="/plugins" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              প্লাগইন
            </Link>
            <Link to="/about" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              আমাদের কথা
            </Link>
            <Link to="/contact" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              যোগাযোগ
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-4 shrink-0">
            <Link
              to="/login"
              className="text-sm font-medium text-emerald-100 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              লগইন
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 bg-[#13B981] hover:bg-[#10a371] text-[#04281D] text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              রেজিস্ট্রেশন করুন
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenu(!mobileMenu)}
            className="md:hidden text-white p-2 rounded-lg hover:bg-white/10"
            aria-label="মেনু"
          >
            {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="md:hidden bg-[#04281D] border-t border-white/10 px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm text-emerald-100">
              <Link to="/features" className="py-1.5" onClick={() => setMobileMenu(false)}>ফিচারসমূহ</Link>
              <Link to="/pricing" className="py-1.5" onClick={() => setMobileMenu(false)}>মূল্য তালিকা</Link>
              <Link to="/plugins" className="py-1.5" onClick={() => setMobileMenu(false)}>প্লাগইন</Link>
              <Link to="/about" className="py-1.5" onClick={() => setMobileMenu(false)}>আমাদের কথা</Link>
              <Link to="/contact" className="py-1.5" onClick={() => setMobileMenu(false)}>যোগাযোগ</Link>
            </div>
            <div className="pt-2 border-t border-white/10 flex items-center gap-3">
              <Link to="/login" className="flex-1 text-center py-2 text-sm text-white border border-white/20 rounded-lg">
                লগইন
              </Link>
              <Link to="/register" className="flex-1 text-center py-2 text-sm font-bold bg-[#13B981] text-[#04281D] rounded-lg">
                রেজিস্ট্রেশন
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="bg-emerald-grid text-white pt-14 pb-20 px-4 sm:px-6 lg:px-8 border-b border-emerald-950">
        <div className="max-w-5xl mx-auto text-center">
          <p className="text-xs sm:text-sm font-medium text-emerald-300 mb-4 tracking-wide">
            ফেসবুক, ওয়েবসাইট ও শোরুম বিক্রেতাদের জন্য নির্মিত
          </p>
          <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-bold leading-[1.2] tracking-tight text-white max-w-3xl mx-auto" style={{ textWrap: 'balance' }}>
            আপনার অনলাইন ব্যবসার সবকিছু এখন <span className="text-[#13B981]">এক জায়গায়</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-emerald-100/85 max-w-2xl mx-auto leading-relaxed">
            কে অর্ডার করল, কোন পার্সেল রিটার্ন এলো, কুরিয়ার কত টাকা দিল, কত লাভ হলো — এত কিছু মাথায় রাখা যায়? ShopManager BD সব হিসাব রাখে, আপনি শুধু ব্যবসা বড় করুন।
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#13B981] hover:bg-[#10a371] text-[#04281D] font-bold text-base rounded-lg transition-colors whitespace-nowrap"
            >
              রেজিস্ট্রেশন করুন
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#panel-preview"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/20 text-white font-medium text-base rounded-lg transition-colors whitespace-nowrap"
            >
              ডেমো দেখুন
            </a>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm text-emerald-200/85">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#13B981]" />
              ফ্রি ট্রায়াল শুরু · কোনো সেটআপ ফি নেই
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#13B981]" />
              প্রতি পার্সেল মাত্র ৳০.৫০ থেকে
            </span>
          </div>

          {/* Interactive Dashboard Preview Window */}
          <div id="panel-preview" className="mt-12 rounded-2xl bg-[#101A2E] p-2 sm:p-3 border border-white/15 shadow-2xl text-left">
            <div className="bg-white rounded-xl overflow-hidden border border-[#E5E7EB]">
              {/* Mock App Topbar inside Preview */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#E5E7EB] bg-white">
                <div className="flex items-center gap-4">
                  <BrandLogo variant="dark" compact />
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                    {PREVIEW_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPreviewTab(tab.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          previewTab === tab.id
                            ? 'bg-white text-[#07865F] shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <span>সাপোর্ট: +880 1800-000000</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#07865F] font-semibold">Asia/Dhaka</span>
                </div>
              </div>

              {/* Preview Body */}
              {previewTab === 'orders' && (
                <div className="p-4 sm:p-6 bg-[#F4F6F9]">
                  <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs text-slate-500 border-b border-[#E5E7EB]">
                        <tr>
                          <th className="py-3 px-4 font-semibold">অর্ডার</th>
                          <th className="py-3 px-4 font-semibold">কাস্টমার</th>
                          <th className="py-3 px-4 font-semibold">প্রোডাক্ট</th>
                          <th className="py-3 px-4 font-semibold">স্ট্যাটাস</th>
                          <th className="py-3 px-4 font-semibold">ফ্রড চেক</th>
                          <th className="py-3 px-4 font-semibold text-right">মোট</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB] text-[#172033]">
                        <tr>
                          <td className="py-3 px-4 font-mono-num font-semibold text-[#07865F]">#ORD-245</td>
                          <td className="py-3 px-4">রহিম উদ্দিন · মিরপুর, ঢাকা</td>
                          <td className="py-3 px-4">অ্যালোভেরা ফেস ক্রিম x1</td>
                          <td className="py-3 px-4 text-emerald-700 font-medium">ডেলিভারি হয়েছে</td>
                          <td className="py-3 px-4 text-emerald-700 font-medium tabular-nums">নিরাপদ ৯৪%</td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold">৳৭১০</td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-mono-num font-semibold text-[#07865F]">#ORD-244</td>
                          <td className="py-3 px-4">কামাল হাসান · ধানমন্ডি, ঢাকা</td>
                          <td className="py-3 px-4">চামড়ার স্যান্ডেল x1</td>
                          <td className="py-3 px-4 text-amber-700 font-medium">পেন্ডিং</td>
                          <td className="py-3 px-4 text-emerald-700 font-medium tabular-nums">নিরাপদ ৮৮%</td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold">৳২,০৬০</td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-mono-num font-semibold text-[#07865F]">#ORD-242</td>
                          <td className="py-3 px-4">আরিফ হোসেন · হাটহাজারী, চট্টগ্রাম</td>
                          <td className="py-3 px-4">জামদানি শাড়ি x1</td>
                          <td className="py-3 px-4 text-sky-700 font-medium">কনফার্ম হয়েছে</td>
                          <td className="py-3 px-4 text-amber-700 font-medium tabular-nums">ঝুঁকি ৪৮%</td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold">৳২,৭১০</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {previewTab === 'confirm' && (
                <div className="p-4 sm:p-6 bg-[#F4F6F9] grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-2.5">
                    <p className="text-xs font-semibold text-slate-500">কল কিউ (৩টি পেন্ডিং)</p>
                    <div className="p-3 rounded-lg bg-emerald-50 border border-[#07865F]/30">
                      <div className="flex justify-between font-semibold text-sm">
                        <span>আরিফ হোসেন</span>
                        <span className="font-mono-num">৳২,৭১০</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">#ORD-251 · চট্টগ্রাম</p>
                    </div>
                    <div className="p-3 rounded-lg border border-[#E5E7EB]">
                      <div className="flex justify-between font-semibold text-sm">
                        <span>তানজিলা আক্তার</span>
                        <span className="font-mono-num">৳২,১৫০</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">#ORD-238 · ধানমন্ডি</p>
                    </div>
                  </div>
                  <div className="lg:col-span-2 bg-white border border-[#E5E7EB] rounded-xl p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-[#172033]">আরিফ হোসেন</h3>
                        <span className="text-xs font-semibold text-amber-700">ঝুঁকি ৪৮% · ১১ ডেলিভারি / ১০ ফেরত</span>
                      </div>
                      <p className="text-sm text-slate-600 mt-1">কলেজ রোড, হাটহাজারী, চট্টগ্রাম · +8801819345723</p>
                      <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-[#E5E7EB] flex justify-between text-sm">
                        <span>জামদানি শাড়ি (১টি) + ডেলিভারি চার্জ ৳৬০</span>
                        <span className="font-mono-num font-bold">৳২,৭১০</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="px-4 py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg">কনফার্ম করুন</span>
                      <span className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg">ফোন ধরেনি</span>
                      <span className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg">পরে কল</span>
                    </div>
                  </div>
                </div>
              )}

              {previewTab === 'cod' && (
                <div className="p-4 sm:p-6 bg-[#F4F6F9] grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
                    <p className="text-xs text-slate-500">কুরিয়ার থেকে পাওনা (Expected COD)</p>
                    <p className="text-2xl font-bold font-mono-num text-[#172033] mt-1">৳১,৪৮,৫০০</p>
                  </div>
                  <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
                    <p className="text-xs text-slate-500">ব্যাংকে/হাতে পেয়েছি</p>
                    <p className="text-2xl font-bold font-mono-num text-[#07865F] mt-1">৳১,৪৭,২০০</p>
                  </div>
                  <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
                    <p className="text-xs text-slate-500">কম/দাবি করা হয়েছে</p>
                    <p className="text-2xl font-bold font-mono-num text-red-600 mt-1">৳১,৩০০</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Supported Channels & Couriers */}
      <section className="py-12 bg-white border-b border-[#E5E7EB] px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto text-center">
          <h2 className="text-xl sm:text-2xl font-bold text-[#172033]">
            যেখান থেকেই অর্ডার আসুক, যেভাবেই ডেলিভারি যাক
          </h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {CHANNELS.map((ch) => (
              <div
                key={ch}
                className="px-4 py-2.5 bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg text-sm font-semibold text-slate-700"
              >
                {ch}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Daily Workflow Story */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-semibold text-[#07865F] tracking-wide mb-2">আপনার একটি দিন</p>
          <h2 className="text-2xl sm:text-4xl font-bold text-[#172033]">সকাল থেকে রাত, কাজগুলো যেভাবে সহজ হবে</h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3">
            অর্ডার এন্ট্রি, বুকিং আর কুরিয়ারের হিসাবেই পুরো দিন চলে যায়। এবার সবকিছু স্বয়ংক্রিয়ভাবে সাজানো থাকবে।
          </p>
        </div>

        <div className="space-y-6">
          {[
            {
              time: 'সকাল',
              title: 'মেসেজ পেস্ট করলেই অর্ডার',
              desc: 'ফেসবুক বা হোয়াটসঅ্যাপের মেসেজ পেস্ট করুন—আলো AI নিজেই নাম, মোবাইল নম্বর, ঠিকানা, জেলা ও প্রোডাক্ট আলাদা করে অর্ডার ফর্ম পূরণ করে দেবে।',
              sample: 'নাসরিন আক্তার, 01712345678, মিরপুর ১০, ঢাকা → নাম, নম্বর ও জেলা অটো সেট!',
            },
            {
              time: 'দুপুর',
              title: 'পাঠানোর আগেই ফ্রড চেক',
              desc: 'অর্ডারের পাশেই দেখবেন এই কাস্টমার আগে কতটি পার্সেল নিয়েছেন এবং কতগুলো রিটার্ন করেছেন। ঝুঁকি থাকলে আগেই সতর্ক হবেন।',
              sample: 'নিরাপদ ৯৪% (১৭ ডেলিভারি / ১ রিটার্ন) — কনফার্ম করার আগে পূর্ণ স্বচ্ছতা।',
            },
            {
              time: 'বিকাল',
              title: 'একসাথে বুকিং, একসাথে লেবেল',
              desc: 'Steadfast, Pathao, RedX, Paperfly বা CarryBee-তে এক ক্লিকে বাল্ক পার্সেল বুকিং ও প্রিন্ট-রেডি লেবেল তৈরি করুন।',
              sample: '#ORD-10482 (Steadfast) · #ORD-10483 (Pathao) · #ORD-10484 (RedX)',
            },
            {
              time: 'রাত ও মাস শেষে',
              title: 'COD টাকা মেলানো ও ব্যবসার আসল লাভ',
              desc: 'প্রতিটি পার্সেলের Expected COD বনাম Received COD পাশাপাশি মিলিয়ে নিন এবং ক্রয়মূল্য ও বিজ্ঞাপন খরচ বাদ দিয়ে আসল নিট লাভ দেখুন।',
              sample: 'বিক্রি ৳৪,৮৫,০০০ − ক্রয় ৳২,৯০,৩০০ − কুরিয়ার ও বিজ্ঞাপন ৳৯০,০০০ = নিট লাভ ৳১,০৪,৭০০',
            },
          ].map((step) => (
            <div
              key={step.time}
              className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
            >
              <div className="lg:col-span-7">
                <span className="text-xs font-bold text-[#07865F]">{step.time}</span>
                <h3 className="text-xl sm:text-2xl font-bold text-[#172033] mt-1">{step.title}</h3>
                <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">{step.desc}</p>
              </div>
              <div className="lg:col-span-5 bg-[#FAF9F6] border border-[#E5E7EB] rounded-xl p-4 text-sm text-[#172033] font-medium">
                {step.sample}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 12 Core Features */}
      <section className="py-16 bg-white border-y border-[#E5E7EB] px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#172033]">ব্যবসা বড় হলে প্যানেলও সাথে বড় হয়</h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2">
              ছোট ফেসবুক পেজ থেকে শুরু করে বড় মাল্টি-স্টাফ ই-কমার্স প্রতিষ্ঠানের সব মডিউল।
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {CORE_FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="p-5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6]">
                  <div className="w-10 h-10 rounded-lg bg-[#07865F]/10 text-[#07865F] flex items-center justify-center mb-3">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#172033]">{f.title}</h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Alo AI Spotlight */}
      <section className="bg-dark-grid text-white py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold text-[#13B981] mb-2">আলো AI (Gemini চালিত)</p>
            <h2 className="text-2xl sm:text-4xl font-bold leading-snug">
              হিসাব জানতে Excel খুলবেন কেন? <span className="text-[#13B981]">আলোকে জিজ্ঞেস করুন।</span>
            </h2>
            <p className="text-slate-300 mt-3 text-sm sm:text-base leading-relaxed">
              বাংলায় বা বাংলিশে লিখুন—উত্তর আসবে আপনার দোকানের প্রকৃত হিসাব দেখে। গুরুত্বপূর্ণ অ্যাকশন নেওয়ার আগে অবশ্যই আপনার অনুমতি নেবে।
            </p>
            <div className="mt-6 space-y-3 text-sm text-slate-300">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#13B981] mt-1 shrink-0" />
                <span>আজ কত অর্ডার, কত লাভ, কুরিয়ারে কত টাকা আটকে আছে — সাথে সাথে উত্তর</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#13B981] mt-1 shrink-0" />
                <span>কোন প্রোডাক্ট বেশি বিক্রি হচ্ছে ও কোন এলাকায় রিটার্ন বেশি তা বিশ্লেষণ</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#13B981] mt-1 shrink-0" />
                <span>স্টাফ কতটা আর্থিক তথ্য দেখবে তা আপনি রোল দিয়ে নিয়ন্ত্রণ করতে পারবেন</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#101A2E] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="font-bold text-sm text-white">আলো AI সহকারী</span>
              <span className="text-xs text-slate-400">নমুনা কথোপকথন</span>
            </div>
            <div className="flex justify-end">
              <div className="bg-[#13B981] text-[#04281D] font-medium text-sm px-4 py-2.5 rounded-xl max-w-xs">
                কোন প্রোডাক্ট বেশি রিটার্ন আসছে?
              </div>
            </div>
            <div className="bg-slate-800/80 text-slate-100 text-sm px-4 py-3 rounded-xl">
              গত ৭ দিনে লাল জামদানি শাড়িটা সবচেয়ে বেশি রিটার্ন এসেছে (৬টি)। এর মধ্যে ৪টি চট্টগ্রাম থেকে।
            </div>
            <div className="flex justify-end">
              <div className="bg-[#13B981] text-[#04281D] font-medium text-sm px-4 py-2.5 rounded-xl max-w-xs">
                এই মাসে সেরা কাস্টমারকে ধন্যবাদ জানাও
              </div>
            </div>
            <div className="bg-slate-800/80 text-slate-100 text-sm px-4 py-3 rounded-xl space-y-2">
              <p className="font-semibold text-[#13B981]">এই মেসেজটি পাঠাব?</p>
              <p className="text-xs text-slate-300">
                "প্রিয় নাসরিন আক্তার, এই মাসে আমাদের সাথে থাকার জন্য ধন্যবাদ!"
              </p>
              <div className="flex gap-2 pt-1">
                <span className="px-3 py-1 bg-[#13B981] text-[#04281D] text-xs font-bold rounded">হ্যাঁ, পাঠান</span>
                <span className="px-3 py-1 bg-slate-700 text-slate-200 text-xs rounded">বদলান</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#172033]">সহজ ও সাশ্রয়ী প্যাকেজ</h2>
          <p className="text-sm text-slate-600 mt-2">ব্যবসার আকার অনুযায়ী প্যাকেজ বেছে নিন, যেকোনো সময় আপগ্রেড করা যাবে।</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { name: 'Free Trial', price: '৳০', period: '১৪ দিন ফ্রি', limit: 'মাসে ১০০ অর্ডার', target: 'নতুন শুরু করার জন্য' },
            { name: 'Starter', price: '৳৪৯০', period: 'প্রতি মাস', limit: 'মাসে ১,০০০ অর্ডার + ২ স্টাফ', target: 'দ্রুত বর্ধনশীল ফেসবুক শপ' },
            { name: 'Business', price: '৳১,২৯০', period: 'প্রতি মাস', limit: 'আনলিমিটেড অর্ডার + ১০ স্টাফ + POS', target: 'পূর্ণাঙ্গ ই-কমার্স ও শোরুম', featured: true },
            { name: 'Enterprise', price: '৳২,৯৯০', period: 'প্রতি মাস', limit: 'মাল্টি-স্টোর + ডেডিকেটেড API', target: 'বড় ব্র্যান্ড ও টিম' },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`rounded-2xl p-6 bg-white border flex flex-col justify-between ${
                plan.featured ? 'border-[#07865F] ring-1 ring-[#07865F]' : 'border-[#E5E7EB]'
              }`}
            >
              <div>
                <p className="text-sm font-bold text-[#07865F]">{plan.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">{plan.target}</p>
                <p className="text-3xl font-bold font-mono-num text-[#172033] mt-4">{plan.price}</p>
                <p className="text-xs text-slate-500">{plan.period}</p>
                <p className="text-sm text-slate-700 mt-4 pt-4 border-t border-[#E5E7EB] font-medium">
                  {plan.limit}
                </p>
              </div>
              <Link
                to="/register"
                className={`mt-6 text-center py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  plan.featured
                    ? 'bg-[#07865F] text-white hover:bg-[#066d4d]'
                    : 'bg-slate-100 text-[#172033] hover:bg-slate-200'
                }`}
              >
                শুরু করুন
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-12 bg-white border-y border-[#E5E7EB] px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl font-bold text-center text-[#172033] mb-8">বাংলাদেশি উদ্যোক্তাদের অভিজ্ঞতা</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                name: 'রাকিব হাসান',
                role: 'স্বত্বাধিকারী, রাকিব ফ্যাশন হাউস (ঢাকা)',
                quote: 'আগে প্রতিদিন রাত ১২টা পর্যন্ত এক্সেলে কুরিয়ারের টাকা মেলাতে হতো। এখন এক ক্লিকেই বুকিং আর অটো COD হিসাব হয়ে যায়।',
              },
              {
                name: 'সাবিনা ইয়াসমিন',
                role: 'প্রতিষ্ঠাতা, নীলপদ্ম বুটিক (চট্টগ্রাম)',
                quote: 'কনফার্মেশন ডেস্ক ও ফ্রড চেক ব্যবহার করার পর আমাদের রিটার্ন রেট ১৮% থেকে কমে ৭%-এ নেমে এসেছে।',
              },
              {
                name: 'মেহেদী হাসান',
                role: 'ম্যানেজার, আরবান লেদার বিডি (গাজীপুর)',
                quote: 'আলো AI-কে বাংলায় জিজ্ঞেস করলেই বলে দেয় কোন প্রোডাক্টের স্টক কমছে আর এই মাসের নিট লাভ কত।',
              },
            ].map((t) => (
              <div key={t.name} className="p-5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6]">
                <p className="text-sm text-slate-700 leading-relaxed">"{t.quote}"</p>
                <div className="mt-4 pt-3 border-t border-[#E5E7EB]">
                  <p className="text-sm font-bold text-[#172033]">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
        <h2 className="text-2xl sm:text-3xl font-bold text-center text-[#172033] mb-8">সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)</h2>
        <div className="space-y-3">
          {FAQS.map((item, idx) => (
            <div key={item.q} className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 py-4 flex items-center justify-between text-left font-semibold text-sm sm:text-base text-[#172033]"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`}
                />
              </button>
              {openFaq === idx && (
                <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-[#E5E7EB] pt-3">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#080E1A] text-slate-300 py-12 px-4 sm:px-6 lg:px-8 border-t border-white/10">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <BrandLogo variant="light" />
            <p className="text-xs text-slate-400 mt-3 leading-relaxed">
              বাংলাদেশের অনলাইন সেলার ও রিটেইল ব্যবসায়ীদের জন্য পূর্ণাঙ্গ Multi-Tenant ব্যবসা পরিচালনা প্ল্যাটফর্ম।
            </p>
            <p className="text-sm font-semibold text-white mt-4">WhatsApp সাপোর্ট: +880 1800-000000</p>
          </div>
          <div>
            <p className="text-sm font-bold text-emerald-400 mb-3">এক নজরে</p>
            <ul className="space-y-2 text-sm">
              <li><Link to="/" className="hover:text-white">হোম</Link></li>
              <li><Link to="/features" className="hover:text-white">ফিচারসমূহ</Link></li>
              <li><Link to="/pricing" className="hover:text-white">মূল্য তালিকা</Link></li>
              <li><Link to="/about" className="hover:text-white">আমাদের সম্পর্কে</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-bold text-emerald-400 mb-3">সমাধান</p>
            <ul className="space-y-2 text-sm">
              <li><Link to="/plugins" className="hover:text-white">প্লাগইন ও কুরিয়ার</Link></li>
              <li><Link to="/faq" className="hover:text-white">FAQ</Link></li>
              <li><Link to="/contact" className="hover:text-white">যোগাযোগ</Link></li>
              <li><Link to="/login" className="hover:text-white">মার্চেন্ট লগইন</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-bold text-emerald-400 mb-3">নিয়মকানুন</p>
            <ul className="space-y-2 text-sm">
              <li><Link to="/privacy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms & Conditions</Link></li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <span>© ২০২৬ ShopManager BD. সর্বস্বত্ব সংরক্ষিত।</span>
          <span>আপনার পুরো ব্যবসা, এক জায়গায়।</span>
        </div>
      </footer>
    </div>
  );
};
