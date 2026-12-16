import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Globe,
  ExternalLink,
  Copy,
  RefreshCw,
  Megaphone,
  Plus,
  Trash2,
  Download,
  ShoppingBag,
  FileText,
  Layers,
  CreditCard,
  ShieldCheck,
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
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useStoreData } from '../../contexts/StoreDataContext';
import { useToast } from '../../contexts/ToastContext';
import { createSafeId, exportToCSV, formatBDT, formatDateBD } from '../../lib/formatters';
import { OrderItem } from '../../types';

interface PublicStoreOrder {
  id: string;
  storeId: string;
  customerName: string;
  customerPhone: string;
  address: string;
  district?: string;
  totalAmount: number;
  deliveryCharge?: number;
  items: OrderItem[];
  notes?: string;
  createdAt?: { toDate: () => Date };
}

interface LandingPageItem {
  id: string;
  storeId: string;
  title: string;
  slug: string;
  productName: string;
  offerPrice: number;
  active: boolean;
}

type ShopTab = 'settings' | 'pages' | 'landing' | 'checkout' | 'payments';

export const OnlineShopPage: React.FC = () => {
  const { activeStore, user, refreshStores } = useAuth();
  const { products, createOrder } = useStoreData();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [shopTab, setShopTab] = useState<ShopTab>('settings');
  const [tagline, setTagline] = useState(activeStore?.storefrontTagline || '');
  const [themeColor, setThemeColor] = useState(activeStore?.storefrontTheme || '#07865F');
  const [enabled, setEnabled] = useState(activeStore?.storefrontEnabled ?? true);
  const [syncing, setSyncing] = useState(false);
  const [storefrontOrders, setStorefrontOrders] = useState<PublicStoreOrder[]>([]);

  // Landing pages & extra shop settings
  const [landingPages, setLandingPages] = useState<LandingPageItem[]>([]);
  const [lpTitle, setLpTitle] = useState('');
  const [lpProduct, setLpProduct] = useState('');
  const [lpPrice, setLpPrice] = useState('950');

  const [inDhaka, setInDhaka] = useState(String(activeStore?.deliveryInsideDhaka ?? 60));
  const [suburb, setSuburb] = useState(String(activeStore?.deliverySuburbs ?? 100));
  const [outDhaka, setOutDhaka] = useState(String(activeStore?.deliveryOutsideDhaka ?? 120));

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t && ['settings', 'pages', 'landing', 'checkout', 'payments'].includes(t)) {
      setShopTab(t as ShopTab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (activeStore) {
      setTagline(activeStore.storefrontTagline || '');
      setThemeColor(activeStore.storefrontTheme || '#07865F');
      setEnabled(activeStore.storefrontEnabled ?? true);
      setInDhaka(String(activeStore.deliveryInsideDhaka ?? 60));
      setSuburb(String(activeStore.deliverySuburbs ?? 100));
      setOutDhaka(String(activeStore.deliveryOutsideDhaka ?? 120));
    }
  }, [activeStore]);

  useEffect(() => {
    if (!activeStore?.id) return;
    return onSnapshot(
      query(collection(db, 'stores', activeStore.id, 'landing_pages'), orderBy('createdAt', 'desc'), limit(25)),
      (snap) => setLandingPages(snap.docs.map((d) => d.data() as LandingPageItem)),
      () => {}
    );
  }, [activeStore?.id]);

  useEffect(() => {
    if (!activeStore?.slug) return;
    const q = query(
      collection(db, 'public_stores', activeStore.slug, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => setStorefrontOrders(snap.docs.map((d) => d.data() as PublicStoreOrder)),
      () => {}
    );
    return unsub;
  }, [activeStore?.slug]);

  if (!activeStore || !user) return null;

  const shopUrl = `${window.location.origin}/shop/${activeStore.slug}`;

  const handleSyncStorefront = async () => {
    setSyncing(true);
    try {
      await updateDoc(doc(db, 'stores', activeStore.id), {
        storefrontEnabled: enabled,
        storefrontTheme: themeColor,
        storefrontTagline: tagline.trim(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'public_stores', activeStore.slug), {
        storeId: activeStore.id,
        slug: activeStore.slug,
        name: activeStore.name,
        ownerUid: user.uid,
        tagline: tagline.trim(),
        themeColor,
        deliveryInsideDhaka: activeStore.deliveryInsideDhaka,
        deliverySuburbs: activeStore.deliverySuburbs,
        deliveryOutsideDhaka: activeStore.deliveryOutsideDhaka,
        storefrontEnabled: enabled,
        updatedAt: serverTimestamp(),
      });

      // Publish safe product projection (STRICTLY excludes purchasePrice!)
      for (const p of products) {
        await setDoc(doc(db, 'public_stores', activeStore.slug, 'products', p.id), {
          id: p.id,
          storeId: activeStore.id,
          name: p.name,
          sku: p.sku,
          category: p.category,
          description: p.description || '',
          imageUrl: p.imageUrl || '',
          sellingPrice: p.sellingPrice,
          stockQty: p.stockQty,
          size: p.size || '',
          color: p.color || '',
          updatedAt: serverTimestamp(),
        });
      }

      await refreshStores();
      showToast('অনলাইন শপ ও প্রোডাক্ট ক্যাটালগ পাবলিশ হয়েছে!', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `public_stores/${activeStore.slug}`);
    } finally {
      setSyncing(false);
    }
  };

  const handleImportPublicOrder = async (po: PublicStoreOrder) => {
    await createOrder({
      customerName: po.customerName,
      customerPhone: po.customerPhone,
      address: po.address,
      district: po.district || 'ঢাকা',
      source: 'website',
      items: po.items,
      discount: 0,
      deliveryCharge: po.deliveryCharge ?? activeStore.deliveryInsideDhaka ?? 60,
      advancePaid: 0,
      paymentMethod: 'cod',
      notes: po.notes || 'অনলাইন শপ থেকে আগত অর্ডার',
      status: 'Pending',
    });
    await deleteDoc(doc(db, 'public_stores', activeStore.slug, 'orders', po.id));
    showToast('স্টোরফ্রন্ট অর্ডার মূল অর্ডার লিস্টে যুক্ত হয়েছে!', 'success');
  };

  const handleExportFbCatalog = () => {
    exportToCSV(
      `${activeStore.slug}_facebook_catalog`,
      ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'brand'],
      products.map((p) => [
        p.sku,
        p.name,
        p.description || p.name,
        p.stockQty > 0 ? 'in stock' : 'out of stock',
        'new',
        `${p.sellingPrice} BDT`,
        shopUrl,
        p.imageUrl || '',
        activeStore.name,
      ])
    );
    showToast('Facebook Catalog CSV ডাউনলোড হয়েছে', 'success');
  };

  const handleCreateLandingPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lpTitle.trim()) return;
    const id = createSafeId('lp');
    const slug = lpTitle
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || id;
    await setDoc(doc(db, 'stores', activeStore.id, 'landing_pages', id), {
      id,
      storeId: activeStore.id,
      title: lpTitle.trim(),
      slug,
      productName: lpProduct.trim() || products[0]?.name || 'বিশেষ প্রোডাক্ট',
      offerPrice: Number(lpPrice) || 950,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setLpTitle('');
    setLpProduct('');
    showToast('নতুন ল্যান্ডিং পেজ তৈরি হয়েছে!', 'success');
  };

  const handleSaveCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateDoc(doc(db, 'stores', activeStore.id), {
      deliveryInsideDhaka: Number(inDhaka) || 60,
      deliverySuburbs: Number(suburb) || 100,
      deliveryOutsideDhaka: Number(outDhaka) || 120,
      updatedAt: serverTimestamp(),
    });
    await refreshStores();
    showToast('চেকআউট ও ডেলিভারি চার্জ সেভ হয়েছে!', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172033]">অনলাইন দোকান ও প্রোডাক্ট ক্যাটালগ</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            এক ক্লিকে আপনার নিজস্ব অনলাইন শপ, ল্যান্ডিং পেজ, চেকআউট ও পেমেন্ট মাধ্যম নিয়ন্ত্রণ করুন
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportFbCatalog}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> Facebook Catalog CSV
          </button>
          <Link
            to={`/shop/${activeStore.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#07865F] text-white rounded-lg text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" /> শপ ভিজিট করুন
          </Link>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['settings', 'দোকানের সেটিংস'],
            ['pages', 'পেজসমূহ'],
            ['landing', `ল্যান্ডিং পেজ (${landingPages.length})`],
            ['checkout', 'চেকআউট সেটিংস'],
            ['payments', 'পেমেন্টের মাধ্যম'],
          ] as [ShopTab, string][]
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setShopTab(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              shopTab === k ? 'bg-[#07865F] text-white' : 'bg-white border border-[#E5E7EB] text-slate-600'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {shopTab === 'settings' && (
        <>
      {/* Shareable Store Link */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
          <div>
            <p className="text-xs font-bold text-[#172033] flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-[#07865F]" /> আপনার অনলাইন শপের লিংক
            </p>
            <p className="text-xs font-mono-num text-[#07865F] mt-1">{shopUrl}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(shopUrl);
              showToast('শপ লিংক কপি হয়েছে!', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E5E7EB] rounded-lg text-xs font-semibold hover:bg-slate-50"
          >
            <Copy className="w-3.5 h-3.5" /> লিংক কপি করুন
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">দোকানের ট্যাগলাইন</label>
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="বিশ্বস্ত অনলাইন শপ"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">থিম কালার</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="w-10 h-9 border border-[#E5E7EB] rounded cursor-pointer"
              />
              <input
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="flex-1 px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
          </div>
          <div className="flex items-end justify-between gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer py-2">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="accent-[#07865F]"
              />
              <span className="font-semibold">অনলাইন শপ চালু রাখুন</span>
            </label>
            <button
              type="button"
              onClick={handleSyncStorefront}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#07865F] text-white font-semibold rounded-lg"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'পাবলিশ হচ্ছে...' : 'পাবলিশ ও সিঙ্ক করুন'}
            </button>
          </div>
        </div>
      </div>

      {/* Incoming Orders from Storefront */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#07865F]" /> ওয়েবসাইট থেকে আগত নতুন অর্ডার ({storefrontOrders.length})
          </h3>
        </div>
        {storefrontOrders.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">
            ওয়েবসাইট স্টোরফ্রন্ট থেকে এখনো কোনো পেন্ডিং অর্ডার আসেনি
          </p>
        ) : (
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {storefrontOrders.map((po) => (
              <div key={po.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#172033]">
                    {po.customerName} · <span className="font-mono-num">{po.customerPhone}</span>
                  </p>
                  <p className="text-slate-500">
                    {po.address} ({po.district || 'ঢাকা'}) · {formatDateBD(po.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num font-bold text-[#07865F]">{formatBDT(po.totalAmount)}</span>
                  <button
                    type="button"
                    onClick={() => handleImportPublicOrder(po)}
                    className="px-3 py-1.5 bg-[#07865F] text-white font-semibold rounded-lg"
                  >
                    মূল অর্ডারে যোগ করুন
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
        </>
      )}

      {shopTab === 'pages' && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#07865F]" /> অনলাইন দোকানের পেজসমূহ
          </h3>
          <div className="divide-y divide-[#E5E7EB]">
            {[
              { name: 'হোমপেজ ও প্রোডাক্ট ক্যাটালগ', path: `/shop/${activeStore.slug}` },
              { name: 'রিটার্ন ও রিফান্ড নীতিমালা', path: `/privacy` },
              { name: 'ব্যবহারের শর্তাবলি', path: `/terms` },
            ].map((pg) => (
              <div key={pg.name} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-semibold">{pg.name}</p>
                  <p className="text-slate-400 font-mono-num">{pg.path}</p>
                </div>
                <Link to={pg.path} target="_blank" className="px-3 py-1.5 border border-[#E5E7EB] rounded-lg font-semibold">
                  প্রিভিউ
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {shopTab === 'landing' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form onSubmit={handleCreateLandingPage} className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 text-xs h-fit">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#07865F]" /> নতুন প্রোডাক্ট ল্যান্ডিং পেজ
            </h3>
            <input
              required
              value={lpTitle}
              onChange={(e) => setLpTitle(e.target.value)}
              placeholder="পেজের শিরোনাম (যেমন: ঈদ কটন পাঞ্জাবি অফার) *"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
            />
            <input
              value={lpProduct}
              onChange={(e) => setLpProduct(e.target.value)}
              placeholder="প্রোডাক্টের নাম"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
            />
            <input
              type="number"
              value={lpPrice}
              onChange={(e) => setLpPrice(e.target.value)}
              placeholder="অফার মূল্য (৳)"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
            />
            <button type="submit" className="px-4 py-2 bg-[#07865F] text-white font-semibold rounded-lg">
              ল্যান্ডিং পেজ তৈরি করুন
            </button>
          </form>
          <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-xl divide-y divide-[#E5E7EB] text-xs">
            {landingPages.length === 0 ? (
              <p className="py-10 text-center text-slate-400">এখনো কোনো সিঙ্গেল-প্রোডাক্ট ল্যান্ডিং পেজ তৈরি করা হয়নি</p>
            ) : (
              landingPages.map((lp) => (
                <div key={lp.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-[#172033]">{lp.title}</p>
                    <p className="text-slate-500">
                      {lp.productName} · <strong className="font-mono-num text-[#07865F]">{formatBDT(lp.offerPrice)}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link to={`/shop/${activeStore.slug}`} target="_blank" className="px-2.5 py-1 border border-[#E5E7EB] rounded font-semibold">
                      ভিজিট
                    </Link>
                    <button
                      type="button"
                      onClick={() => deleteDoc(doc(db, 'stores', activeStore.id, 'landing_pages', lp.id))}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {shopTab === 'checkout' && (
        <form onSubmit={handleSaveCheckout} className="bg-white border border-[#E5E7EB] rounded-xl p-5 max-w-xl space-y-4 text-xs">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#07865F]" /> চেকআউট ও ডেলিভারি চার্জ সেটিংস
          </h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">ঢাকার ভেতরে (৳)</label>
              <input type="number" value={inDhaka} onChange={(e) => setInDhaka(e.target.value)} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">পার্শ্ববর্তী এলাকা (৳)</label>
              <input type="number" value={suburb} onChange={(e) => setSuburb(e.target.value)} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">ঢাকার বাইরে (৳)</label>
              <input type="number" value={outDhaka} onChange={(e) => setOutDhaka(e.target.value)} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num" />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 bg-[#07865F] text-white font-semibold rounded-lg">
            সেভ করুন
          </button>
        </form>
      )}

      {shopTab === 'payments' && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 max-w-2xl space-y-3 text-xs">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#07865F]" /> দোকানের পেমেন্টের মাধ্যম
          </h3>
          <div className="divide-y divide-[#E5E7EB]">
            {[
              { name: 'ক্যাশ অন ডেলিভারি (COD)', desc: 'সারা বাংলাদেশে পার্সেল হাতে পেয়ে টাকা পরিশোধ', active: true },
              { name: 'bKash পেমেন্ট', desc: 'অনলাইন চেকআউট ও অগ্রিম পেমেন্টের জন্য (Demo / Live API)', active: true },
              { name: 'Nagad ও SSLCommerz', desc: 'কার্ড ও মোবাইল ব্যাংকিং গেটওয়ে', active: true },
            ].map((pm) => (
              <div key={pm.name} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-bold text-[#172033]">{pm.name}</p>
                  <p className="text-slate-500">{pm.desc}</p>
                </div>
                <span className="px-2.5 py-1 bg-emerald-50 text-[#07865F] rounded font-semibold">সক্রিয়</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const MarketingPage: React.FC = () => {
  const { activeStore, refreshStores } = useAuth();
  const { campaigns } = useStoreData();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrder, setMinOrder] = useState('500');

  const [fbPixel, setFbPixel] = useState(activeStore?.fbPixelId || '');
  const [gaId, setGaId] = useState(activeStore?.gaMeasurementId || '');

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !title.trim() || !code.trim()) {
      showToast('অফারের নাম ও কুপন কোড দিন।', 'error');
      return;
    }
    const id = createSafeId('cmp');
    await setDoc(doc(db, 'stores', activeStore.id, 'campaigns', id), {
      id,
      storeId: activeStore.id,
      kind: 'coupon',
      title: title.trim(),
      code: code.trim().toUpperCase(),
      discountType,
      discountValue: Number(discountValue) || 0,
      minOrderAmount: Number(minOrder) || 0,
      usageCount: 0,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setTitle('');
    setCode('');
    showToast('কুপন কোড তৈরি হয়েছে!', 'success');
  };

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore) return;
    await updateDoc(doc(db, 'stores', activeStore.id), {
      fbPixelId: fbPixel.trim(),
      gaMeasurementId: gaId.trim(),
      updatedAt: serverTimestamp(),
    });
    await refreshStores();
    showToast('ট্র্যাকিং আইডি সেভ হয়েছে।', 'success');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172033]">মার্কেটিং, কুপন ও ট্র্যাকিং পিক্সেল</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          ডিসকাউন্ট কুপন তৈরি করুন এবং Facebook Pixel ও Google Analytics 4 যুক্ত করুন
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Create Coupon */}
        <form onSubmit={handleAddCoupon} className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#07865F]" /> নতুন কুপন কোড তৈরি করুন
          </h3>
          <div>
            <label className="block font-semibold mb-1">ক্যাম্পেইনের নাম *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: ঈদ স্পেশাল ছাড়"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">কুপন কোড *</label>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="EID10"
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">ছাড়ের ধরন</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg bg-white"
              >
                <option value="percent">শতাংশ (%)</option>
                <option value="fixed">নির্দিষ্ট টাকা (৳)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">ছাড়ের পরিমাণ</label>
              <input
                type="number"
                min="1"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">সর্বনিম্ন অর্ডার (৳)</label>
              <input
                type="number"
                min="0"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#07865F] text-white font-semibold rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" /> কুপন চালু করুন
          </button>
        </form>

        {/* Pixel & GA4 */}
        <form onSubmit={handleSaveTracking} className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 text-xs h-fit">
          <h3 className="text-sm font-bold">Facebook Pixel ও Google Analytics</h3>
          <div>
            <label className="block font-semibold mb-1">Facebook Pixel ID</label>
            <input
              value={fbPixel}
              onChange={(e) => setFbPixel(e.target.value)}
              placeholder="যেমন: 123456789012345"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Google Analytics (GA4 Measurement ID)</label>
            <input
              value={gaId}
              onChange={(e) => setGaId(e.target.value)}
              placeholder="G-XXXXXXXXXX"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
            />
          </div>
          <button type="submit" className="px-4 py-2 bg-[#172033] text-white font-semibold rounded-lg">
            ট্র্যাকিং সেভ করুন
          </button>
        </form>
      </div>

      {/* Coupons List */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB]">
          <h3 className="text-sm font-bold">সক্রিয় কুপন ও ক্যাম্পেইন ({campaigns.length})</h3>
        </div>
        <div className="divide-y divide-[#E5E7EB] text-xs">
          {campaigns.length === 0 ? (
            <p className="py-10 text-center text-slate-400">এখনো কোনো কুপন তৈরি করা হয়নি</p>
          ) : (
            campaigns.map((c) => (
              <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#172033]">
                    {c.title}{' '}
                    <span className="ml-2 px-2 py-0.5 bg-emerald-50 text-[#07865F] font-mono-num rounded">
                      {c.code}
                    </span>
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    ছাড়: {c.discountValue}
                    {c.discountType === 'percent' ? '%' : '৳'} · সর্বনিম্ন অর্ডার {formatBDT(c.minOrderAmount || 0)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      activeStore &&
                      updateDoc(doc(db, 'stores', activeStore.id, 'campaigns', c.id), {
                        active: !c.active,
                        updatedAt: serverTimestamp(),
                      })
                    }
                    className={`px-2.5 py-1 rounded font-semibold ${
                      c.active ? 'bg-emerald-50 text-[#07865F]' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {c.active ? 'চালু' : 'বন্ধ'}
                  </button>
                  <button
                    type="button"
                    onClick={() => activeStore && deleteDoc(doc(db, 'stores', activeStore.id, 'campaigns', c.id))}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
