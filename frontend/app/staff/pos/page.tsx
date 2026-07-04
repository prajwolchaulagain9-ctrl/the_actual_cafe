'use client';
import { useEffect, useMemo, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { ItemCard, PriceTag, Toast, type ToastType } from '@/components/shared';
import { usePosStore } from '@/store/posStore';
import { listCategories, listMenuItems, type CategoryResponse, type MenuItemResponse } from '@/lib/services/menuService';
import { createOrder, type OrderType } from '@/lib/services/orderService';
import { listTables, type Table } from '@/lib/services/tableService';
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

export default function POSPage() {
  const { items, addItem, updateQty, removeItem, getTotalPrice, clearCart } = usePosStore();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [menuItems, setMenuItems] = useState<MenuItemResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('takeaway');
  const [tableId, setTableId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([listCategories(), listMenuItems(), listTables().catch(() => [])])
      .then(([cats, items, tableRows]) => {
        setCategories(cats.filter((c) => c.is_active));
        setMenuItems(items);
        setTables(tableRows);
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
        items: items.map((item) => ({
          menu_item_id: item.id,
          quantity: item.qty,
        })),
      });
      clearCart();
      setNotes('');
      setTableId('');
      setOrderType('takeaway');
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
        {/* Panel header with item count */}
        <div className="h-12 flex items-center justify-between px-4 border-b border-border bg-paper-dark shrink-0">
          <h2 className="font-bold text-ink text-sm">Current Order</h2>
          {cartItemCount > 0 && (
            <span className="bg-saffron text-white text-xs font-bold rounded-full min-w-[22px] h-[22px] flex items-center justify-center px-1.5">
              {cartItemCount}
            </span>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-auto p-3 flex flex-col gap-2 min-h-0">
          {items.map(item => (
            <div key={item.id} className="flex items-center gap-3 bg-paper rounded-xl p-3 border border-border">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-ink truncate">{item.name}</p>
                <p className="text-xs text-ink-soft mt-0.5">Rs {item.price}</p>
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
        <div className="shrink-0 p-3 border-t border-border bg-paper-dark" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
          <div className="grid grid-cols-2 gap-2 mb-2">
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
          {orderType === 'dine_in' && (
            <select
              value={tableId}
              onChange={(event) => setTableId(event.target.value)}
              className="mb-2 h-10 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron"
            >
              <option value="">Select table…</option>
              {tables.map((table) => (
                <option key={table.id} value={table.id}>{table.name}{table.floor ? ` — ${table.floor}` : ''}</option>
              ))}
            </select>
          )}
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value.slice(0, 300))}
            placeholder="Order notes (optional)"
            className="mb-2 h-12 w-full resize-none rounded-xl border border-border bg-paper p-2.5 text-xs outline-none focus:border-saffron"
          />
          <div className="flex justify-between items-center mb-2">
            <span className="font-bold text-ink">Total</span>
            <PriceTag amount={getTotalPrice()} className="text-xl font-bold" />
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

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
