'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2, Search, SplitSquareVertical, User, X, BookOpen,
  ShoppingCart, Utensils, Package, ChevronDown, Plus, Minus, Trash2,
  FileText, CheckCircle2, Banknote, Smartphone, Building2,
} from 'lucide-react';
import { Toast, type ToastType } from '@/components/shared';
import { usePosStore } from '@/store/posStore';
import type { Item } from '@/components/shared/ItemCard';

type PosItem = Item & { qty: number };
import { listCategories, listMenuItems, type CategoryResponse, type MenuItemResponse } from '@/lib/services/menuService';
import { createOrder, payOrder, type OrderType, type PaymentMethod } from '@/lib/services/orderService';
import { listTables, type Table } from '@/lib/services/tableService';
import { listCustomers, type Customer } from '@/lib/services/customerService';
import { getCafeProfile, type CafeProfile } from '@/lib/services/cafeService';
import { printBill } from '@/lib/billPrint';

const FALLBACK = 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=200';

const PAY_METHODS: { value: PaymentMethod; label: string; icon: React.ElementType }[] = [
  { value: 'cash',  label: 'Cash',  icon: Banknote },
  { value: 'esewa', label: 'eSewa', icon: Smartphone },
  { value: 'bank',  label: 'Bank',  icon: Building2 },
];

