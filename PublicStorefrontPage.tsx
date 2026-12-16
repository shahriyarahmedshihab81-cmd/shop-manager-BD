import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ShoppingBag, Plus, Minus, Trash2, CheckCircle2, X, Store, Search } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { BD_DISTRICTS, createSafeId, formatBDT, isValidBDPhone, normalizeBDPhone } from '../../lib/formatters';
import { OrderItem } from '../../types';
import { useToast } from '../../contexts/ToastContext';

interface PublicStoreInfo {
  storeId: string;
  slug: string;
  name: string;
  tagline?: string;
  themeColor?: string;
  deliveryInsideDhaka?: number;
  deliverySuburbs?: number;
  deliveryOutsideDhaka?: number;
  storefrontEnabled?: boolean;
}

interface PublicProduct {
  id: string;
  storeId: string;
  name: string;
  sku?: string;
  category?: string;
  description?: string;
  imageUrl?: string;
  sellingPrice: number;
  stockQty: number;
}

export const PublicStorefrontPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [storeInfo, setStoreInfo] = useState<PublicStoreInfo | null>(null);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Checkout fields
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cDistrict, setCDistrict] = useState('ঢাকা');
  const [cAddress, setCAddress] = useState('');
  const [cNotes, setCNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderPlacedId, setOrderPlacedId] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, 'public_stores', slug));
        if (!snap.exists()) {
          if (mounted) setStoreInfo(null);
          return;
        }
        const info = snap.data() as PublicStoreInfo;
        if (mounted) setStoreInfo(info);
        const prodSnap = await getDocs(query(collection(db, 'public_stores', slug, 'products'), limit(80)));
        if (mounted) setProducts(prodSnap.docs.map((d) => d.data() as PublicProduct));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [slug]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q)
    );
  }, [products, search]);

  const deliveryCharge = useMemo(() => {
    if (!storeInfo) return 60;
    if (cDistrict === 'ঢাকা') return storeInfo.deliveryInsideDhaka ?? 60;
    if (['গাজীপুর', 'নারায়ণগঞ্জ', 'সাভার'].includes(cDistrict)) return storeInfo.deliverySuburbs ?? 100;
    return storeInfo.deliveryOutsideDhaka ?? 120;
  }, [cDistrict, storeInfo]);

  const subtotal = useMemo(() => cart.reduce((s, i) => s + i.total, 0), [cart]);
  const totalAmount = subtotal + (cart.length > 0 ? deliveryCharge : 0);

  const addToCart = (p: PublicProduct) => {
    if (p.stockQty <= 0) {
      showToast('দুঃখিত, এই প্রোডাক্টটির স্টক শেষ।', 'error');
      return;
    }
    setCart((prev) => {
      const ex = prev.find((i) => i.productId === p.id);
      if (ex) {
        return prev.map((i) =>
          i.productId === p.id ? { ...i, quantity: i.quantity + 1, total: (i.quantity + 1) * i.unitPrice } : i
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          sku: p.sku || '',
          quantity: 1,
          unitPrice: p.sellingPrice,
          total: p.sellingPrice,
        },
      ];
    });
    showToast('কার্টে যোগ হয়েছে', 'success');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug || !storeInfo || cart.length === 0) return;
    if (!cName.trim() || !isValidBDPhone(cPhone) || cAddress.trim().length < 3) {
      showToast('আপনার নাম, সঠিক মোবাইল নম্বর (01XXXXXXXXX) ও ঠিকানা দিন।', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const orderId = createSafeId('webord');
      await setDoc(doc(db, 'public_stores', slug, 'orders', orderId), {
        id: orderId,
        storeId: storeInfo.storeId,
        customerName: cName.trim(),
        customerPhone: normalizeBDPhone(cPhone),
        address: cAddress.trim(),
        district: cDistrict,
        totalAmount,
        deliveryCharge,
        items: cart,
        notes: cNotes.trim(),
        createdAt: serverTimestamp(),
      });
      setOrderPlacedId(orderId);
      setCart([]);
      setCartOpen(false);
    } catch {
      showToast('অর্ডার সাবমিট করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-slate-500">
        অনলাইন শপ লোড হচ্ছে...
      </div>
    );
  }

  if (!storeInfo || storeInfo.storefrontEnabled === false) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF9F6] p-6 text-center">
        <Store className="w-12 h-12 text-slate-300 mb-3" />
        <h1 className="text-xl font-bold text-[#172033]">এই অনলাইন শপটি পাওয়া যায়নি বা বন্ধ আছে</h1>
        <Link to="/" className="mt-4 px-4 py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg">
          ShopManager BD হোমে যান
        </Link>
      </div>
    );
  }

  const theme = storeInfo.themeColor || '#07865F';

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#172033]">
      <header style={{ backgroundColor: theme }} className="text-white sticky top-0 z-30 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold">{storeInfo.name}</h1>
            <p className="text-[11px] text-white/80">{storeInfo.tagline || 'বিশ্বস্ত অনলাইন শপ'}</p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white text-[#172033] rounded-lg text-xs font-bold shadow"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>কার্ট ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
            <span className="font-mono-num text-[#07865F]">{formatBDT(subtotal)}</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {orderPlacedId && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#07865F] shrink-0" />
            <div className="text-xs space-y-1">
              <h2 className="text-sm font-bold text-[#07865F]">আপনার অর্ডার সফলভাবে গৃহীত হয়েছে!</h2>
              <p className="text-slate-700">
                অর্ডার রেফারেন্স: <span className="font-mono-num font-bold">{orderPlacedId}</span>। শীঘ্রই আমাদের প্রতিনিধি কল করে কনফার্ম করবেন।
              </p>
            </div>
          </div>
        )}

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="প্রোডাক্ট খুঁজুন..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg"
          />
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-12 text-center text-xs text-slate-400">
            এই শপে এখনো কোনো প্রোডাক্ট পাবলিশ করা হয়নি
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredProducts.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.name} className="w-full h-44 object-cover" />
                  ) : (
                    <div className="w-full h-44 bg-slate-100 flex items-center justify-center text-2xl font-bold text-slate-300">
                      {p.name.charAt(0)}
                    </div>
                  )}
                  <div className="p-3.5">
                    <p className="text-[11px] text-slate-400">{p.category || 'পণ্য'}</p>
                    <h3 className="text-sm font-bold text-[#172033] mt-0.5 line-clamp-2">{p.name}</h3>
                    <p className="text-base font-bold font-mono-num mt-2" style={{ color: theme }}>
                      {formatBDT(p.sellingPrice)}
                    </p>
                  </div>
                </div>
                <div className="p-3.5 pt-0">
                  <button
                    type="button"
                    disabled={p.stockQty <= 0}
                    onClick={() => addToCart(p)}
                    style={{ backgroundColor: p.stockQty > 0 ? theme : '#94a3b8' }}
                    className="w-full py-2 text-white text-xs font-semibold rounded-lg disabled:opacity-60"
                  >
                    {p.stockQty > 0 ? 'অর্ডার করুন' : 'স্টক শেষ'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full p-5 overflow-y-auto shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-base font-bold">আপনার অর্ডার কার্ট</h3>
              <button type="button" onClick={() => setCartOpen(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {cart.length === 0 ? (
              <p className="text-xs text-slate-400 py-10 text-center">কার্টে কোনো প্রোডাক্ট নেই</p>
            ) : (
              <>
                <div className="divide-y divide-[#E5E7EB] text-xs">
                  {cart.map((item) => (
                    <div key={item.productId} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold truncate">{item.name}</p>
                        <p className="font-mono-num text-slate-500">{formatBDT(item.unitPrice)}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev
                                .map((i) =>
                                  i.productId === item.productId
                                    ? { ...i, quantity: i.quantity - 1, total: (i.quantity - 1) * i.unitPrice }
                                    : i
                                )
                                .filter((i) => i.quantity > 0)
                            )
                          }
                          className="p-1 border border-[#E5E7EB] rounded"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-mono-num font-bold w-5 text-center">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((i) =>
                                i.productId === item.productId
                                  ? { ...i, quantity: i.quantity + 1, total: (i.quantity + 1) * i.unitPrice }
                                  : i
                              )
                            )
                          }
                          className="p-1 border border-[#E5E7EB] rounded"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCart((prev) => prev.filter((i) => i.productId !== item.productId))}
                          className="p-1 text-red-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handlePlaceOrder} className="space-y-3 text-xs pt-2 border-t border-[#E5E7EB]">
                  <div>
                    <label className="block font-semibold mb-1">আপনার নাম *</label>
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
                    <label className="block font-semibold mb-1">জেলা *</label>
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
                    <label className="block font-semibold mb-1">সম্পূর্ণ ডেলিভারি ঠিকানা *</label>
                    <textarea
                      required
                      rows={2}
                      value={cAddress}
                      onChange={(e) => setCAddress(e.target.value)}
                      className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">নোট (ঐচ্ছিক)</label>
                    <input
                      value={cNotes}
                      onChange={(e) => setCNotes(e.target.value)}
                      className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                    />
                  </div>

                  <div className="bg-slate-50 rounded-lg p-3 space-y-1">
                    <div className="flex justify-between">
                      <span>প্রোডাক্ট মূল্য</span>
                      <span className="font-mono-num">{formatBDT(subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>ডেলিভারি চার্জ ({cDistrict})</span>
                      <span className="font-mono-num">{formatBDT(deliveryCharge)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-sm pt-1 border-t border-[#E5E7EB]">
                      <span>সর্বমোট (COD)</span>
                      <span className="font-mono-num text-[#07865F]">{formatBDT(totalAmount)}</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    style={{ backgroundColor: theme }}
                    className="w-full py-2.5 text-white font-bold rounded-lg disabled:opacity-50"
                  >
                    {submitting ? 'সাবমিট হচ্ছে...' : 'ক্যাশ অন ডেলিভারিতে অর্ডার কনফার্ম করুন'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
