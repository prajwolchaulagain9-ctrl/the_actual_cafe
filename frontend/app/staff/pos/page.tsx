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
    price: Math.round(Number(item.price) / 10) * 10,
    image: item.image_url || fallbackImage,
    description: item.description_en || '',
    category: categoryName,
    preparationTimeMins: item.preparation_time_mins,
  };
}

export default function POSPage() {
  const { items, addItem, updateQty, removeItem, getTotalPrice, clearCart } = usePosStore();
  const [search, setSearch] = useState('');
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

  return (
    <div className="flex flex-col md:flex-row h-full absolute inset-0 md:static bg-paper">
      <div className="flex-1 flex flex-col p-4 overflow-auto pb-[62vh] md:pb-4">
        <div className="relative flex-1 max-w-md mb-4 shrink-0">
          <input 
            type="text" 
            placeholder="Search POS..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-12 pl-12 pr-4 rounded-xl border border-border focus:border-saffron outline-none font-jakarta"
          />
          <Search className="absolute left-4 top-3.5 text-ink-soft" size={20} />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-10">
          {loading && (
            <div className="col-span-full text-ink-soft text-sm py-8">Loading menu...</div>
          )}
          {!loading && posItems.filter((m) => m.name.toLowerCase().includes(search.toLowerCase())).map(item => (
            <div key={item.id} onClick={() => addItem(item, 1)} className="cursor-pointer">
              <ItemCard variant="staff" item={item} cartQty={items.find(i => i.id === item.id)?.qty || 0} />
            </div>
          ))}
          {!loading && posItems.filter((m) => m.name.toLowerCase().includes(search.toLowerCase())).length === 0 && (
            <div className="col-span-full text-center text-ink-soft text-sm py-8">No matching items.</div>
          )}
        </div>
      </div>

      <div className="w-full md:w-80 lg:w-[400px] bg-paper border-l border-border flex flex-col fixed md:static md:bottom-0 h-[60vh] md:h-full shadow-[0_-10px_30px_rgba(0,0,0,0.1)] md:shadow-none z-30" style={{ bottom: 'calc(56px + env(safe-area-inset-bottom))' }}>
        <div className="h-14 flex items-center px-4 border-b border-border bg-paper-dark shrink-0">
          <h2 className="font-bold text-ink">Current Order</h2>
        </div>

        {/* Cart items — scrollable */}
        <div className="flex-1 overflow-auto p-4 flex flex-col gap-3 min-h-0">
          {items.map(item => (
            <div key={item.id} className="flex justify-between items-start bg-paper rounded-lg p-3 border border-border">
              <div className="flex flex-col">
                <span className="font-semibold text-sm">{item.name}</span>
                <span className="text-xs text-ink-soft mt-1">₨ {item.price}</span>
              </div>
              <div className="flex items-center gap-3 bg-paper rounded-md px-2 py-1 border border-border shrink-0 ml-2">
                <button onClick={() => item.qty <= 1 ? removeItem(item.id) : updateQty(item.id, item.qty - 1)} className="font-bold px-1 text-lg active:text-saffron">-</button>
                <span className="text-sm font-bold w-4 text-center">{item.qty}</span>
                <button onClick={() => updateQty(item.id, item.qty + 1)} className="font-bold px-1 text-lg active:text-saffron">+</button>
              </div>
            </div>
          ))}
          {items.length === 0 && <div className="m-auto text-ink-soft text-sm">No items in order.</div>}
        </div>

        {/* Footer — scrollable on mobile so table select is never hidden */}
        <div className="overflow-auto shrink-0 max-h-[55%] md:max-h-none p-4 border-t border-border bg-paper-dark" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
          <div className="mb-3 grid grid-cols-2 gap-2">
            {(['takeaway', 'dine_in'] as OrderType[]).map((type) => (
              <button
                key={type}
                onClick={() => setOrderType(type)}
                className={`min-h-10 rounded-lg border text-sm font-semibold capitalize ${orderType === type ? 'bg-saffron text-white border-saffron' : 'bg-paper text-ink border-border'}`}
              >
                {type.replace('_', ' ')}
              </button>
            ))}
          </div>
          {orderType === 'dine_in' && (
            <select
              value={tableId}
              onChange={(event) => setTableId(event.target.value)}
              className="mb-3 h-11 w-full rounded-lg border border-border bg-paper px-3 text-sm outline-none focus:border-saffron"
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
            placeholder="Order notes"
            className="mb-3 h-16 w-full resize-none rounded-lg border border-border bg-paper p-3 text-sm outline-none focus:border-saffron"
          />
          <div className="flex justify-between mb-3 items-end">
            <span className="font-bold text-ink text-lg">Total</span>
            <PriceTag amount={getTotalPrice()} className="text-2xl font-bold" />
          </div>
          <button
            disabled={items.length === 0 || submitting}
            onClick={handleCheckout}
            className="w-full h-[52px] bg-forest text-white rounded-xl font-bold text-lg disabled:opacity-50 transition-colors active:bg-forest-dark"
          >
            {submitting ? <Loader2 size={22} className="animate-spin mx-auto" /> : 'Send to Kitchen'}
          </button>
        </div>
      </div>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
