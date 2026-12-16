import React, { useState, useMemo } from 'react';
import { Sparkles, X, Send, CheckCircle2, ArrowRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useStoreData } from '../contexts/StoreDataContext';
import { useToast } from '../contexts/ToastContext';
import { useNavigate } from 'react-router-dom';
import { formatBDT } from '../lib/formatters';

interface AloAiDrawerProps {
  open: boolean;
  onClose: () => void;
}

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
  suggestedAction?: {
    type: string;
    title: string;
    description: string;
    previewText?: string;
  };
}

export const AloAiDrawer: React.FC<AloAiDrawerProps> = ({ open, onClose }) => {
  const { activeStore } = useAuth();
  const { orders, products, customers, parcels, transactions, logAudit } = useStoreData();
  const { showToast, confirmAction } = useToast();
  const navigate = useNavigate();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);

  const metricsSummary = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const totalSales = orders
      .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
      .reduce((s, o) => s + o.totalAmount, 0);
    const pendingCount = orders.filter((o) => o.status === 'Pending').length;
    const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
    const returnedCount = orders.filter((o) => o.status === 'Returned').length;
    const totalExpenses = transactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const courierReceivable = parcels
      .filter((p) => p.reconciliationStatus === 'pending' || p.reconciliationStatus === 'short')
      .reduce((s, p) => s + Math.max(0, p.expectedCod - p.receivedCod), 0);

    const lowStock = products
      .filter((p) => p.stockQty <= (p.lowStockAlert || 5))
      .map((p) => ({ name: p.name, stock: p.stockQty }));

    const topCustomer = [...customers].sort((a, b) => (b.totalOrders || 0) - (a.totalOrders || 0))[0];

    const productSalesMap: Record<string, { name: string; qty: number; returned: number }> = {};
    orders.forEach((o) => {
      (o.items || []).forEach((item) => {
        if (!productSalesMap[item.name]) {
          productSalesMap[item.name] = { name: item.name, qty: 0, returned: 0 };
        }
        productSalesMap[item.name].qty += item.quantity;
        if (o.status === 'Returned') {
          productSalesMap[item.name].returned += item.quantity;
        }
      });
    });

    const topProducts = Object.values(productSalesMap).sort((a, b) => b.qty - a.qty).slice(0, 5);
    const topReturned = Object.values(productSalesMap).sort((a, b) => b.returned - a.returned).slice(0, 3);

    return {
      date: todayStr,
      totalOrders: orders.length,
      pendingOrders: pendingCount,
      deliveredOrders: deliveredCount,
      returnedOrders: returnedCount,
      totalSalesBDT: totalSales,
      totalExpensesBDT: totalExpenses,
      courierReceivableBDT: courierReceivable,
      lowStockProducts: lowStock,
      topCustomer: topCustomer ? { name: topCustomer.name, phone: topCustomer.phone, orders: topCustomer.totalOrders, spent: topCustomer.totalSpent } : null,
      topProducts,
      topReturnedProducts: topReturned,
    };
  }, [orders, products, customers, parcels, transactions]);

  const askAlo = async (question: string) => {
    if (!question.trim() || loading) return;
    const nextHistory = [...messages, { role: 'user' as const, text: question.trim() }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: question.trim(),
          storeName: activeStore?.name || 'আমার দোকান',
          metricsSummary,
          history: messages.slice(-6),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data.error || 'দুঃখিত, এই মুহূর্তে উত্তর দেওয়া সম্ভব হচ্ছে না।' },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: data.answer,
            suggestedAction: data.suggestedAction,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const executeSuggestedAction = async (action: NonNullable<ChatMsg['suggestedAction']>) => {
    const confirmed = await confirmAction({
      title: action.title || 'AI অ্যাকশন নিশ্চিত করুন',
      message: `${action.description}${action.previewText ? `\n\nবার্তা: "${action.previewText}"` : ''}`,
      confirmLabel: 'হ্যাঁ, সম্পন্ন করুন',
    });
    if (!confirmed) return;

    await logAudit('alo_ai.action_executed', action.type, action.title);
    if (action.type === 'filter_pending_orders') {
      onClose();
      navigate('/dashboard/orders?status=Pending');
      showToast('পেন্ডিং অর্ডার তালিকা খোলা হয়েছে।', 'success');
    } else if (action.type === 'create_business_report') {
      onClose();
      navigate('/dashboard/reports');
      showToast('বিজনেস রিপোর্ট পেজ খোলা হয়েছে।', 'success');
    } else if (action.type === 'restock_alert') {
      onClose();
      navigate('/dashboard/products');
      showToast('স্টক তালিকা খোলা হয়েছে।', 'success');
    } else {
      showToast('অ্যাকশন রেকর্ড করা হয়েছে (Demo SMS Queue)।', 'success', action.previewText);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35">
      <div className="w-full max-w-md bg-white h-full border-l border-[#E5E7EB] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#07865F] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#172033]">আলো AI সহকারী</h3>
              <p className="text-xs text-slate-500">
                {formatBDT(metricsSummary.totalSalesBDT)} মোট বিক্রি · {activeStore?.aiCredits?.toLocaleString() || '20,000'} ক্রেডিট
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F4F6F9]">
          <button
            type="button"
            onClick={() => askAlo('আজকের ব্যবসার সম্পূর্ণ স্ট্যাটাস, বিক্রি, লাভ, পেন্ডিং অর্ডার এবং কুরিয়ার পাওনা সংক্ষেপে বলো।')}
            className="w-full bg-white border border-[#E5E7EB] hover:border-[#07865F] rounded-xl px-4 py-3 flex items-center justify-between text-sm font-semibold text-[#172033] transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#07865F]" /> আজকের স্ট্যাটাস এক ক্লিকে
            </span>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </button>

          <div className="grid grid-cols-2 gap-2">
            {[
              'পেন্ডিং অর্ডার কয়টি?',
              'কোন প্রোডাক্ট বেশি রিটার্ন হয়েছে?',
              'সেরা কাস্টমার কে?',
              'কম স্টক প্রোডাক্ট কোনগুলো?',
              'কুরিয়ারের কাছে কত টাকা পাওনা?',
              'এই মাসের লাভ কত?',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askAlo(q)}
                className="text-left text-xs font-medium bg-white border border-[#E5E7EB] hover:border-[#07865F] rounded-lg px-3 py-2 text-slate-700 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[88%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#07865F] text-white'
                    : 'bg-white border border-[#E5E7EB] text-[#172033]'
                }`}
              >
                <p className="whitespace-pre-line">{m.text}</p>
                {m.suggestedAction && m.suggestedAction.type !== 'none' && (
                  <div className="mt-3 pt-2.5 border-t border-[#E5E7EB] space-y-2">
                    <p className="text-xs font-bold text-[#07865F]">{m.suggestedAction.title}</p>
                    <p className="text-xs text-slate-600">{m.suggestedAction.description}</p>
                    <button
                      type="button"
                      onClick={() => executeSuggestedAction(m.suggestedAction!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#07865F] text-white text-xs font-semibold rounded-lg"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> নিশ্চিত করে চালান
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="bg-white border border-[#E5E7EB] rounded-xl px-4 py-3 text-xs text-slate-500 max-w-[75%]">
              আলো AI হিসাব বিশ্লেষণ করছে...
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askAlo(input);
          }}
          className="p-3 border-t border-[#E5E7EB] bg-white"
        >
          <div className="flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="যা জানতে চান বা করাতে চান, লিখুন..."
              className="flex-1 px-3.5 py-2.5 border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:border-[#07865F]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 bg-[#07865F] hover:bg-[#066d4d] text-white rounded-lg disabled:opacity-50"
              aria-label="পাঠান"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            AI যেকোনো গুরুত্বপূর্ণ অ্যাকশনের আগে আপনার নিশ্চিতকরণ নেবে।
          </p>
        </form>
      </div>
    </div>
  );
};
