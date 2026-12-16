import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Phone, Store, User } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { useAuth, sendPasswordResetEmail } from '../../contexts/AuthContext';
import { auth } from '../../lib/firebase';
import { useToast } from '../../contexts/ToastContext';
import { isValidBDPhone } from '../../lib/formatters';

const AuthShowcasePanel: React.FC<{ mode: 'login' | 'register' }> = ({ mode }) => (
  <div className="hidden lg:flex lg:w-1/2 bg-emerald-grid text-white p-10 flex-col justify-between">
    <div>
      <Link to="/"><BrandLogo variant="light" /></Link>
      <div className="mt-14 max-w-md">
        <h2 className="text-3xl font-bold leading-snug">
          অর্ডার থেকে টাকা হাতে পাওয়া পর্যন্ত, <span className="text-[#13B981]">সব এক জায়গায়</span>
        </h2>
        <p className="text-emerald-100/80 mt-3 text-sm leading-relaxed">
          ফ্রড চেক, কুরিয়ার বুকিং, পার্সেল ট্র্যাকিং আর কুরিয়ারের টাকা মেলানো — একটাই নিরাপদ প্যানেলে।
        </p>

        <div className="mt-8 bg-white text-[#172033] rounded-2xl p-5 shadow-2xl">
          {mode === 'register' ? (
            <>
              <div className="flex items-center justify-between pb-3 border-b border-dashed border-slate-200">
                <div>
                  <p className="font-bold text-sm">সব অর্ডার এক জায়গায়</p>
                  <p className="text-xs text-slate-500">যেখান থেকেই আসুক, একই লিস্টে</p>
                </div>
                <span className="text-lg font-bold font-mono-num text-[#07865F]">৪৮টি অর্ডার</span>
              </div>
              <div className="mt-4 space-y-2.5 text-xs">
                {[
                  ['ফেসবুক পেজ', '১৮টি'],
                  ['নিজের ওয়েবসাইট', '১২টি'],
                  ['অনলাইন দোকান', '৯টি'],
                  ['ফোন অর্ডার', '৬টি'],
                  ['দোকানে বিক্রি (POS)', '৩টি'],
                ].map(([label, count]) => (
                  <div key={label} className="flex items-center justify-between">
                    <span className="text-slate-600">{label}</span>
                    <span className="font-semibold font-mono-num">{count}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 p-2.5 rounded-lg bg-emerald-50 text-[#07865F] text-xs font-bold flex justify-between">
                <span>আজকের মোট অর্ডার</span>
                <span className="font-mono-num">৪৮টি</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between pb-3 border-b border-dashed border-slate-200">
                <div>
                  <p className="font-bold text-sm">কুরিয়ার বুকিং ও ট্র্যাকিং</p>
                  <p className="text-xs text-slate-500">নাসরিন আক্তার, মিরপুর ১০, ঢাকা</p>
                </div>
                <span className="text-lg font-bold font-mono-num text-[#172033]">৳১,২৫০</span>
              </div>
              <div className="mt-4 space-y-2 text-xs">
                {[
                  ['অর্ডার এসেছে', 'ফেসবুক পেজ'],
                  ['ফ্রড চেক', '৯২% নিরাপদ'],
                  ['কনফার্ম হয়েছে', 'ফোনে'],
                  ['কুরিয়ারে বুক হয়েছে', 'Steadfast'],
                  ['ডেলিভারি হয়েছে', 'সম্পন্ন'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#07865F]" /> {k}
                    </span>
                    <span className="text-slate-500 font-medium">{v}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 p-2.5 rounded-lg bg-emerald-50 text-[#07865F] text-xs font-bold flex justify-between">
                <span>কুরিয়ারের টাকা মিলেছে</span>
                <span className="font-mono-num">৳১,২৫০</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
    <p className="text-xs text-emerald-200/70">Asia/Dhaka · BDT (৳) · Multi-Tenant SaaS</p>
  </div>
);

export const LoginPage: React.FC = () => {
  const { signInWithGoogle, loginWithEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
      showToast('সফলভাবে লগইন হয়েছে!', 'success');
      navigate('/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Google লগইন ব্যর্থ হয়েছে।', 'error', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      showToast('ইমেইল এবং পাসওয়ার্ড দিন।', 'error');
      return;
    }
    setLoading(true);
    try {
      await loginWithEmail(email, password);
      showToast('স্বাগতম! লগইন সফল হয়েছে।', 'success');
      navigate('/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'EMAIL_NOT_VERIFIED') {
        showToast(
          'ইমেইল ভেরিফিকেশন বাকি আছে',
          'info',
          'আপনার ইমেইলে ভেরিফিকেশন লিংক পাঠানো হয়েছে। ভেরিফাই করে লগইন করুন অথবা Google দিয়ে সাইন-ইন করুন।'
        );
      } else if (msg.includes('auth/operation-not-allowed')) {
        showToast(
          'ইমেইল/পাসওয়ার্ড লগইন সক্রিয় নেই',
          'info',
          'দ্রুত শুরু করতে নিচের "Google দিয়ে সাইন-ইন করুন" বাটনে ক্লিক করুন।'
        );
      } else {
        showToast('ইমেইল বা পাসওয়ার্ড সঠিক নয়।', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      showToast('পাসওয়ার্ড রিসেট করতে আগে আপনার ইমেইল লিখুন।', 'info');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      showToast('পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।', 'success', 'আপনার ইমেইল ইনবক্স চেক করুন।');
    } catch {
      showToast('রিসেট ইমেইল পাঠানো যায়নি।', 'error');
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      <AuthShowcasePanel mode="login" />
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10">
        <div className="lg:hidden mb-6">
          <Link to="/"><BrandLogo variant="dark" /></Link>
        </div>

        <div className="max-w-md w-full mx-auto bg-white border border-[#E5E7EB] rounded-2xl p-7 shadow-sm">
          <h1 className="text-2xl font-bold text-[#172033]">লগইন করুন</h1>
          <p className="text-sm text-slate-500 mt-1">আপনার স্টোর ড্যাশবোর্ডে প্রবেশ করুন</p>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="mt-5 w-full py-2.5 px-4 border border-[#E5E7EB] hover:bg-slate-50 rounded-lg text-sm font-semibold text-[#172033] flex items-center justify-center gap-2.5 transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            Google দিয়ে দ্রুত লগইন করুন
          </button>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="flex-1 h-px bg-[#E5E7EB]" />
            <span>অথবা ইমেইল দিয়ে</span>
            <div className="flex-1 h-px bg-[#E5E7EB]" />
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ইমেইল</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:border-[#07865F]"
                  placeholder="name@example.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">পাসওয়ার্ড</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:border-[#07865F]"
                  placeholder="আপনার পাসওয়ার্ড লিখুন"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-[#07865F]"
                />
                আমাকে মনে রাখুন
              </label>
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-[#07865F] font-semibold hover:underline"
              >
                পাসওয়ার্ড ভুলে গেছেন?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#07865F] hover:bg-[#066d4d] text-white font-semibold text-sm rounded-lg inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              লগইন করুন <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-xs text-center text-slate-500 mt-5 pt-4 border-t border-[#E5E7EB]">
            অ্যাকাউন্ট নেই?{' '}
            <Link to="/register" className="text-[#07865F] font-bold hover:underline">
              নতুন অ্যাকাউন্ট খুলুন
            </Link>
          </p>
        </div>

        <div className="max-w-md w-full mx-auto flex items-center justify-between text-xs text-slate-400 mt-6">
          <span>© ২০২৬ ShopManager BD</span>
          <div className="flex gap-3">
            <Link to="/privacy" className="hover:text-slate-600">গোপনীয়তা নীতি</Link>
            <Link to="/terms" className="hover:text-slate-600">শর্তাবলী</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { signInWithGoogle, registerWithEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleGoogleSignup = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
      showToast('Google অ্যাকাউন্ট যুক্ত হয়েছে!', 'success');
      navigate('/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('রেজিস্ট্রেশন ব্যর্থ হয়েছে।', 'error', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !storeName.trim() || !phone.trim() || !email.trim()) {
      showToast('সবগুলো প্রয়োজনীয় ঘর পূরণ করুন।', 'error');
      return;
    }
    if (!isValidBDPhone(phone)) {
      showToast('সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01712345678)।', 'error');
      return;
    }
    if (password.length < 6) {
      showToast('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'error');
      return;
    }
    if (password !== confirmPassword) {
      showToast('পাসওয়ার্ড ও Confirm Password মিলছে না।', 'error');
      return;
    }

    setLoading(true);
    try {
      await registerWithEmail({ name, storeName, phone, email, password });
      showToast(
        'অ্যাকাউন্ট তৈরি হয়েছে!',
        'success',
        'আপনার ইমেইলে ভেরিফিকেশন লিংক পাঠানো হয়েছে। লিংকে ক্লিক করে লগইন করুন।'
      );
      navigate('/login');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('auth/operation-not-allowed')) {
        showToast(
          'ইমেইল রেজিস্ট্রেশন Firebase-এ সক্রিয় নেই',
          'info',
          'এখনই শুরু করতে উপরের "Google দিয়ে অ্যাকাউন্ট খুলুন" বাটন ব্যবহার করুন।'
        );
      } else if (msg.includes('auth/email-already-in-use')) {
        showToast('এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে।', 'error');
      } else {
        showToast('রেজিস্ট্রেশন সম্পন্ন হয়নি।', 'error', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      <AuthShowcasePanel mode="register" />
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10">
        <div className="lg:hidden mb-6">
          <Link to="/"><BrandLogo variant="dark" /></Link>
        </div>

        <div className="max-w-md w-full mx-auto bg-white border border-[#E5E7EB] rounded-2xl p-7 shadow-sm">
          <h1 className="text-2xl font-bold text-[#172033]">নতুন অ্যাকাউন্ট খুলুন</h1>
          <p className="text-sm text-slate-500 mt-1">কয়েকটি তথ্য দিন, এক মিনিটেই দোকান চালু হবে</p>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignup}
            className="mt-4 w-full py-2.5 px-4 border border-[#E5E7EB] hover:bg-slate-50 rounded-lg text-sm font-semibold text-[#172033] flex items-center justify-center gap-2.5 transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            Google দিয়ে দ্রুত অ্যাকাউন্ট খুলুন
          </button>

          <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
            <div className="flex-1 h-px bg-[#E5E7EB]" />
            <span>অথবা ফর্ম পূরণ করুন</span>
            <div className="flex-1 h-px bg-[#E5E7EB]" />
          </div>

          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">আপনার নাম</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                  placeholder="যেমন: রাকিব হাসান"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">দোকানের নাম</label>
              <div className="relative">
                <Store className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                  placeholder="যেমন: রাকিব ফ্যাশন হাউস"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                  placeholder="01XXXXXXXXX"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ইমেইল</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                  placeholder="shop@example.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">পাসওয়ার্ড</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                    placeholder="কমপক্ষে ৬ অক্ষর"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-2.5 top-2 text-slate-400"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password</label>
                <input
                  type={showPass ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                  placeholder="আবার লিখুন"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 bg-[#07865F] hover:bg-[#066d4d] text-white font-semibold text-sm rounded-lg inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              অ্যাকাউন্ট খুলুন <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-xs text-center text-slate-500 mt-4 pt-3 border-t border-[#E5E7EB]">
            আগেই অ্যাকাউন্ট আছে?{' '}
            <Link to="/login" className="text-[#07865F] font-bold hover:underline">
              লগইন করুন
            </Link>
          </p>
        </div>

        <div className="max-w-md w-full mx-auto flex items-center justify-between text-xs text-slate-400 mt-6">
          <span>© ২০২৬ ShopManager BD</span>
          <div className="flex gap-3">
            <Link to="/privacy">গোপনীয়তা নীতি</Link>
            <Link to="/terms">শর্তাবলী</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const StoreOnboardingModal: React.FC = () => {
  const { user, completeStoreOnboarding, logout } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user?.displayName || '');
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !storeName.trim() || !isValidBDPhone(phone)) {
      showToast('আপনার নাম, দোকানের নাম এবং সঠিক মোবাইল নম্বর (01XXXXXXXXX) দিন।', 'error');
      return;
    }
    setSaving(true);
    try {
      await completeStoreOnboarding({ name, storeName, phone });
      showToast('আপনার দোকান তৈরি হয়েছে!', 'success', 'এখন ড্যাশবোর্ড ব্যবহার করতে পারবেন।');
    } catch (err) {
      showToast('দোকান তৈরি করা যায়নি।', 'error', err instanceof Error ? err.message : '');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-[#E5E7EB] rounded-2xl p-7 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <BrandLogo variant="dark" />
          <button type="button" onClick={logout} className="text-xs text-slate-500 hover:text-red-600">
            লগআউট
          </button>
        </div>
        <h2 className="text-xl font-bold text-[#172033]">আপনার দোকান সেটআপ করুন</h2>
        <p className="text-sm text-slate-500 mt-1">
          কাজ শুরু করার আগে আপনার দোকানের নাম ও মোবাইল নম্বর দিন।
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">আপনার নাম</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-lg text-sm"
              placeholder="যেমন: শিহাব উদ্দিন"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">দোকানের নাম</label>
            <input
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-lg text-sm"
              placeholder="যেমন: শিহাব ফ্যাশন হাউস"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">দোকানের মোবাইল নম্বর</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-lg text-sm"
              placeholder="01XXXXXXXXX"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 bg-[#07865F] hover:bg-[#066d4d] text-white font-semibold text-sm rounded-lg transition-colors disabled:opacity-60"
          >
            {saving ? 'তৈরি হচ্ছে...' : 'দোকান চালু করুন →'}
          </button>
        </form>
      </div>
    </div>
  );
};
