'use client';
import { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, SplitSquareVertical, User, X, ChevronDown, BookOpen } from 'lucide-react';
import { ItemCard, PriceTag, Toast, type ToastType } from '@/components/shared';
import { usePosStore } from '@/store/posStore';
import { listCategories, listMenuItems, type CategoryResponse, type MenuItemResponse } from '@/lib/services/menuService';
import { createOrder, type OrderType } from '@/lib/services/orderService';
import { listTables, type Table } from '@/lib/services/tableService';
import { listCustomers, type Customer } from '@/lib/services/customerService';
import type { Item } from '@/components/shared/ItemCard';

const fallbackImage = 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=200';

function toItem(item: MenuItemResponse, categoryName: string): Item {
  return {
    id: item.id,
    name: item.name_en,
    price: Math.round(Number(item.effective_price ?? item.price)),
    image: item.image_url || fallbackImage,
    description: item.description_en || '',
    category: categoryName,
    preparationTimeMins: item.preparation_time_mins,
  };
}

// ─── Bill Split Modal ────────────────────────────────────────────────────────
function BillSplitModal({
  total,
  onClose,
}: {
  total: number;
  onClose: () => void;
}) {
  const [splits, setSplits] = useState(2);
  const perPerson = splits > 0 ? Math.ceil((total / splits) * 100) / 100 : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
      <div className="bg-paper rounded-3xl border border-border shadow-elevated w-full max-w-sm overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <SplitSquareVertical size={18} className="text-saffron" />
            <h2 className="font-bold text-ink text-base">Split Bill</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-paper-dark text-ink-soft">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Total Bill</p>
            <p className="font-fraunces text-3xl font-bold text-ink">Rs {total.toLocaleString()}</p>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-ink-soft/60 mb-3">Split between</p>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSplits(Math.max(1, splits - 1))}
                className="w-11 h-11 rounded-2xl border border-border bg-paper hover:bg-paper-dark font-bold text-xl text-ink flex items-center justify-center transition-colors"
              >−</button>
              <div className="flex-1 h-11 rounded-2xl border border-saffron bg-saffron/5 flex items-center justify-center">
                <span className="font-bold text-xl text-saffron">{splits} {splits === 1 ? 'person' : 'people'}</span>
              </div>
              <button
                onClick={() => setSplits(splits + 1)}
                className="w-11 h-11 rounded-2xl border border-border bg-paper hover:bg-paper-dark font-bold text-xl text-ink flex items-center justify-center transition-colors"
              >+</button>
            </div>
          </div>

          {splits > 1 && (
            <div className="rounded-2xl border border-border bg-paper-dark/50 p-4 space-y-3">
              {Array.from({ length: splits }, (_, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="text-sm font-medium text-ink-soft">Person {i + 1}</span>
                  <span className="text-base font-bold text-ink">Rs {perPerson.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-2xl bg-forest/5 border border-forest/20 p-3 flex items-center gap-2 text-xs text-forest font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-forest" />
            Each person pays <strong className="ml-1">Rs {perPerson.toLocaleString()}</strong>
          </div>
        </div>

        <div className="px-5 pb-5">
          <button
            onClick={onClose}
            className="w-full h-11 rounded-2xl bg-ink text-white font-bold text-sm hover:bg-ink/90 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Customer Link Panel ─────────────────────────────────────────────────────
function CustomerLinkPanel({
  customers,
  selectedCustomer,
  onSelect,
  onClear,
}: {
  customers: Customer[];
  selectedCustomer: Customer | null;
  onSelect: (c: Customer) => void;
  onClear: () => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return customers.slice(0, 8);
    return customers.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        c.phone.includes(q),
    ).slice(0, 8);
  }, [customers, query]);

  const khataBalance = selectedCustomer ? Number(selectedCustomer.khata_balance || 0) : 0;

  if (selectedCustomer) {
    return (
      <div className="rounded-2xl border border-forest/30 bg-forest/5 p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-forest/10 flex items-center justify-center shrink-0">
              <User size={14} className="text-forest" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink truncate">{selectedCustomer.name || 'Guest'}</p>
              <p className="text-xs text-ink-soft">{selectedCustomer.phone}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {khataBalance > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-crimson bg-crimson-light px-2 py-0.5 rounded-full">
                <BookOpen size={10} />
                Rs {khataBalance.toFixed(0)} Khata
              </span>
            )}
            <button onClick={onClear} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-paper border border-border text-ink-soft">
              <X size={12} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="w-full h-10 rounded-xl border border-border bg-paper px-3 flex items-center justify-between text-sm text-ink-soft hover:border-saffron/40 transition-colors"
      >
        <span className="flex items-center gap-2">
          <User size={14} />
          Link customer (optional)
        </span>
        <ChevronDown size={14} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute bottom-full left-0 right-0 mb-1 bg-paper border border-border rounded-2xl shadow-elevated z-30 overflow-hidden">
          <div className="p-2 border-b border-border">
            <input
              type="text"
              placeholder="Search by name or phone…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
              className="w-full h-9 px-3 rounded-xl bg-paper-dark border border-border text-sm outline-none focus:border-saffron"
            />
          </div>
          <div className="max-h-48 overflow-y-auto">
            {filtered.length === 0 && (
              <p className="px-4 py-3 text-xs text-ink-soft text-center">No customers found</p>
            )}
            {filtered.map((c) => {
              const balance = Number(c.khata_balance || 0);
              return (
                <button
                  key={c.id}
                  onClick={() => { onSelect(c); setOpen(false); setQuery(''); }}
                  className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-paper-dark transition-colors text-left"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink">{c.name || 'Guest'}</p>
                    <p className="text-xs text-ink-soft">{c.phone}</p>
                  </div>
                  {balance > 0 && (
                    <span className="text-xs font-bold text-crimson bg-crimson-light px-2 py-0.5 rounded-full">
                      Rs {balance.toFixed(0)} Khata
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main POS Page ────────────────────────────────────────────────────────────
export default function POSPage() {
  const { items, addItem, updateQty, removeItem, getTotalPrice, clearCart } = usePosStore();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [menuItems, setMenuItems] = useState<MenuItemResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('takeaway');
  const [tableId, setTableId] = useState('');
  const [notes, setNotes] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [loading, setLoading] = useState(true);
  const [splitOpen, setSplitOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      listCategories(),
      listMenuItems(),
      listTables().catch(() => []),
      listCustomers().catch(() => []),
    ])
      .then(([cats, items, tableRows, customerRows]) => {
        setCategories(cats.filter((c) => c.is_active));
        setMenuItems(items);
        setTables(tableRows);
        setCustomers(customerRows);
      })
      .finally(() => setLoading(false));
  }, []);

  const categoryById = useMemo(() => {
    return Object.fromEntries(categories.map((category) => [category.id, category.name_en]));
  }, [categories]);

  const posItems = useMemo(() => menuItems.map((item) => toItem(item, categoryById[item.category_id] || 'Other')), [menuItems, categoryById]);
  const categoryLabels = useMemo(() => ['All', ...categories.map((category) => category.name_en)], [categories]);
  const filteredPosItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return posItems.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (query && !item.name.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [activeCategory, posItems, search]);

  const total = getTotalPrice();

  const handleCheckout = async () => {
    if (items.length === 0 || submitting) return;
    if (orderType === 'dine_in' && !tableId) {
      setToast({ msg: 'Select a table for dine-in orders.', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const phone = selectedCustomer?.phone || customerPhone.trim() || undefined;
      const order = await createOrder({
        order_type: orderType,
        table_id: orderType === 'dine_in' ? tableId : undefined,
        notes: notes.trim() || undefined,
        customer_phone: phone,
        items: items.map((item) => ({
          menu_item_id: item.id,
          quantity: item.qty,
        })),
      });
      clearCart();
      setNotes('');
      setTableId('');
      setOrderType('takeaway');
      setCustomerPhone('');
      setSelectedCustomer(null);
      setToast({ msg: `Order #${order.id.slice(0, 8)} sent to kitchen.`, type: 'success' });
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: { message?: string }; error?: { message?: string } } } })?.response?.data;
      setToast({ msg: detail?.detail?.message || detail?.error?.message || 'Could not send order.', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const cartItemCount = items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <div className="flex flex-col md:flex-row h-full absolute inset-0 md:static bg-paper">
      {/* Menu area */}
      <div className="flex-1 flex flex-col p-3 md:p-4 overflow-auto" style={{ paddingBottom: cartItemCount > 0 ? 'calc(56vh + 56px + env(safe-area-inset-bottom) + 12px)' : 'calc(180px + 56px + env(safe-area-inset-bottom) + 12px)' }}>
        <div className="relative mb-3 shrink-0">
          <input
            type="text"
            placeholder="Search menu…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-11 pl-11 pr-4 rounded-xl border border-border focus:border-saffron outline-none font-jakarta text-sm"
          />
          <Search className="absolute left-3 top-3 text-ink-soft" size={18} />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-3 -mx-3 px-3 md:mx-0 md:px-0">
          {categoryLabels.map((category) => (
            <button
              key={category}
              onClick={() => setActiveCategory(category)}
              className={`h-10 px-3 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${activeCategory === category ? 'bg-saffron text-white border-saffron' : 'bg-paper text-ink-soft border-border hover:bg-paper-dark'}`}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {loading && (
            <div className="col-span-full text-ink-soft text-sm py-8 text-center">Loading menu…</div>
          )}
          {!loading && filteredPosItems.map(item => (
            <div key={item.id} onClick={() => addItem(item, 1)} className="cursor-pointer active:scale-95 transition-transform">
              <ItemCard variant="staff" item={item} cartQty={items.find(i => i.id === item.id)?.qty || 0} />
            </div>
          ))}
          {!loading && filteredPosItems.length === 0 && (
            <div className="col-span-full text-center text-ink-soft text-sm py-8">No matching items.</div>
          )}
        </div>
      </div>

      {/* Cart panel */}
      <div
        className="w-full md:w-80 lg:w-[400px] bg-paper border-t md:border-t-0 md:border-l border-border flex flex-col fixed md:static z-30 md:h-full"
        style={{
          bottom: 'calc(56px + env(safe-area-inset-bottom))',
          height: cartItemCount > 0 ? '56vh' : 180,
        }}
      >
        {/* Panel header */}
        <div className="h-12 flex items-center justify-between px-4 border-b border-border bg-paper-dark shrink-0">
          <h2 className="font-bold text-ink text-sm">Current Order</h2>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                onClick={() => setSplitOpen(true)}
                title="Split Bill"
                className="flex items-center gap-1.5 text-xs font-bold text-saffron hover:bg-saffron/10 px-2 py-1 rounded-lg transition-colors"
              >
                <SplitSquareVertical size={13} />
                Split
              </button>
            )}
            {cartItemCount > 0 && (
              <span className="bg-saffron text-white text-xs font-bold rounded-full min-w-[22px] h-[22px] flex items-center justify-center px-1.5">
                {cartItemCount}
              </span>
            )}
          </div>
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-auto p-3 flex flex-col gap-2 min-h-0">
          {items.map(item => (
            <div key={item.id} className="flex items-center gap-3 bg-paper rounded-xl p-3 border border-border">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-ink truncate">{item.name}</p>
                <p className="text-xs text-ink-soft mt-0.5">Rs {item.price} × {item.qty} = <span className="font-bold text-ink">Rs {item.price * item.qty}</span></p>
              </div>
              <div className="flex items-center gap-1.5 bg-paper-dark rounded-xl px-2 py-1 border border-border shrink-0">
                <button
                  onClick={() => item.qty <= 1 ? removeItem(item.id) : updateQty(item.id, item.qty - 1)}
                  className="w-7 h-7 flex items-center justify-center font-bold text-ink-soft active:text-saffron rounded-lg hover:bg-paper"
                >−</button>
                <span className="text-sm font-bold w-5 text-center text-ink">{item.qty}</span>
                <button
                  onClick={() => updateQty(item.id, item.qty + 1)}
                  className="w-7 h-7 flex items-center justify-center font-bold text-ink-soft active:text-saffron rounded-lg hover:bg-paper"
                >+</button>
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <div className="m-auto text-center">
              <p className="text-ink-soft text-sm">Tap items to add</p>
            </div>
          )}
        </div>

        {/* Checkout footer */}
        <div className="shrink-0 p-3 border-t border-border bg-paper-dark space-y-2" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
          {/* Order type */}
          <div className="grid grid-cols-2 gap-2">
            {(['takeaway', 'dine_in'] as OrderType[]).map((type) => (
              <button
                key={type}
                onClick={() => setOrderType(type)}
                className={`h-9 rounded-xl border text-xs font-bold capitalize ${orderType === type ? 'bg-saffron text-white border-saffron' : 'bg-paper text-ink border-border'}`}
              >
                {type.replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Table select */}
          {orderType === 'dine_in' && (
            <select
              value={tableId}
              onChange={(event) => setTableId(event.target.value)}
              className="h-10 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron"
            >
              <option value="">Select table…</option>
              {tables.map((table) => (
                <option key={table.id} value={table.id}>{table.name}{table.floor ? ` — ${table.floor}` : ''}</option>
              ))}
            </select>
          )}

          {/* Customer link */}
          <CustomerLinkPanel
            customers={customers}
            selectedCustomer={selectedCustomer}
            onSelect={(c) => { setSelectedCustomer(c); setCustomerPhone(c.phone); }}
            onClear={() => { setSelectedCustomer(null); setCustomerPhone(''); }}
          />

          {/* Notes */}
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value.slice(0, 300))}
            placeholder="Order notes (optional)"
            className="h-12 w-full resize-none rounded-xl border border-border bg-paper p-2.5 text-xs outline-none focus:border-saffron"
          />

          {/* Total & split hint */}
          <div className="flex justify-between items-center">
            <div>
              <span className="font-bold text-ink">Total</span>
              {items.length > 0 && (
                <button
                  onClick={() => setSplitOpen(true)}
                  className="ml-2 text-[10px] font-bold text-saffron uppercase tracking-wide hover:underline"
                >
                  Split →
                </button>
              )}
            </div>
            <PriceTag amount={total} className="text-xl font-bold" />
          </div>

          <button
            disabled={items.length === 0 || submitting}
            onClick={handleCheckout}
            className="w-full h-12 bg-forest text-white rounded-xl font-bold text-base disabled:opacity-50 transition-colors active:bg-forest-dark"
          >
            {submitting ? <Loader2 size={20} className="animate-spin mx-auto" /> : 'Send to Kitchen'}
          </button>
        </div>
      </div>

      {/* Bill Split Modal */}
      {splitOpen && (
        <BillSplitModal total={total} onClose={() => setSplitOpen(false)} />
      )}

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