// ─── Bill Split Modal ────────────────────────────────────────────────────────
function BillSplitModal({ total, onClose }: { total: number; onClose: () => void }) {
  const [splits, setSplits] = useState(2);
  const [copied, setCopied] = useState(false);
  const perPerson = splits > 0 ? Math.ceil((total / splits) * 100) / 100 : 0;

  const copySplit = async () => {
    const text = `Bill Split\nTotal: Rs ${total.toLocaleString()}\nSplit: ${splits} people\nPer person: Rs ${perPerson.toLocaleString()}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard not available */ }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
      <div className="bg-paper rounded-3xl border border-border shadow-elevated w-full max-w-sm animate-in slide-in-from-bottom-4 duration-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <SplitSquareVertical size={16} className="text-saffron" />
            <h2 className="font-bold text-ink">Split Bill</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-paper-dark text-ink-soft"><X size={15} /></button>
        </div>
        <div className="p-5 space-y-5">
          <div className="text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Total Bill</p>
            <p className="font-fraunces text-3xl font-bold text-ink">Rs {total.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-3">Split between</p>
            <div className="flex items-center gap-3">
              <button onClick={() => setSplits(Math.max(1, splits - 1))} className="w-11 h-11 rounded-2xl border border-border bg-paper hover:bg-paper-dark font-bold text-xl text-ink flex items-center justify-center">−</button>
              <div className="flex-1 h-11 rounded-2xl border border-saffron bg-saffron/5 flex items-center justify-center">
                <span className="font-bold text-xl text-saffron">{splits} {splits === 1 ? 'person' : 'people'}</span>
              </div>
              <button onClick={() => setSplits(splits + 1)} className="w-11 h-11 rounded-2xl border border-border bg-paper hover:bg-paper-dark font-bold text-xl text-ink flex items-center justify-center">+</button>
            </div>
          </div>
          {splits > 1 && (
            <div className="rounded-2xl border border-border bg-paper-dark/50 p-4 space-y-2">
              {Array.from({ length: splits }, (_, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="text-sm text-ink-soft">Person {i + 1}</span>
                  <span className="font-bold text-ink">Rs {perPerson.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="px-5 pb-5 flex gap-2">
          {splits > 1 && (
            <button onClick={copySplit} className="h-11 px-4 rounded-2xl border border-border text-ink font-bold text-sm hover:bg-paper-dark transition-colors">
              {copied ? 'Copied!' : 'Copy'}
            </button>
          )}
          <button onClick={onClose} className="flex-1 h-11 rounded-2xl bg-ink text-white font-bold text-sm">Done</button>
        </div>
      </div>
    </div>
  );
}

// ─── Customer Picker ─────────────────────────────────────────────────────────
function CustomerPicker({ customers, selected, onSelect, onClear }: {
  customers: Customer[]; selected: Customer | null;
  onSelect: (c: Customer) => void; onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const lq = q.toLowerCase().trim();
    const list = lq ? customers.filter(c => (c.name || '').toLowerCase().includes(lq) || c.phone.includes(lq)) : customers;
    return list.slice(0, 8);
  }, [customers, q]);

  useEffect(() => {
    function handler(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (selected) {
    const balance = Number(selected.khata_balance || 0);
    return (
      <div className="flex items-center gap-2 bg-forest/8 border border-forest/25 rounded-xl px-3 py-2">
        <div className="w-7 h-7 rounded-full bg-forest/15 flex items-center justify-center shrink-0">
          <User size={12} className="text-forest" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-ink truncate leading-tight">{selected.name || 'Guest'}</p>
          <p className="text-[11px] text-ink-soft leading-tight">{selected.phone}</p>
        </div>
        {balance > 0 && (
          <span className="flex items-center gap-1 text-[10px] font-bold text-crimson bg-crimson-light px-1.5 py-0.5 rounded-full shrink-0">
            <BookOpen size={9} />Rs {balance.toFixed(0)}
          </span>
        )}
        <button onClick={onClear} className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-paper-dark text-ink-soft shrink-0"><X size={11} /></button>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="w-full h-9 rounded-xl border border-dashed border-border px-3 flex items-center gap-2 text-xs text-ink-soft hover:border-saffron/50 hover:text-ink transition-colors"
      >
        <User size={13} />
        <span>Attach customer</span>
        <ChevronDown size={12} className={`ml-auto transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute bottom-full mb-1 left-0 right-0 bg-paper border border-border rounded-2xl shadow-elevated z-40 overflow-hidden">
          <div className="p-2 border-b border-border">
            <input autoFocus type="text" placeholder="Name or phone…" value={q} onChange={e => setQ(e.target.value)}
              className="w-full h-8 px-3 rounded-lg bg-paper-dark text-sm outline-none border border-border focus:border-saffron" />
          </div>
          <div className="max-h-44 overflow-y-auto">
            {filtered.length === 0 && <p className="p-3 text-xs text-ink-soft text-center">No matches</p>}
            {filtered.map(c => (
              <button key={c.id} onClick={() => { onSelect(c); setOpen(false); setQ(''); }}
                className="w-full flex items-center justify-between px-3 py-2 hover:bg-paper-dark text-left">
                <div>
                  <p className="text-sm font-semibold text-ink">{c.name || 'Guest'}</p>
                  <p className="text-xs text-ink-soft">{c.phone}</p>
                </div>
                {Number(c.khata_balance || 0) > 0 && (
                  <span className="text-[10px] font-bold text-crimson bg-crimson-light px-1.5 py-0.5 rounded-full">Rs {Number(c.khata_balance).toFixed(0)}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Menu Item Tile ──────────────────────────────────────────────────────────
function MenuTile({ item, qtyInCart, onAdd }: {
  item: MenuItemResponse & { categoryName: string };
  qtyInCart: number;
  onAdd: () => void;
}) {
  return (
    <button
      onClick={onAdd}
      className="relative group bg-paper border border-border rounded-2xl overflow-hidden text-left hover:border-saffron/40 hover:shadow-md active:scale-[0.97] transition-all duration-150 flex flex-col"
    >
      {/* Image */}
      <div className="relative w-full aspect-[4/3] bg-paper-dark overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.image_url || FALLBACK}
          alt={item.name_en}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />
        {/* Qty badge */}
        {qtyInCart > 0 && (
          <div className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-forest text-white text-[11px] font-bold flex items-center justify-center shadow-lg">
            {qtyInCart}
          </div>
        )}
        {/* Add indicator on hover */}
        <div className="absolute inset-0 bg-saffron/0 group-hover:bg-saffron/8 transition-colors flex items-center justify-center">
          <div className="w-8 h-8 rounded-full bg-white/0 group-hover:bg-white/90 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 shadow-md">
            <Plus size={16} className="text-saffron" />
          </div>
        </div>
      </div>
      {/* Info */}
      <div className="p-2.5 flex-1 flex flex-col justify-between">
        <p className="text-sm font-semibold text-ink leading-tight line-clamp-2">{item.name_en}</p>
        <p className="text-sm font-bold text-saffron mt-1">Rs {Math.round(Number(item.effective_price ?? item.price))}</p>
      </div>
    </button>
  );
}

// ─── Order Panel (shared between desktop sidebar + mobile sheet) ─────────────
function OrderPanel({
  items, updateQty, removeItem, clearCart, total,
  tables, customers, orderType, setOrderType,
  tableId, setTableId, selectedCustomer, setSelectedCustomer,
  notes, setNotes, submitting, onCheckout, onBillAndPay, onSplitOpen,
  onClose,
}: {
  items: PosItem[];
  updateQty: (id: string, qty: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  total: number;
  tables: Table[];
  customers: Customer[];
  orderType: OrderType;
  setOrderType: (t: OrderType) => void;
  tableId: string;
  setTableId: (id: string) => void;
  selectedCustomer: Customer | null;
  setSelectedCustomer: (c: Customer | null) => void;
  notes: string;
  setNotes: (n: string) => void;
  submitting: boolean;
  onCheckout: () => void;
  onBillAndPay: (method: PaymentMethod) => void;
  onSplitOpen: () => void;
  onClose?: () => void;
}) {
  const [showNotes, setShowNotes] = useState(false);
  const cartCount = items.reduce((s, i) => s + i.qty, 0);

  const ORDER_TYPES: { type: OrderType; label: string; icon: React.ReactNode }[] = [
    { type: 'dine_in', label: 'Dine In', icon: <Utensils size={14} /> },
    { type: 'takeaway', label: 'Takeaway', icon: <Package size={14} /> },
  ];

  return (
    <div className="flex flex-col h-full bg-paper">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-border shrink-0">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-fraunces text-lg font-bold text-ink">Current Order</h2>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <>
                <button onClick={onSplitOpen} className="text-xs font-bold text-ink-soft hover:text-saffron flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-saffron/8 transition-colors">
                  <SplitSquareVertical size={13} /> Split
                </button>
                <button onClick={clearCart} className="text-xs font-bold text-ink-soft hover:text-crimson flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-crimson/8 transition-colors">
                  <Trash2 size={13} /> Clear
                </button>
              </>
            )}
            {onClose && (
              <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-paper-dark text-ink-soft ml-1"><X size={16} /></button>
            )}
          </div>
        </div>

        {/* Order type tabs */}
        <div className="flex gap-1.5 bg-paper-dark rounded-xl p-1">
          {ORDER_TYPES.map(({ type, label, icon }) => (
            <button
              key={type}
              onClick={() => setOrderType(type)}
              className={`flex-1 h-9 rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition-all ${
                orderType === type ? 'bg-paper text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
              }`}
            >
              {icon}{label}
            </button>
          ))}
        </div>
      </div>

      {/* Table selector */}
      {orderType === 'dine_in' && (
        <div className="px-4 py-3 border-b border-border shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-2">Table</p>
          <div className="flex flex-wrap gap-1.5">
            {tables.length === 0 && <p className="text-xs text-ink-soft">No tables set up</p>}
            {tables.map(t => (
              <button
                key={t.id}
                onClick={() => setTableId(tableId === t.id ? '' : t.id)}
                className={`h-9 px-3 rounded-xl text-xs font-bold border transition-all ${
                  tableId === t.id
                    ? 'bg-saffron text-white border-saffron shadow-sm'
                    : 'bg-paper border-border text-ink-soft hover:border-saffron/40 hover:text-ink'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Cart items */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {items.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10">
            <div className="w-14 h-14 rounded-2xl bg-paper-dark flex items-center justify-center mb-3">
              <ShoppingCart size={22} className="text-ink-soft/40" />
            </div>
            <p className="text-sm font-semibold text-ink-soft">Order is empty</p>
            <p className="text-xs text-ink-soft/60 mt-1">Tap menu items to add them</p>
          </div>
        ) : (
          <div className="p-3 space-y-1.5">
            {items.map((item, idx) => (
              <div key={item.id} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl ${idx % 2 === 0 ? 'bg-paper-dark/50' : ''}`}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">{item.name}</p>
                  <p className="text-xs text-ink-soft mt-0.5">Rs {item.price} each</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => item.qty <= 1 ? removeItem(item.id) : updateQty(item.id, item.qty - 1)}
                    className="w-7 h-7 rounded-lg bg-paper border border-border flex items-center justify-center hover:border-saffron/50 hover:text-saffron text-ink-soft transition-colors"
                  >
                    {item.qty <= 1 ? <Trash2 size={11} /> : <Minus size={11} />}
                  </button>
                  <span className="w-7 text-center text-sm font-bold text-ink">{item.qty}</span>
                  <button
                    onClick={() => updateQty(item.id, item.qty + 1)}
                    className="w-7 h-7 rounded-lg bg-paper border border-border flex items-center justify-center hover:border-saffron/50 hover:text-saffron text-ink-soft transition-colors"
                  >
                    <Plus size={11} />
                  </button>
                  <span className="w-14 text-right text-sm font-bold text-ink">Rs {item.price * item.qty}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="shrink-0 border-t border-border bg-paper" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
        {/* Customer + Notes */}
        {(items.length > 0) && (
          <div className="px-4 py-3 space-y-2 border-b border-border">
            <CustomerPicker
              customers={customers}
              selected={selectedCustomer}
              onSelect={c => setSelectedCustomer(c)}
              onClear={() => setSelectedCustomer(null)}
            />
            <button
              onClick={() => setShowNotes(!showNotes)}
              className="flex items-center gap-1.5 text-xs text-ink-soft hover:text-ink transition-colors"
            >
              <FileText size={12} />
              {showNotes ? 'Hide note' : 'Add note'}
            </button>
            {showNotes && (
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value.slice(0, 300))}
                placeholder="e.g. No onion, extra spicy…"
                className="w-full h-16 resize-none rounded-xl border border-border bg-paper-dark px-3 py-2 text-xs text-ink outline-none focus:border-saffron"
              />
            )}
          </div>
        )}

        {/* Totals */}
        <div className="px-4 pt-3 pb-2 space-y-1">
          <div className="flex items-center justify-between text-sm text-ink-soft">
            <span>{cartCount} item{cartCount !== 1 ? 's' : ''}</span>
            <span>Rs {total.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between font-fraunces">
            <span className="text-base font-bold text-ink">Total</span>
            <span className="text-xl font-bold text-ink">Rs {total.toLocaleString()}</span>
          </div>
        </div>

        <div className="px-4 pb-3 space-y-2.5">
          <button
            onClick={onCheckout}
            disabled={items.length === 0 || submitting || (orderType === 'dine_in' && !tableId)}
            className="w-full h-13 min-h-[52px] rounded-2xl font-bold text-base bg-forest text-white disabled:opacity-40 hover:bg-forest/90 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-forest/20"
          >
            {submitting
              ? <Loader2 size={20} className="animate-spin" />
              : orderType === 'dine_in' && !tableId
                ? 'Select a table'
                : <><CheckCircle2 size={18} /> Send to Kitchen</>
            }
          </button>

          {/* Manual billing: create + pay + print in one step */}
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="h-px flex-1 bg-border" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">or bill now</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {PAY_METHODS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => onBillAndPay(value)}
                  disabled={items.length === 0 || submitting || (orderType === 'dine_in' && !tableId)}
                  className="h-11 rounded-xl border border-saffron/40 bg-saffron/5 text-saffron font-bold text-xs flex flex-col items-center justify-center gap-0.5 hover:bg-saffron hover:text-white disabled:opacity-40 disabled:hover:bg-saffron/5 disabled:hover:text-saffron transition-colors"
                >
                  {submitting ? <Loader2 size={14} className="animate-spin" /> : <Icon size={14} />}
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main POS ────────────────────────────────────────────────────────────────
export default function POSPage() {
  const { items, addItem, updateQty, removeItem, getTotalPrice, clearCart } = usePosStore();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [menuItems, setMenuItems] = useState<MenuItemResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [tableId, setTableId] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [loading, setLoading] = useState(true);
  const [splitOpen, setSplitOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'menu' | 'order'>('menu');
  const [cafe, setCafe] = useState<CafeProfile>({ id: 'fallback-cafe', name: 'Our Cafe', address: null, phone: null, description: null, image_url: null, logo_url: null });

  useEffect(() => {
    Promise.all([listCategories(), listMenuItems(), listTables().catch(() => []), listCustomers().catch(() => [])])
      .then(([cats, its, tbl, cust]) => {
        setCategories(cats.filter(c => c.is_active));
        setMenuItems(its);
        setTables(tbl);
        setCustomers(cust);
      })
      .finally(() => setLoading(false));
    getCafeProfile().then(setCafe).catch(() => undefined);
  }, []);

  const searchRef = useRef<HTMLInputElement>(null);
  const checkoutRef = useRef<() => void>(() => {});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === '/' || (e.key === 'f' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        checkoutRef.current();
      }
      if (e.key === 'Escape') {
        setSearch('');
        searchRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const categoryById = useMemo(() => Object.fromEntries(categories.map(c => [c.id, c.name_en])), [categories]);
  const enrichedItems = useMemo(() => menuItems.map(i => ({ ...i, categoryName: categoryById[i.category_id] || 'Other' })), [menuItems, categoryById]);
  const categoryLabels = useMemo(() => ['All', ...categories.map(c => c.name_en)], [categories]);
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedItems.filter(i => {
      if (activeCategory !== 'All' && i.categoryName !== activeCategory) return false;
      if (q && !i.name_en.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [enrichedItems, search, activeCategory]);

  const total = getTotalPrice();
  const cartCount = items.reduce((s, i) => s + i.qty, 0);

  const handleCheckout = async () => {
    if (items.length === 0 || submitting) return;
    if (orderType === 'dine_in' && !tableId) {
      setToast({ msg: 'Select a table for dine-in orders.', type: 'error' });
      return;
    }
    setSubmitting(true);
    try {
      const order = await createOrder({
        order_type: orderType,
        table_id: orderType === 'dine_in' ? tableId : undefined,
        notes: notes.trim() || undefined,
        customer_phone: selectedCustomer?.phone || undefined,
        items: items.map(i => ({ menu_item_id: i.id, quantity: i.qty })),
      });
      clearCart();
      setNotes('');
      setTableId('');
      setSelectedCustomer(null);
      setMobileTab('menu');
      setToast({ msg: `Order #${order.id.slice(0, 8).toUpperCase()} sent to kitchen.`, type: 'success' });
    } catch (err: unknown) {
      const d = (err as { response?: { data?: { detail?: { message?: string }; error?: { message?: string } } } })?.response?.data;
      setToast({ msg: d?.detail?.message || d?.error?.message || 'Could not place order.', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  checkoutRef.current = handleCheckout;

  // Manual billing: create the order, collect payment, and print the bill in one step.
  const handleBillAndPay = async (method: PaymentMethod) => {
    if (items.length === 0 || submitting) return;
    if (orderType === 'dine_in' && !tableId) {
      setToast({ msg: 'Select a table for dine-in orders.', type: 'error' });
      return;
    }
    setSubmitting(true);
    try {
      const created = await createOrder({
        order_type: orderType,
        table_id: orderType === 'dine_in' ? tableId : undefined,
        notes: notes.trim() || undefined,
        customer_phone: selectedCustomer?.phone || undefined,
        items: items.map(i => ({ menu_item_id: i.id, quantity: i.qty })),
      });
      const paid = await payOrder(created.id, method);
      clearCart();
      setNotes('');
      setTableId('');
      setSelectedCustomer(null);
      setMobileTab('menu');
      if (!printBill(paid, cafe)) {
        setToast({ msg: `Paid — ${method}. Allow pop-ups to print the bill.`, type: 'warning' });
      } else {
        setToast({ msg: `Bill ${paid.bill_number || paid.id.slice(0, 8).toUpperCase()} paid — ${method}.`, type: 'success' });
      }
    } catch (err: unknown) {
      const d = (err as { response?: { data?: { detail?: { message?: string }; error?: { message?: string } } } })?.response?.data;
      setToast({ msg: d?.detail?.message || d?.error?.message || 'Could not complete the bill.', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const orderPanelProps = {
    items, updateQty, removeItem, clearCart, total, tables, customers,
    orderType, setOrderType, tableId, setTableId,
    selectedCustomer, setSelectedCustomer,
    notes, setNotes, submitting,
    onCheckout: handleCheckout,
    onBillAndPay: handleBillAndPay,
    onSplitOpen: () => setSplitOpen(true),
  };

  return (
    <div className="flex flex-col h-full font-jakarta">
      {/* ── DESKTOP layout ─────────────────────────────────────────────────── */}
      <div className="hidden md:flex flex-1 min-h-0">
        {/* Menu panel */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Search + categories */}
          <div className="px-4 pt-4 pb-3 space-y-3 border-b border-border bg-paper shrink-0">
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                placeholder="Search menu… (press /)"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-border focus:border-saffron bg-paper text-sm outline-none transition-colors"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"><X size={14} /></button>
              )}
            </div>
            <div className="flex gap-2 overflow-x-auto scrollbar-none pb-0.5">
              {categoryLabels.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`h-8 px-4 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                    activeCategory === cat
                      ? 'bg-ink text-white shadow-sm'
                      : 'bg-paper-dark text-ink-soft hover:text-ink hover:bg-border'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Grid */}
          <div className="flex-1 overflow-y-auto p-4">
            {loading ? (
              <div className="flex items-center justify-center py-20"><Loader2 size={24} className="animate-spin text-saffron" /></div>
            ) : filteredItems.length === 0 ? (
              <div className="flex flex-col items-center py-20 text-center">
                <Search size={28} className="text-ink-soft/30 mb-3" />
                <p className="text-sm text-ink-soft">No items match</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
                {filteredItems.map(item => (
                  <MenuTile
                    key={item.id}
                    item={item}
                    qtyInCart={items.find(i => i.id === item.id)?.qty || 0}
                    onAdd={() => addItem({
                      id: item.id,
                      name: item.name_en,
                      price: Math.round(Number(item.effective_price ?? item.price)),
                      image: item.image_url || FALLBACK,
                      description: item.description_en || '',
                      category: item.categoryName,
                    }, 1)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Order panel */}
        <div className="w-[340px] lg:w-[380px] border-l border-border flex flex-col min-h-0">
          <OrderPanel {...orderPanelProps} />
        </div>
      </div>

      {/* ── MOBILE layout ──────────────────────────────────────────────────── */}
      <div className="flex flex-col flex-1 min-h-0 md:hidden overflow-hidden">
        {/* Tab bar */}
        <div className="flex border-b border-border bg-paper shrink-0">
          <button
            onClick={() => setMobileTab('menu')}
            className={`flex-1 h-11 flex items-center justify-center gap-2 text-sm font-bold transition-colors border-b-2 ${
              mobileTab === 'menu' ? 'border-saffron text-saffron' : 'border-transparent text-ink-soft'
            }`}
          >
            Menu
          </button>
          <button
            onClick={() => setMobileTab('order')}
            className={`flex-1 h-11 flex items-center justify-center gap-2 text-sm font-bold transition-colors border-b-2 relative ${
              mobileTab === 'order' ? 'border-saffron text-saffron' : 'border-transparent text-ink-soft'
            }`}
          >
            Order
            {cartCount > 0 && (
              <span className="absolute top-2 right-[calc(50%-30px)] w-5 h-5 rounded-full bg-forest text-white text-[10px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </button>
        </div>

        {/* Menu tab */}
        {mobileTab === 'menu' && (
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="px-3 pt-3 pb-2 space-y-2 shrink-0">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-border text-sm outline-none focus:border-saffron"
                />
              </div>
              <div className="flex gap-2 overflow-x-auto scrollbar-none">
                {categoryLabels.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`h-7 px-3 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition-all ${
                      activeCategory === cat ? 'bg-ink text-white' : 'bg-paper-dark text-ink-soft'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-20">
              {loading ? (
                <div className="flex justify-center py-16"><Loader2 size={22} className="animate-spin text-saffron" /></div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {filteredItems.map(item => (
                    <MenuTile
                      key={item.id}
                      item={item}
                      qtyInCart={items.find(i => i.id === item.id)?.qty || 0}
                      onAdd={() => {
                        addItem({
                          id: item.id,
                          name: item.name_en,
                          price: Math.round(Number(item.effective_price ?? item.price)),
                          image: item.image_url || FALLBACK,
                          description: item.description_en || '',
                          category: item.categoryName,
                        }, 1);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
            {/* Floating cart button */}
            {cartCount > 0 && (
              <div className="fixed bottom-[calc(56px+env(safe-area-inset-bottom))] left-4 right-4 z-20">
                <button
                  onClick={() => setMobileTab('order')}
                  className="w-full h-13 min-h-[52px] rounded-2xl bg-forest text-white font-bold flex items-center justify-between px-5 shadow-xl shadow-forest/30"
                >
                  <span className="flex items-center gap-2">
                    <ShoppingCart size={18} />
                    {cartCount} item{cartCount !== 1 ? 's' : ''}
                  </span>
                  <span>Rs {total.toLocaleString()} →</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Order tab */}
        {mobileTab === 'order' && (
          <div className="flex-1 min-h-0 overflow-hidden">
            <OrderPanel {...orderPanelProps} />
          </div>
        )}
      </div>

      {splitOpen && <BillSplitModal total={total} onClose={() => setSplitOpen(false)} />}
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
