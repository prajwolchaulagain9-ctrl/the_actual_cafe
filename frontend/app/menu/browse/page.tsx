'use client';
import Image from 'next/image';
import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, ChevronLeft, X, Loader2, Store } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ItemCard, BottomSheet, CartButton, PriceTag } from '@/components/shared';
import { useCartStore } from '@/store/cartStore';
import { useFavoriteStore } from '@/store/favoriteStore';
import { getPublicMenu, listCafes, type CafePublic } from '@/lib/services/cafeService';
import type { MenuItemResponse, CategoryResponse } from '@/lib/services/menuService';
import type { Item } from '@/components/shared/ItemCard';

// Adapter: maps backend MenuItemResponse → frontend Item shape
function toItem(m: MenuItemResponse, categoryName: string): Item {
  return {
    id: m.id,
    name: m.name_en,
    price: Math.round(Number(m.price)),
    image: m.image_url || 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=300',
    description: m.description_en || '',
    category: categoryName,
    preparationTimeMins: m.preparation_time_mins,
  };
}

function BrowseContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const cafeIdParam = searchParams?.get('cafe') ?? null;

  const [activeCategory, setActiveCategory] = useState('All');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [sheetQty, setSheetQty] = useState(1);
  const [sheetInstructions, setSheetInstructions] = useState('');
  const [mounted, setMounted] = useState(false);

  // Cafe picker state
  const [cafes, setCafes] = useState<CafePublic[]>([]);
  const [selectedCafeId, setSelectedCafeId] = useState<string | null>(cafeIdParam);
  const [showCafePicker, setShowCafePicker] = useState(!cafeIdParam);
  const [loadingCafes, setLoadingCafes] = useState(true);

  // Menu state
  const [rawItems, setRawItems] = useState<MenuItemResponse[]>([]);
  const [apiCategories, setApiCategories] = useState<CategoryResponse[]>([]);
  const [cafeName, setCafeName] = useState<string>('');
  const [isLoadingMenu, setIsLoadingMenu] = useState(false);

  const { items: cartItems, addItem, updateQty, removeItem, getTotalItems, getTotalPrice, setContext } = useCartStore();
  const favorites = useFavoriteStore((state) => state.favorites);

  useEffect(() => {
    setMounted(true);
    listCafes()
      .then(setCafes)
      .catch(console.error)
      .finally(() => setLoadingCafes(false));
  }, []);

  // Load menu whenever selectedCafeId changes
  useEffect(() => {
    if (!selectedCafeId) return;
    setIsLoadingMenu(true);
    setActiveCategory('All');
    getPublicMenu(selectedCafeId)
      .then(({ cafe, categories, items }) => {
        setCafeName(cafe.name);
        setApiCategories(categories.filter((c) => c.is_active));
        setRawItems(items as MenuItemResponse[]);
        setContext({ cafeId: selectedCafeId, tableId: null, qrToken: null });
      })
      .catch(console.error)
      .finally(() => setIsLoadingMenu(false));
  }, [selectedCafeId, setContext]);

  const categoryNameById: Record<string, string> = {};
  apiCategories.forEach((c) => { categoryNameById[c.id] = c.name_en; });

  const categoryLabels = ['All', 'Favorites', ...apiCategories.map((c) => c.name_en)];

  const allItems: Item[] = rawItems.map((m) => toItem(m, categoryNameById[m.category_id] || 'Other'));

  const filteredMenu = allItems.filter((item) => {
    if (activeCategory === 'Favorites') return favorites.includes(item.id);
    if (activeCategory !== 'All' && item.category !== activeCategory) return false;
    if (searchQuery && !item.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const getCartQty = (id: string) => cartItems.find((i) => i.id === id)?.qty || 0;

  const handleQuickAdd = (item: Item) => addItem(item, 1);

  const handleSheetAdd = () => {
    if (selectedItem) {
      addItem(selectedItem, sheetQty);
      if (sheetInstructions) {
        useCartStore.getState().updateInstructions(selectedItem.id, sheetInstructions);
      }
      setSelectedItem(null);
    }
  };

  const handleSelectCafe = (cafe: CafePublic) => {
    setSelectedCafeId(cafe.id);
    setShowCafePicker(false);
    // Update URL without navigation
    const url = new URL(window.location.href);
    url.searchParams.set('cafe', cafe.id);
    window.history.replaceState({}, '', url.toString());
  };

  if (!mounted) return null;

  // Cafe picker screen
  if (showCafePicker) {
    return (
      <div className="flex flex-col min-h-full bg-paper">
        <div className="h-14 px-4 flex items-center border-b border-border bg-white sticky top-0 z-30">
          <button onClick={() => router.back()} className="p-2 -ml-2 text-ink">
            <ChevronLeft size={24} />
          </button>
          <h1 className="font-fraunces text-xl font-semibold text-ink ml-2">Choose a Cafe</h1>
        </div>

        <div className="p-5">
          <p className="text-sm text-ink-soft mb-4">Select a cafe to browse their menu.</p>

          {loadingCafes ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-ink-soft">
              <Loader2 size={32} className="animate-spin text-saffron" />
              <p className="text-sm">Loading cafes…</p>
            </div>
          ) : cafes.length === 0 ? (
            <div className="text-center py-20 text-ink-soft">No cafes available.</div>
          ) : (
            <div className="flex flex-col gap-3">
              {cafes.map((cafe) => (
                <motion.button
                  key={cafe.id}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleSelectCafe(cafe)}
                  className="bg-white rounded-2xl border border-border p-4 flex items-center gap-4 text-left hover:border-saffron transition-colors shadow-sm"
                >
                  <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-paper-dark">
                    {cafe.image_url ? (
                      <Image src={cafe.image_url} alt={cafe.name} fill sizes="64px" className="object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Store size={24} className="text-ink-soft" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-ink truncate">{cafe.name}</h3>
                    {cafe.address && <p className="text-xs text-ink-soft mt-0.5 truncate">{cafe.address}</p>}
                    {cafe.description && (
                      <p className="text-xs text-ink-soft mt-1 line-clamp-2">{cafe.description}</p>
                    )}
                  </div>
                  <ChevronLeft size={18} className="text-ink-soft shrink-0 rotate-180" />
                </motion.button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Menu browse screen
  return (
    <div className="flex flex-col min-h-full pb-20 relative bg-paper">
      <div className="sticky top-0 z-30 bg-paper/90 backdrop-blur-md border-b border-border">
        <div className="h-14 px-4 flex items-center justify-between">
          <button onClick={() => router.back()} className="p-2 -ml-2 text-ink">
            <ChevronLeft size={24} />
          </button>
          <div className="flex flex-col items-center">
            <h1 className="font-fraunces text-lg font-semibold text-ink leading-tight">{cafeName || 'Menu'}</h1>
            <button
              onClick={() => setShowCafePicker(true)}
              className="text-[10px] text-saffron font-semibold hover:underline"
            >
              Change cafe
            </button>
          </div>
          <button onClick={() => setIsSearchOpen(!isSearchOpen)} className="p-2 -mr-2 text-ink">
            <Search size={20} />
          </button>
        </div>

        <AnimatePresence>
          {isSearchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="px-4 pb-3 overflow-hidden"
            >
              <div className="relative">
                <input
                  type="text"
                  autoFocus
                  placeholder="Search drinks, food..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-12 bg-white rounded-xl pl-4 pr-10 border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft">
                    <X size={16} />
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="px-4 py-3 flex gap-2 overflow-x-auto snap-x snap-mandatory hide-scrollbar">
          {categoryLabels.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`snap-start whitespace-nowrap h-[42px] px-4 rounded-pill font-medium text-sm transition-colors shadow-sm ${
                activeCategory === cat
                  ? 'bg-saffron text-white font-bold'
                  : 'bg-paper-dark text-ink-soft'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {isLoadingMenu ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-ink-soft">
          <Loader2 size={32} className="animate-spin text-saffron" />
          <p className="text-sm">Loading menu…</p>
        </div>
      ) : (
        <div className="p-4 flex flex-col gap-4 overscroll-contain">
          {filteredMenu.map((item, i) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                setSelectedItem(item);
                setSheetQty(1);
                setSheetInstructions('');
              }}
            >
              <ItemCard
                variant="customer-list"
                item={item}
                cartQty={getCartQty(item.id)}
                onAdd={() => handleQuickAdd(item)}
                onIncrement={() => addItem(item, 1)}
                onDecrement={() => {
                  const q = getCartQty(item.id);
                  if (q <= 1) removeItem(item.id);
                  else updateQty(item.id, q - 1);
                }}
              />
            </motion.div>
          ))}
          {filteredMenu.length === 0 && (
            <div className="py-10 text-center text-ink-soft font-dm-sans">No items found.</div>
          )}
        </div>
      )}

      <BottomSheet isOpen={!!selectedItem} onClose={() => setSelectedItem(null)}>
        {selectedItem && (
          <div className="flex flex-col -mx-4 -mt-2">
            <div className="relative w-full h-[220px] mb-4">
              <Image src={selectedItem.image} alt={selectedItem.name} fill sizes="100vw" className="object-cover rounded-t-2xl" />
            </div>
            <div className="px-4 flex flex-col">
              <span className="bg-forest-light text-forest-dark text-[10px] font-bold px-2 py-1 rounded-pill w-fit mb-2">
                {selectedItem.category}
              </span>
              <h2 className="font-fraunces text-[22px] font-bold text-ink mb-2 leading-tight">{selectedItem.name}</h2>
              <p className="font-dm-sans text-sm text-ink-soft leading-relaxed mb-3">{selectedItem.description}</p>
              <div className="flex items-center gap-1.5 text-xs text-saffron-dark bg-saffron-light/50 w-fit px-2 py-1 rounded mb-4">
                <span>⏱</span> Ready in ~{selectedItem.preparationTimeMins ?? 10} minutes
              </div>
              <PriceTag amount={selectedItem.price} size="lg" className="mb-6" />

              <div className="mb-6">
                <label className="block text-sm font-semibold text-ink mb-2">
                  Any special requests? <span className="font-normal text-ink-soft">(optional)</span>
                </label>
                <textarea
                  value={sheetInstructions}
                  onChange={(e) => setSheetInstructions(e.target.value.slice(0, 200))}
                  placeholder="e.g. Extra hot, no sugar..."
                  className="w-full h-[80px] p-3 rounded-xl border border-border focus:border-saffron outline-none resize-none text-sm bg-white"
                />
                <div className="text-right text-[10px] text-ink-soft mt-1">{sheetInstructions.length}/200</div>
              </div>

              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-6 bg-paper-dark rounded-pill p-1">
                  <button onClick={() => setSheetQty(Math.max(1, sheetQty - 1))} className="w-12 h-12 rounded-full bg-white text-ink flex items-center justify-center shadow-sm text-xl font-fraunces active:bg-paper">-</button>
                  <span className="font-fraunces text-xl font-bold text-ink w-4 text-center">{sheetQty}</span>
                  <button onClick={() => setSheetQty(sheetQty + 1)} className="w-12 h-12 rounded-full bg-white text-ink flex items-center justify-center shadow-sm text-xl font-fraunces active:bg-paper">+</button>
                </div>
              </div>

              <button
                onClick={(event) => {
                  event.stopPropagation();
                  handleSheetAdd();
                }}
                className="w-full h-[56px] bg-saffron text-white rounded-xl font-fraunces text-[17px] active:bg-saffron-dark shadow-elevated transition-colors"
              >
                Add to Order · ₨ {selectedItem.price * sheetQty}
              </button>
            </div>
          </div>
        )}
      </BottomSheet>

      <CartButton
        itemCount={getTotalItems()}
        totalPrice={getTotalPrice()}
        onClick={() => router.push('/menu/cart')}
      />
    </div>
  );
}

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center min-h-screen gap-3 text-ink-soft bg-paper">
          <div className="w-8 h-8 border-4 border-saffron border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Loading menu…</p>
        </div>
      }
    >
      <BrowseContent />
    </Suspense>
  );
}
