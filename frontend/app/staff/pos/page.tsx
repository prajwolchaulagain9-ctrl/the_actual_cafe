'use client';
import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { ItemCard, PriceTag } from '@/components/shared';
import { useCartStore } from '@/store/cartStore';
import { listCategories, listMenuItems, type CategoryResponse, type MenuItemResponse } from '@/lib/services/menuService';
import type { Item } from '@/components/shared/ItemCard';

const fallbackImage = 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=200';

function toItem(item: MenuItemResponse, categoryName: string): Item {
  return {
    id: item.id,
    name: item.name_en,
    price: Math.round(Number(item.price)),
    image: item.image_url || fallbackImage,
    description: item.description_en || '',
    category: categoryName,
  };
}

export default function POSPage() {
  const { items, addItem, updateQty, removeItem, getTotalPrice, clearCart } = useCartStore();
  const [search, setSearch] = useState('');
  const [menuItems, setMenuItems] = useState<MenuItemResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([listCategories(), listMenuItems()])
      .then(([cats, items]) => {
        setCategories(cats.filter((c) => c.is_active));
        setMenuItems(items);
      })
      .finally(() => setLoading(false));
  }, []);

  const categoryById = useMemo(() => {
    return Object.fromEntries(categories.map((category) => [category.id, category.name_en]));
  }, [categories]);

  const posItems = useMemo(() => menuItems.map((item) => toItem(item, categoryById[item.category_id] || 'Other')), [menuItems, categoryById]);

  const handleCheckout = () => {
    clearCart();
    window.dispatchEvent(new CustomEvent('kot_sent'));
  };

  return (
    <div className="flex flex-col md:flex-row h-full absolute inset-0 md:static bg-paper">
      <div className="flex-1 flex flex-col p-4 overflow-auto pb-[55vh] md:pb-4">
        <div className="relative flex-1 max-w-md mb-4 shrink-0">
          <input 
            type="text" 
            placeholder="Search POS..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-12 pl-12 pr-4 rounded-xl border border-border focus:border-saffron outline-none font-sora"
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

      <div className="w-full md:w-80 lg:w-[400px] bg-white border-l border-border flex flex-col fixed md:static bottom-16 md:bottom-0 h-[50vh] md:h-full shadow-[0_-10px_30px_rgba(0,0,0,0.1)] md:shadow-none z-30">
        <div className="h-14 flex items-center px-4 border-b border-border bg-paper-dark shrink-0">
          <h2 className="font-bold text-ink">Current Order</h2>
        </div>
        
        <div className="flex-1 overflow-auto p-4 flex flex-col gap-3">
          {items.map(item => (
            <div key={item.id} className="flex justify-between items-start bg-paper rounded-lg p-3 border border-border">
              <div className="flex flex-col">
                <span className="font-semibold text-sm">{item.name}</span>
                <span className="text-xs text-ink-soft mt-1">₨ {item.price}</span>
              </div>
              <div className="flex items-center gap-3 bg-white rounded-md px-2 py-1 border border-border shrink-0 ml-2">
                <button onClick={() => item.qty <= 1 ? removeItem(item.id) : updateQty(item.id, item.qty - 1)} className="font-bold px-1 text-lg active:text-saffron">-</button>
                <span className="text-sm font-bold w-4 text-center">{item.qty}</span>
                <button onClick={() => updateQty(item.id, item.qty + 1)} className="font-bold px-1 text-lg active:text-saffron">+</button>
              </div>
            </div>
          ))}
          {items.length === 0 && <div className="m-auto text-ink-soft text-sm">No items in order.</div>}
        </div>

        <div className="p-4 border-t border-border bg-paper-dark shrink-0 pb-safe md:pb-4">
          <div className="flex justify-between mb-4 items-end">
            <span className="font-bold text-ink text-lg">Total</span>
            <PriceTag amount={getTotalPrice()} className="text-2xl font-bold" />
          </div>
          <button 
            disabled={items.length === 0}
            onClick={handleCheckout}
            className="w-full h-[52px] bg-forest text-white rounded-xl font-bold text-lg disabled:opacity-50 transition-colors active:bg-forest-dark"
          >
            Send to Kitchen (KOT)
          </button>
        </div>
      </div>
    </div>
  );
}
