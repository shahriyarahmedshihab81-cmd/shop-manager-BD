import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Package,
  Plus,
  Search,
  Edit3,
  Trash2,
  ArrowUpDown,
  AlertTriangle,
  Tags,
  Truck,
  X,
  History,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  deleteDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useStoreData } from '../../contexts/StoreDataContext';
import { useToast } from '../../contexts/ToastContext';
import { Product, InventoryTransaction } from '../../types';
import { createSafeId, formatBDT, formatDateBD } from '../../lib/formatters';

interface CategoryItem {
  id: string;
  storeId: string;
  name: string;
  description?: string;
}

interface SupplierItem {
  id: string;
  storeId: string;
  name: string;
  phone: string;
  company?: string;
  address?: string;
}

interface BrandItem {
  id: string;
  storeId: string;
  name: string;
}

interface UnitItem {
  id: string;
  storeId: string;
  name: string;
  shortCode: string;
}

type ProductTab =
  | 'all'
  | 'in_stock'
  | 'low_stock'
  | 'out_of_stock'
  | 'categories'
  | 'brands'
  | 'units'
  | 'suppliers'
  | 'logs';

export const ProductsInventoryPage: React.FC = () => {
  const { activeStore, currentMember } = useAuth();
  const { products, inventoryLogs, addProduct, updateProduct, deleteProduct, adjustProductStock } = useStoreData();
  const { showToast, confirmAction } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canViewFinancials = currentMember?.canViewFinancials ?? true;
  const canManageInventory = currentMember?.canManageInventory ?? true;

  const [tab, setTab] = useState<ProductTab>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);

  // Product Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pBarcode, setPBarcode] = useState('');
  const [pCategory, setPCategory] = useState('সাধারণ');
  const [pPurchase, setPPurchase] = useState('0');
  const [pSelling, setPSelling] = useState('0');
  const [pStock, setPStock] = useState('0');
  const [pLowAlert, setPLowAlert] = useState('5');
  const [pSize, setPSize] = useState('');
  const [pColor, setPColor] = useState('');
  const [pImage, setPImage] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [saving, setSaving] = useState(false);

  // Stock Adjustment Modal
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);
  const [stockType, setStockType] = useState<InventoryTransaction['type']>('stock_in');
  const [stockQtyDelta, setStockQtyDelta] = useState('10');
  const [stockNote, setStockNote] = useState('');

  // Category, Brand, Unit & Supplier forms
  const [newCatName, setNewCatName] = useState('');
  const [newBrandName, setNewBrandName] = useState('');
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitShort, setNewUnitShort] = useState('pcs');
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supCompany, setSupCompany] = useState('');
  const [supAddress, setSupAddress] = useState('');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (
      t &&
      ['all', 'in_stock', 'low_stock', 'out_of_stock', 'categories', 'brands', 'units', 'suppliers', 'logs'].includes(t)
    ) {
      setTab(t as ProductTab);
    }
    if (searchParams.get('action') === 'add') {
      openAddModal();
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (!activeStore?.id) return;
    const u1 = onSnapshot(
      query(collection(db, 'stores', activeStore.id, 'categories'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => setCategories(snap.docs.map((d) => d.data() as CategoryItem)),
      (err) => handleFirestoreError(err, OperationType.LIST, `stores/${activeStore.id}/categories`)
    );
    const u2 = onSnapshot(
      query(collection(db, 'stores', activeStore.id, 'suppliers'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => setSuppliers(snap.docs.map((d) => d.data() as SupplierItem)),
      (err) => handleFirestoreError(err, OperationType.LIST, `stores/${activeStore.id}/suppliers`)
    );
    const u3 = onSnapshot(
      query(collection(db, 'stores', activeStore.id, 'brands'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => setBrands(snap.docs.map((d) => d.data() as BrandItem)),
      () => {}
    );
    const u4 = onSnapshot(
      query(collection(db, 'stores', activeStore.id, 'units'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => setUnits(snap.docs.map((d) => d.data() as UnitItem)),
      () => {}
    );
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [activeStore?.id]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(['সাধারণ', 'পাঞ্জাবি', 'শাড়ি', 'থ্রি-পিস', 'ব্যাগ ও জুতা', 'ইলেকট্রনিক্স']);
    categories.forEach((c) => set.add(c.name));
    products.forEach((p) => p.category && set.add(p.category));
    return Array.from(set);
  }, [categories, products]);

  const counts = useMemo(() => {
    const inStock = products.filter((p) => p.stockQty > (p.lowStockAlert || 5)).length;
    const lowStock = products.filter((p) => p.stockQty > 0 && p.stockQty <= (p.lowStockAlert || 5)).length;
    const outOfStock = products.filter((p) => p.stockQty <= 0).length;
    const totalValuation = products.reduce((s, p) => s + p.purchasePrice * p.stockQty, 0);
    return { inStock, lowStock, outOfStock, totalValuation };
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (tab === 'in_stock' && p.stockQty <= (p.lowStockAlert || 5)) return false;
      if (tab === 'low_stock' && (p.stockQty <= 0 || p.stockQty > (p.lowStockAlert || 5))) return false;
      if (tab === 'out_of_stock' && p.stockQty > 0) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [products, tab, categoryFilter, search]);

  function openAddModal() {
    setEditing(null);
    setPName('');
    setPSku(`SKU-${Math.floor(1000 + Math.random() * 9000)}`);
    setPBarcode('');
    setPCategory(categoryOptions[0] || 'সাধারণ');
    setPPurchase('500');
    setPSelling('950');
    setPStock('20');
    setPLowAlert('5');
    setPSize('');
    setPColor('');
    setPImage('');
    setPDesc('');
    setModalOpen(true);
  }

  function openEditModal(prod: Product) {
    setEditing(prod);
    setPName(prod.name);
    setPSku(prod.sku);
    setPBarcode(prod.barcode || '');
    setPCategory(prod.category);
    setPPurchase(String(prod.purchasePrice));
    setPSelling(String(prod.sellingPrice));
    setPStock(String(prod.stockQty));
    setPLowAlert(String(prod.lowStockAlert ?? 5));
    setPSize(prod.size || '');
    setPColor(prod.color || '');
    setPImage(prod.imageUrl || '');
    setPDesc(prod.description || '');
    setModalOpen(true);
  }

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pSku.trim()) {
      showToast('প্রোডাক্টের নাম ও SKU দিন।', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: pName.trim(),
        sku: pSku.trim(),
        barcode: pBarcode.trim(),
        category: pCategory.trim() || 'সাধারণ',
        purchasePrice: canViewFinancials ? Math.max(0, Number(pPurchase) || 0) : editing?.purchasePrice || 0,
        sellingPrice: Math.max(0, Number(pSelling) || 0),
        stockQty: Math.max(0, Math.round(Number(pStock) || 0)),
        lowStockAlert: Math.max(0, Math.round(Number(pLowAlert) || 5)),
        size: pSize.trim(),
        color: pColor.trim(),
        imageUrl: pImage.trim(),
        description: pDesc.trim(),
      };
      if (editing) {
        await updateProduct(editing.id, payload);
        showToast('প্রোডাক্ট আপডেট হয়েছে।', 'success');
      } else {
        await addProduct(payload);
        showToast('নতুন প্রোডাক্ট যুক্ত হয়েছে।', 'success');
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    const ok = await confirmAction({
      title: 'প্রোডাক্ট ডিলিট করবেন?',
      message: `"${prod.name}" তালিকা থেকে মুছে ফেলা হবে।`,
      confirmLabel: 'ডিলিট করুন',
      danger: true,
    });
    if (!ok) return;
    await deleteProduct(prod.id);
    showToast('প্রোডাক্ট মুছে ফেলা হয়েছে।', 'info');
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    const qty = Math.round(Number(stockQtyDelta) || 0);
    if (qty <= 0) {
      showToast('সঠিক পরিমাণ দিন।', 'error');
      return;
    }
    const delta = stockType === 'stock_out' ? -qty : qty;
    await adjustProductStock(
      stockModalProduct,
      delta,
      stockType,
      stockNote.trim() || (stockType === 'stock_in' ? 'নতুন স্টক ক্রয়' : stockType === 'stock_out' ? 'স্টক আউট' : 'স্টক সমন্বয়')
    );
    setStockModalProduct(null);
    setStockNote('');
    showToast('স্টক আপডেট হয়েছে।', 'success');
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !newCatName.trim()) return;
    const id = createSafeId('cat');
    await setDoc(doc(db, 'stores', activeStore.id, 'categories', id), {
      id,
      storeId: activeStore.id,
      name: newCatName.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setNewCatName('');
    showToast('ক্যাটাগরি যোগ হয়েছে।', 'success');
  };

  const handleAddBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !newBrandName.trim()) return;
    const id = createSafeId('brd');
    await setDoc(doc(db, 'stores', activeStore.id, 'brands', id), {
      id,
      storeId: activeStore.id,
      name: newBrandName.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setNewBrandName('');
    showToast('ব্র্যান্ড যোগ হয়েছে।', 'success');
  };

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !newUnitName.trim()) return;
    const id = createSafeId('unt');
    await setDoc(doc(db, 'stores', activeStore.id, 'units', id), {
      id,
      storeId: activeStore.id,
      name: newUnitName.trim(),
      shortCode: newUnitShort.trim() || 'pcs',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setNewUnitName('');
    showToast('ইউনিট যোগ হয়েছে।', 'success');
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !supName.trim() || !supPhone.trim()) {
      showToast('সাপ্লায়ারের নাম ও মোবাইল নম্বর দিন।', 'error');
      return;
    }
    const id = createSafeId('sup');
    await setDoc(doc(db, 'stores', activeStore.id, 'suppliers', id), {
      id,
      storeId: activeStore.id,
      name: supName.trim(),
      phone: supPhone.trim(),
      company: supCompany.trim(),
      address: supAddress.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setSupName('');
    setSupPhone('');
    setSupCompany('');
    setSupAddress('');
    showToast('সাপ্লায়ার যুক্ত হয়েছে।', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172033]">প্রোডাক্ট ও ইনভেন্টরি ম্যানেজমেন্ট</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            স্টক লেভেল, ক্রয়মূল্য-বিক্রয়মূল্য, ভ্যারিয়েন্ট এবং সাপ্লায়ার হিসাব রাখুন
          </p>
        </div>
        {canManageInventory && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#07865F] hover:bg-[#066d4d] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" /> নতুন প্রোডাক্ট যোগ করুন
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">মোট প্রোডাক্ট</p>
          <p className="text-2xl font-bold font-mono-num text-[#172033] mt-1">{products.length}</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">পর্যাপ্ত স্টক</p>
          <p className="text-2xl font-bold font-mono-num text-[#07865F] mt-1">{counts.inStock}</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">স্টক কম / শেষ</p>
          <p className="text-2xl font-bold font-mono-num text-amber-600 mt-1">
            {counts.lowStock + counts.outOfStock}
          </p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
          <p className="text-xs text-slate-500">মোট স্টক মূল্য (ক্রয়)</p>
          <p className="text-2xl font-bold font-mono-num text-[#172033] mt-1">
            {canViewFinancials ? formatBDT(counts.totalValuation) : 'গোপন'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E7EB] pb-2">
        {(
          [
            ['all', `সব প্রোডাক্ট (${products.length})`],
            ['in_stock', `স্টক আছে (${counts.inStock})`],
            ['low_stock', `কিনতে হবে (${counts.lowStock})`],
            ['out_of_stock', `স্টক শেষ (${counts.outOfStock})`],
            ['categories', `ক্যাটাগরি (${categories.length})`],
            ['brands', `ব্র্যান্ড (${brands.length})`],
            ['units', `ইউনিট (${units.length})`],
            ['suppliers', `সাপ্লায়ার (${suppliers.length})`],
            ['logs', `স্টক হিস্ট্রি (${inventoryLogs.length})`],
          ] as [ProductTab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === k
                ? 'bg-[#07865F] text-white'
                : 'bg-white border border-[#E5E7EB] text-slate-600 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Product Table Tabs */}
      {['all', 'in_stock', 'low_stock', 'out_of_stock'].includes(tab) && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center justify-between bg-white border border-[#E5E7EB] rounded-xl p-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="প্রোডাক্টের নাম, SKU বা বারকোড দিয়ে খুঁজুন..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#07865F]"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white"
            >
              <option value="All">সব ক্যাটাগরি</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-[#E5E7EB] text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">প্রোডাক্ট</th>
                    <th className="py-3 px-3 font-semibold">SKU / ভ্যারিয়েন্ট</th>
                    <th className="py-3 px-3 font-semibold">ক্যাটাগরি</th>
                    {canViewFinancials && <th className="py-3 px-3 font-semibold">ক্রয়মূল্য</th>}
                    <th className="py-3 px-3 font-semibold">বিক্রয়মূল্য</th>
                    <th className="py-3 px-3 font-semibold">স্টক</th>
                    <th className="py-3 px-4 font-semibold text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        <Package className="w-8 h-8 mx-auto mb-2 opacity-40" />
                        এই ক্যাটাগরিতে কোনো প্রোডাক্ট পাওয়া যায়নি
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((p) => {
                      const isOut = p.stockQty <= 0;
                      const isLow = !isOut && p.stockQty <= (p.lowStockAlert || 5);
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              {p.imageUrl ? (
                                <img
                                  src={p.imageUrl}
                                  alt={p.name}
                                  className="w-10 h-10 rounded-lg object-cover border border-[#E5E7EB] shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-[#07865F] flex items-center justify-center font-bold shrink-0">
                                  {p.name.charAt(0)}
                                </div>
                              )}
                              <div>
                                <p className="font-semibold text-[#172033]">{p.name}</p>
                                {p.isDemo && <span className="text-[10px] text-slate-400">ডেমো প্রোডাক্ট</span>}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-mono-num font-medium text-slate-700">{p.sku}</p>
                            {(p.size || p.color) && (
                              <p className="text-[11px] text-slate-400">
                                {[p.size, p.color].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-600">{p.category}</td>
                          {canViewFinancials && (
                            <td className="py-3 px-3 font-mono-num text-slate-600">
                              {formatBDT(p.purchasePrice)}
                            </td>
                          )}
                          <td className="py-3 px-3 font-mono-num font-bold text-[#07865F]">
                            {formatBDT(p.sellingPrice)}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono-num font-semibold ${
                                isOut
                                  ? 'bg-red-50 text-red-700'
                                  : isLow
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-emerald-50 text-[#07865F]'
                              }`}
                            >
                              {(isOut || isLow) && <AlertTriangle className="w-3 h-3" />}
                              {p.stockQty} পিস
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {canManageInventory && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStockModalProduct(p);
                                      setStockType('stock_in');
                                      setStockQtyDelta('10');
                                    }}
                                    className="px-2 py-1 border border-[#E5E7EB] hover:border-[#07865F] rounded text-[11px] font-medium inline-flex items-center gap-1"
                                    title="স্টক বাড়ান / কমান"
                                  >
                                    <ArrowUpDown className="w-3 h-3" /> স্টক
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(p)}
                                    className="p-1.5 text-slate-500 hover:text-[#07865F] rounded hover:bg-slate-100"
                                    title="এডিট"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(p)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                                    title="ডিলিট"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Categories Tab */}
      {tab === 'categories' && (
        <div className="grid md:grid-cols-2 gap-5">
          <form onSubmit={handleAddCategory} className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Tags className="w-4 h-4 text-[#07865F]" /> নতুন ক্যাটাগরি যোগ করুন
            </h3>
            <input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="যেমন: শীতের কালেকশন, ঘড়ি, কসমেটিকস..."
              className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg"
            >
              সেভ করুন
            </button>
          </form>

          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
            <h3 className="text-sm font-bold mb-3">বিদ্যমান ক্যাটাগরি</h3>
            <div className="divide-y divide-[#E5E7EB] text-xs">
              {categories.length === 0 ? (
                <p className="text-slate-400 py-6 text-center">কাস্টম ক্যাটাগরি এখনো যোগ করা হয়নি</p>
              ) : (
                categories.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between">
                    <span className="font-medium">{c.name}</span>
                    <button
                      type="button"
                      onClick={() => activeStore && deleteDoc(doc(db, 'stores', activeStore.id, 'categories', c.id))}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Brands Tab */}
      {tab === 'brands' && (
        <div className="grid md:grid-cols-2 gap-5">
          <form onSubmit={handleAddBrand} className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Tags className="w-4 h-4 text-[#07865F]" /> নতুন ব্র্যান্ড যোগ করুন
            </h3>
            <input
              value={newBrandName}
              onChange={(e) => setNewBrandName(e.target.value)}
              placeholder="যেমন: Aarong, Apex, Walton..."
              className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg"
            />
            <button type="submit" className="px-4 py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg">
              সেভ করুন
            </button>
          </form>

          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
            <h3 className="text-sm font-bold mb-3">ব্র্যান্ড তালিকা</h3>
            <div className="divide-y divide-[#E5E7EB] text-xs">
              {brands.length === 0 ? (
                <p className="text-slate-400 py-6 text-center">কোনো ব্র্যান্ড এখনো যোগ করা হয়নি</p>
              ) : (
                brands.map((b) => (
                  <div key={b.id} className="py-2.5 flex items-center justify-between">
                    <span className="font-medium">{b.name}</span>
                    <button
                      type="button"
                      onClick={() => activeStore && deleteDoc(doc(db, 'stores', activeStore.id, 'brands', b.id))}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Units Tab */}
      {tab === 'units' && (
        <div className="grid md:grid-cols-2 gap-5">
          <form onSubmit={handleAddUnit} className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Package className="w-4 h-4 text-[#07865F]" /> নতুন ইউনিট যোগ করুন
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                placeholder="যেমন: পিস, কেজি, লিটার"
                className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg"
              />
              <input
                value={newUnitShort}
                onChange={(e) => setNewUnitShort(e.target.value)}
                placeholder="সংক্ষিপ্ত (pcs, kg)"
                className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg font-mono-num"
              />
            </div>
            <button type="submit" className="px-4 py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg">
              সেভ করুন
            </button>
          </form>

          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
            <h3 className="text-sm font-bold mb-3">পরিমাপের ইউনিট তালিকা</h3>
            <div className="divide-y divide-[#E5E7EB] text-xs">
              {units.length === 0 ? (
                <p className="text-slate-400 py-6 text-center">কোনো ইউনিট এখনো যোগ করা হয়নি (ডিফল্ট: পিস)</p>
              ) : (
                units.map((u) => (
                  <div key={u.id} className="py-2.5 flex items-center justify-between">
                    <span className="font-medium">
                      {u.name} <span className="text-slate-400 font-mono-num">({u.shortCode})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => activeStore && deleteDoc(doc(db, 'stores', activeStore.id, 'units', u.id))}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Suppliers Tab */}
      {tab === 'suppliers' && (
        <div className="grid md:grid-cols-2 gap-5">
          <form onSubmit={handleAddSupplier} className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#07865F]" /> সাপ্লায়ার / পাইকার যোগ করুন
            </h3>
            <input
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="সাপ্লায়ারের নাম *"
              className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg"
            />
            <input
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
              placeholder="মোবাইল নম্বর (01XXXXXXXXX) *"
              className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg"
            />
            <input
              value={supCompany}
              onChange={(e) => setSupCompany(e.target.value)}
              placeholder="প্রতিষ্ঠানের নাম (ঐচ্ছিক)"
              className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg"
            />
            <input
              value={supAddress}
              onChange={(e) => setSupAddress(e.target.value)}
              placeholder="ঠিকানা (যেমন: ইসলামপুর, ঢাকা)"
              className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#07865F] text-white text-xs font-semibold rounded-lg"
            >
              সাপ্লায়ার সেভ করুন
            </button>
          </form>

          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
            <h3 className="text-sm font-bold mb-3">সাপ্লায়ার তালিকা</h3>
            <div className="divide-y divide-[#E5E7EB] text-xs">
              {suppliers.length === 0 ? (
                <p className="text-slate-400 py-6 text-center">কোনো সাপ্লায়ার যুক্ত করা হয়নি</p>
              ) : (
                suppliers.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{s.name} {s.company ? `(${s.company})` : ''}</p>
                      <p className="text-slate-500 font-mono-num">{s.phone} {s.address ? `· ${s.address}` : ''}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => activeStore && deleteDoc(doc(db, 'stores', activeStore.id, 'suppliers', s.id))}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stock Logs Tab */}
      {tab === 'logs' && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-[#E5E7EB] text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">তারিখ</th>
                  <th className="py-3 px-4 font-semibold">প্রোডাক্ট</th>
                  <th className="py-3 px-4 font-semibold">ধরন</th>
                  <th className="py-3 px-4 font-semibold">পরিবর্তন</th>
                  <th className="py-3 px-4 font-semibold">নোট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {inventoryLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      <History className="w-7 h-7 mx-auto mb-1 opacity-40" />
                      কোনো স্টক মুভমেন্ট রেকর্ড নেই
                    </td>
                  </tr>
                ) : (
                  inventoryLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-4 font-mono-num text-slate-500">{formatDateBD(log.createdAt)}</td>
                      <td className="py-2.5 px-4 font-medium">{log.productName}</td>
                      <td className="py-2.5 px-4 text-slate-600">{log.type}</td>
                      <td
                        className={`py-2.5 px-4 font-mono-num font-bold ${
                          log.quantityChange >= 0 ? 'text-[#07865F]' : 'text-red-600'
                        }`}
                      >
                        {log.quantityChange >= 0 ? `+${log.quantityChange}` : log.quantityChange}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500">{log.note || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E7EB] max-w-xl w-full p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-base font-bold">
                {editing ? 'প্রোডাক্ট এডিট করুন' : 'নতুন প্রোডাক্ট যোগ করুন'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="mt-4 space-y-3 text-xs">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">প্রোডাক্টের নাম *</label>
                  <input
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="যেমন: প্রিমিয়াম কটন পাঞ্জাবি"
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SKU কোড *</label>
                  <input
                    required
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">ক্যাটাগরি</label>
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg bg-white"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">সাইজ (ঐচ্ছিক)</label>
                  <input
                    value={pSize}
                    onChange={(e) => setPSize(e.target.value)}
                    placeholder="M, L, XL"
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">রঙ (ঐচ্ছিক)</label>
                  <input
                    value={pColor}
                    onChange={(e) => setPColor(e.target.value)}
                    placeholder="সাদা, কালো"
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-4 gap-3">
                {canViewFinancials && (
                  <div>
                    <label className="block font-semibold mb-1">ক্রয়মূল্য (৳)</label>
                    <input
                      type="number"
                      min="0"
                      value={pPurchase}
                      onChange={(e) => setPPurchase(e.target.value)}
                      className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-semibold mb-1">বিক্রয়মূল্য (৳) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={pSelling}
                    onChange={(e) => setPSelling(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">বর্তমান স্টক *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">লো-স্টক এলার্ট</label>
                  <input
                    type="number"
                    min="0"
                    value={pLowAlert}
                    onChange={(e) => setPLowAlert(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">বারকোড (ঐচ্ছিক)</label>
                  <input
                    value={pBarcode}
                    onChange={(e) => setPBarcode(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">ছবির URL (ঐচ্ছিক)</label>
                  <input
                    value={pImage}
                    onChange={(e) => setPImage(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">বিবরণ</label>
                <textarea
                  rows={2}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-[#E5E7EB] rounded-lg font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-[#07865F] text-white rounded-lg font-semibold disabled:opacity-60"
                >
                  {saving ? 'সেভ হচ্ছে...' : editing ? 'আপডেট করুন' : 'সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {stockModalProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E7EB] max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold">স্টক আপডেট: {stockModalProduct.name}</h3>
              <button type="button" onClick={() => setStockModalProduct(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleAdjustStock} className="mt-4 space-y-3 text-xs">
              <p className="text-slate-500">
                বর্তমান স্টক: <span className="font-mono-num font-bold text-[#172033]">{stockModalProduct.stockQty} পিস</span>
              </p>
              <div>
                <label className="block font-semibold mb-1">অ্যাকশন ধরন</label>
                <select
                  value={stockType}
                  onChange={(e) => setStockType(e.target.value as InventoryTransaction['type'])}
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg bg-white"
                >
                  <option value="stock_in">নতুন স্টক যোগ (Stock In)</option>
                  <option value="stock_out">স্টক কমানো / ড্যামেজ (Stock Out)</option>
                  <option value="adjustment">সমন্বয় যোগ (Adjustment)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">পরিমাণ</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={stockQtyDelta}
                  onChange={(e) => setStockQtyDelta(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg font-mono-num"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">নোট</label>
                <input
                  value={stockNote}
                  onChange={(e) => setStockNote(e.target.value)}
                  placeholder="যেমন: নতুন লট রিসিভ হয়েছে"
                  className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStockModalProduct(null)}
                  className="px-4 py-2 border border-[#E5E7EB] rounded-lg font-semibold"
                >
                  বাতিল
                </button>
                <button type="submit" className="px-4 py-2 bg-[#07865F] text-white rounded-lg font-semibold">
                  আপডেট করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
