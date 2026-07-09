'use client';
import Image from 'next/image';
import { useCallback, useEffect, useState, useRef } from 'react';
import { Plus, Pencil, Trash2, Upload, X, Check, ToggleLeft, ToggleRight, Star, Flame, GripVertical } from 'lucide-react';
import {
  fetchCategories, createCategory, updateCategory, deleteCategory,
  fetchAllItems, createMenuItem, updateMenuItem, deleteMenuItem, toggleMenuItem,
  toggleTodaysSpecial,
  getUploadSignature, uploadToCloudinary,
  Category, MenuItem,
} from '@/lib/services/menuService';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';


type ApiError = {
  response?: { data?: { detail?: { message?: string } } };
  message?: string;
};


function toDateTimeLocal(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function fromDateTimeLocal(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

const EMPTY_ITEM: Omit<MenuItem, 'id'> = {
  category_id: '', name_en: '', name_ne: '', description_en: '',
  price: 0, image_url: null, is_available: true, is_featured: false,
  is_todays_special: false, special_note: null, special_event_name: null,
  special_discount_type: null, special_discount_value: null, special_starts_at: null, special_ends_at: null,
  preparation_time_mins: 10,
};
const EMPTY_CAT: Omit<Category, 'id'> = { name_en: '', name_ne: '', sort_order: 0, is_active: true };

function SortableCategoryItem({ cat, idx, openCatModal, setConfirmDelete }: { cat: Category; idx: number; openCatModal: (c: Category) => void; setConfirmDelete: (c: { kind: 'item' | 'category'; id: string; label: string }) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cat.id });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : 0, position: isDragging ? 'relative' as const : undefined };
  return (
    <div ref={setNodeRef} style={style} className={`group bg-paper rounded-2xl border ${isDragging ? 'border-saffron shadow-lg scale-[1.02]' : 'border-border shadow-sm'} p-3 flex items-center justify-between hover:border-saffron/40 hover:shadow-md transition-all`}>
      <div className="flex items-center gap-3">
        <button {...attributes} {...listeners} className="cursor-grab p-1.5 text-border group-hover:text-ink-soft transition-colors hover:bg-paper-dark rounded-md outline-none focus-visible:ring-2 focus-visible:ring-saffron" title="Drag to reorder">
          <GripVertical size={18} />
        </button>
        <div className="w-8 h-8 rounded-full bg-paper-dark flex items-center justify-center text-xs font-bold text-ink-soft">
          {idx + 1}
        </div>
        <div>
          <h3 className="font-bold text-ink text-base">{cat.name_en}</h3>
          {cat.name_ne && cat.name_ne !== cat.name_en && (
            <p className="text-ink-soft text-[11px] mt-0.5">{cat.name_ne}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-widest ${cat.is_active ? 'bg-forest-light text-forest' : 'bg-paper-dark text-ink-soft'}`}>
          {cat.is_active ? 'Active' : 'Hidden'}
        </span>
        <div className="w-px h-6 bg-border mx-1" />
        <button onClick={() => openCatModal(cat)}
          className="p-2 rounded-lg hover:bg-paper-dark transition-colors text-ink-soft" title="Edit Category">
          <Pencil size={16} />
        </button>
        <button onClick={() => setConfirmDelete({ kind: 'category', id: cat.id, label: cat.name_en })}
          className="p-2 rounded-lg hover:bg-crimson-light transition-colors text-crimson" title="Delete Category">
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

export default function MenuManagementPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [tab, setTab] = useState<'items' | 'categories'>('items');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [filterCat, setFilterCat] = useState<string>('all');

  // Item modal state
  const [itemModal, setItemModal] = useState<{ open: boolean; editing: MenuItem | null }>({ open: false, editing: null });
  const [itemDraftMode, setItemDraftMode] = useState<'item' | 'special'>('item');
  const [itemForm, setItemForm] = useState(EMPTY_ITEM);
  const [imgPreview, setImgPreview] = useState<string | null>(null);
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgUploading, setImgUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Category modal state
  const [catModal, setCatModal] = useState<{ open: boolean; editing: Category | null }>({ open: false, editing: null });
  const [catForm, setCatForm] = useState(EMPTY_CAT);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'item' | 'category'; id: string; label: string } | null>(null);

  const notify = useCallback((msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, its] = await Promise.all([fetchCategories(), fetchAllItems()]);
      setCategories(cats.sort((a, b) => a.sort_order - b.sort_order));
      setItems(its);
    } catch { notify('Failed to load data', false); }
    finally { setLoading(false); }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    return () => {
      if (imgPreview?.startsWith('blob:')) URL.revokeObjectURL(imgPreview);
    };
  }, [imgPreview]);

  // ── Image handling ──
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (imgPreview?.startsWith('blob:')) URL.revokeObjectURL(imgPreview);
    setImgFile(file);
    setImgPreview(URL.createObjectURL(file));
  };

  const uploadImage = async (): Promise<{ url: string; pid: string } | null> => {
    if (!imgFile) return null;
    setImgUploading(true);
    try {
      const sig = await getUploadSignature();
      const result = await uploadToCloudinary(imgFile, sig);
      return { url: result.secure_url, pid: result.public_id };
    } catch (error) {
      const apiError = error as ApiError;
      notify(apiError.message || 'Image upload failed', false);
      return null;
    } finally { setImgUploading(false); }
  };

  // ── Item CRUD ──
  const openItemModal = (item?: MenuItem, presetSpecial = false) => {
    setItemForm(item ? { ...item } : { ...EMPTY_ITEM, category_id: filterCat !== 'all' ? filterCat : '', is_todays_special: presetSpecial });
    if (presetSpecial && !item) {
      setItemForm((current) => ({ ...current, is_todays_special: true }));
    }
    setImgPreview(item?.image_url || null);
    setImgFile(null);
    setItemDraftMode(presetSpecial && !item ? 'special' : 'item');
    setItemModal({ open: true, editing: item || null });
  };

  const openSpecialItemModal = () => openItemModal(undefined, true);

  const saveItem = async () => {
    if (!itemForm.name_en || !itemForm.category_id || !itemForm.price) {
      notify('Name (EN), category, and price are required', false); return;
    }
    if (itemForm.is_todays_special) {
      const discountValue = Number(itemForm.special_discount_value || 0);
      if (discountValue > 0 && !itemForm.special_discount_type) {
        notify('Choose a discount type or clear the discount value', false); return;
      }
      if (itemForm.special_discount_type && discountValue <= 0) {
        notify('Enter a discount value greater than zero', false); return;
      }
      if (itemForm.special_discount_type === 'percentage' && discountValue > 100) {
        notify('Percentage discount cannot exceed 100%', false); return;
      }
      if (itemForm.special_discount_type === 'flat' && discountValue >= Number(itemForm.price)) {
        notify('Flat discount must be less than the item price', false); return;
      }
      if (itemForm.special_starts_at && itemForm.special_ends_at && new Date(itemForm.special_ends_at) <= new Date(itemForm.special_starts_at)) {
        notify('Special end time must be after start time', false); return;
      }
    }
    setSaving(true);
    try {
      const finalForm = { ...itemForm, name_ne: itemForm.name_ne || itemForm.name_en };
      if (imgFile) {
        const uploaded = await uploadImage();
        if (!uploaded) { setSaving(false); return; }
        finalForm.image_url = uploaded.url;
        finalForm.image_public_id = uploaded.pid;
      }
      if (itemModal.editing) {
        const updated = await updateMenuItem(itemModal.editing.id, finalForm);
        setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
        notify('Item updated!');
      } else {
        const created = await createMenuItem(finalForm);
        setItems(prev => [...prev, created]);
        notify('Item created!');
      }
      setItemModal({ open: false, editing: null });
    } catch (error) {
      const apiError = error as ApiError;
      notify(apiError.response?.data?.detail?.message || 'Save failed', false);
    } finally { setSaving(false); }
  };

  const removeItem = async (id: string) => {
    try {
      await deleteMenuItem(id);
      setItems(prev => prev.filter(i => i.id !== id));
      notify('Item deleted');
    } catch { notify('Delete failed', false); }
  };

  const handleToggle = async (item: MenuItem) => {
    try {
      const updated = await toggleMenuItem(item.id, !item.is_available);
      setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
    } catch { notify('Toggle failed', false); }
  };

  const handleToggleSpecial = async (item: MenuItem) => {
    try {
      const updated = await toggleTodaysSpecial(item.id, !item.is_todays_special, item.special_note);
      setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
      notify(updated.is_todays_special ? 'Marked as Today\'s Special!' : 'Removed from Today\'s Special');
    } catch { notify('Failed to update special', false); }
  };

  // ── Category CRUD ──
  const openCatModal = (cat?: Category) => {
    setCatForm(cat ? { ...cat } : EMPTY_CAT);
    setCatModal({ open: true, editing: cat || null });
  };

  const saveCat = async () => {
    if (!catForm.name_en) { notify('English name is required', false); return; }
    setSaving(true);
    try {
      if (catModal.editing) {
        const updated = await updateCategory(catModal.editing.id, { ...catForm, name_ne: catForm.name_ne || catForm.name_en });
        setCategories(prev => prev.map(c => c.id === updated.id ? updated : c));
        notify('Category updated!');
      } else {
        const payload = {
          name_en: catForm.name_en,
          name_ne: catForm.name_ne || catForm.name_en,
          sort_order: catForm.sort_order,
          is_active: catForm.is_active,
        };
        const created = await createCategory(payload);
        setCategories(prev => [...prev, created]);
        notify('Category created!');
      }
      setCatModal({ open: false, editing: null });
    } catch (error) {
      const apiError = error as ApiError;
      notify(apiError.response?.data?.detail?.message || 'Save failed', false);
    } finally { setSaving(false); }
  };

  const removeCat = async (id: string) => {
    try {
      await deleteCategory(id);
      setCategories(prev => prev.filter(c => c.id !== id));
      setFilterCat('all');
      notify('Category deleted');
    } catch { notify('Delete failed', false); }
  };

  // ── Drag & Drop ──
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setCategories((cats) => {
        const oldIndex = cats.findIndex((c) => c.id === active.id);
        const newIndex = cats.findIndex((c) => c.id === over.id);
        const newCats = arrayMove(cats, oldIndex, newIndex);
        
        // Update sort orders and sync with backend
        newCats.forEach((c, idx) => {
          const newOrder = idx + 1;
          if (c.sort_order !== newOrder) {
            c.sort_order = newOrder;
            updateCategory(c.id, { sort_order: newOrder }).catch(() => {});
          }
        });
        return newCats;
      });
    }
  };

  const visibleItems = filterCat === 'all' ? items : items.filter(i => i.category_id === filterCat);

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto pb-24 font-jakarta">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-[100] flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl text-white text-sm font-semibold transition-all ${toast.ok ? 'bg-forest' : 'bg-crimson'}`}>
          {toast.ok ? <Check size={16} /> : <X size={16} />} {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Cafe Menu</h1>
          <p className="text-ink-soft text-sm mt-1">Edit your cafe categories and items, upload photos</p>
        </div>
        <div className="flex items-center gap-2">
          {tab === 'items' ? (
            <>
              <button
                onClick={() => openItemModal()}
                className="flex items-center gap-2 bg-paper text-ink px-4 py-2.5 rounded-xl text-sm font-semibold border border-border hover:bg-paper-dark transition-colors shadow-sm"
              >
                <Plus size={16} /> Add Item
              </button>
              <button
                onClick={openSpecialItemModal}
                className="flex items-center gap-2 bg-saffron text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-saffron/90 transition-colors shadow-sm"
              >
                <Flame size={16} /> Add Special Item
              </button>
            </>
          ) : (
            <button
              onClick={() => openCatModal()}
              className="flex items-center gap-2 bg-saffron text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-saffron/90 transition-colors shadow-sm"
            >
              <Plus size={16} /> Add Category
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-paper-dark rounded-xl w-fit mb-6">
        {(['items', 'categories'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold capitalize transition-colors ${tab === t ? 'bg-paper text-ink shadow-sm' : 'text-ink-soft hover:text-ink'}`}>
            {t}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-ink-soft">Loading…</div>
      ) : tab === 'items' ? (
        <>
          {/* Category filter */}
          <div className="flex gap-2 flex-wrap mb-5">
            <button onClick={() => setFilterCat('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${filterCat === 'all' ? 'bg-saffron text-white' : 'bg-paper text-ink-soft border border-border hover:bg-paper-dark'}`}>
              All
            </button>
            {categories.map(c => (
              <button key={c.id} onClick={() => setFilterCat(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${filterCat === c.id ? 'bg-saffron text-white' : 'bg-paper text-ink-soft border border-border hover:bg-paper-dark'}`}>
                {c.name_en}
              </button>
            ))}
          </div>

          {/* Items Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleItems.map(item => (
              <div key={item.id} className="bg-paper rounded-2xl border border-border shadow-sm overflow-hidden flex flex-col">
                <div className="relative h-40 bg-paper-dark">
                  {item.image_url ? (
                    <Image src={item.image_url} alt={item.name_en} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-ink-soft text-xs">No image</div>
                  )}
                  <div className="absolute top-2 left-2 flex flex-col gap-1">
                    {item.is_featured && (
                      <span className="bg-saffron text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Star size={10} /> Featured
                      </span>
                    )}
                    {item.is_todays_special && (
                      <span className="bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Flame size={10} /> Special
                      </span>
                    )}
                  </div>
                  <span className={`absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full ${item.is_available ? 'bg-forest-light text-forest' : 'bg-crimson-light text-crimson'}`}>
                    {item.is_available ? 'Available' : 'Hidden'}
                  </span>
                </div>
                <div className="p-4 flex flex-col flex-1">
                  <h3 className="font-bold text-ink text-sm">{item.name_en}</h3>
                  <p className="text-xs text-ink-soft mt-1 line-clamp-2">{item.description_en || '—'}</p>
                  <div className="mt-auto pt-3 flex items-center justify-between">
                    <div className="flex flex-col">
                      {item.is_special_active && Number(item.effective_price ?? item.price) < Number(item.price) ? (
                        <>
                          <span className="font-bold text-forest">₨ {Number(item.effective_price).toLocaleString()}</span>
                          <span className="text-[11px] text-ink-soft line-through">₨ {Number(item.price).toLocaleString()}</span>
                        </>
                      ) : (
                        <span className="font-bold text-forest">₨ {Number(item.price).toLocaleString()}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => handleToggleSpecial(item)} title={item.is_todays_special ? 'Remove from Today\'s Special' : 'Mark as Today\'s Special'}
                        className={`p-1.5 rounded-lg transition-colors ${item.is_todays_special ? 'text-orange-500 bg-orange-50' : 'text-ink-soft hover:bg-paper-dark'}`}>
                        <Flame size={16} />
                      </button>
                      <button onClick={() => handleToggle(item)} title="Toggle availability"
                        className="p-1.5 rounded-lg hover:bg-paper-dark transition-colors text-ink-soft">
                        {item.is_available ? <ToggleRight size={18} className="text-forest" /> : <ToggleLeft size={18} />}
                      </button>
                      <button onClick={() => openItemModal(item)}
                        className="p-1.5 rounded-lg hover:bg-paper-dark transition-colors text-ink-soft">
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => setConfirmDelete({ kind: 'item', id: item.id, label: item.name_en })}
                        className="p-1.5 rounded-lg hover:bg-crimson-light transition-colors text-crimson">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {visibleItems.length === 0 && (
              <div className="col-span-3 text-center py-16 text-ink-soft text-sm">No items yet. Click &quot;Add Item&quot; to get started.</div>
            )}
          </div>
        </>
      ) : (
        /* Categories list */
        <div className="max-w-3xl flex flex-col gap-3">
          <p className="text-xs font-semibold text-ink-soft uppercase tracking-widest mb-2">Category Order</p>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={categories.map(c => c.id)} strategy={verticalListSortingStrategy}>
              {categories.map((cat, idx) => (
                <SortableCategoryItem key={cat.id} cat={cat} idx={idx} openCatModal={openCatModal} setConfirmDelete={setConfirmDelete} />
              ))}
            </SortableContext>
          </DndContext>
          {categories.length === 0 && (
            <div className="text-center py-16 text-ink-soft text-sm">No categories yet. Click &quot;Add Category&quot;.</div>
          )}
        </div>
      )}

      {/* ── Item Modal ────────────────────────────────────────── */}
      {itemModal.open && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setItemModal({ open: false, editing: null }); }}>
          <div className="bg-paper rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-paper z-10">
              <h2 className="font-bold text-ink text-lg">{itemModal.editing ? 'Edit Item' : itemDraftMode === 'special' ? 'New Special Item' : 'New Item'}</h2>
              <button onClick={() => setItemModal({ open: false, editing: null })} className="p-2 rounded-lg hover:bg-paper-dark">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              {/* Image upload */}
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-2">Photo</label>
                <div
                  onClick={() => fileRef.current?.click()}
                  className="w-full h-40 rounded-xl border-2 border-dashed border-border hover:border-forest cursor-pointer flex items-center justify-center overflow-hidden transition-colors relative group"
                >
                  {imgPreview ? (
                    <>
                      <Image src={imgPreview} alt="Selected menu item preview" fill sizes="100vw" unoptimized className="object-cover" />
                      <div className="absolute inset-0 bg-overlay opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Upload size={24} className="text-white" />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-ink-soft">
                      <Upload size={24} />
                      <span className="text-xs">Click to upload photo</span>
                    </div>
                  )}
                  {imgUploading && <div className="absolute inset-0 bg-white/80 flex items-center justify-center text-xs text-ink-soft">Uploading…</div>}
                </div>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
                {imgPreview && (
                  <button onClick={() => { setImgPreview(null); setImgFile(null); setItemForm(f => ({ ...f, image_url: null })); }}
                    className="mt-1.5 text-xs text-crimson hover:underline">Remove photo</button>
                )}
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Category *</label>
                <select value={itemForm.category_id} onChange={e => setItemForm(f => ({ ...f, category_id: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm">
                  <option value="">— Select —</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name_en}</option>)}
                </select>
              </div>

              {/* Name */}
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Name *</label>
                <input value={itemForm.name_en} onChange={e => setItemForm(f => ({ ...f, name_en: e.target.value }))}
                  placeholder="e.g. Everest Cappuccino"
                  className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Local / Nepali Item Name</label>
                <input value={itemForm.name_ne || ''} onChange={e => setItemForm(f => ({ ...f, name_ne: e.target.value }))}
                  placeholder="Defaults to English name"
                  className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Description</label>
                <textarea value={itemForm.description_en || ''} onChange={e => setItemForm(f => ({ ...f, description_en: e.target.value }))}
                  rows={2} placeholder="Short description…"
                  className="w-full px-3 py-2 rounded-xl border border-border focus:border-saffron outline-none text-sm resize-none" />
              </div>

              {/* Price & Prep time */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-soft mb-1">Price (₨) *</label>
                  <input type="number" min="0" step="0.01" value={itemForm.price}
                    onChange={e => setItemForm(f => ({ ...f, price: parseFloat(e.target.value) || 0 }))}
                    className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-soft mb-1">Prep Time (mins)</label>
                  <input type="number" min="0" max="240" value={itemForm.preparation_time_mins}
                    onChange={e => setItemForm(f => ({ ...f, preparation_time_mins: parseInt(e.target.value) || 0 }))}
                    className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
                </div>
              </div>

              {/* Toggles */}
              <div className="flex gap-6 flex-wrap">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={itemForm.is_available} onChange={e => setItemForm(f => ({ ...f, is_available: e.target.checked }))}
                    className="w-4 h-4 accent-saffron" />
                  <span className="text-sm font-medium text-ink">Available</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={itemForm.is_featured} onChange={e => setItemForm(f => ({ ...f, is_featured: e.target.checked }))}
                    className="w-4 h-4 accent-saffron" />
                  <span className="text-sm font-medium text-ink">Featured</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={!!itemForm.is_todays_special} onChange={e => setItemForm(f => ({ ...f, is_todays_special: e.target.checked }))}
                    className="w-4 h-4 accent-orange-500" />
                  <span className="text-sm font-medium text-ink flex items-center gap-1"><Flame size={14} className="text-orange-500" /> Today&apos;s Special</span>
                </label>
              </div>
              {itemForm.is_todays_special && (
                <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-3 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-ink-soft mb-1">Event name</label>
                      <input value={itemForm.special_event_name || ''} onChange={e => setItemForm(f => ({ ...f, special_event_name: e.target.value || null }))}
                        placeholder="e.g. Friday Combo"
                        className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink-soft mb-1">Special Note</label>
                      <input value={itemForm.special_note || ''} onChange={e => setItemForm(f => ({ ...f, special_note: e.target.value || null }))}
                        placeholder="Chef's recommendation"
                        className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-ink-soft mb-1">Discount type</label>
                      <select value={itemForm.special_discount_type || ''} onChange={e => setItemForm(f => ({ ...f, special_discount_type: (e.target.value || null) as MenuItem['special_discount_type'] }))}
                        className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm bg-paper">
                        <option value="">No discount</option>
                        <option value="percentage">Percentage</option>
                        <option value="flat">Flat amount</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink-soft mb-1">Discount value</label>
                      <input type="number" min="0" step="0.01" value={itemForm.special_discount_value ?? ''}
                        onChange={e => setItemForm(f => ({ ...f, special_discount_value: e.target.value === '' ? null : Number(e.target.value) }))}
                        placeholder={itemForm.special_discount_type === 'percentage' ? '10' : '100'}
                        className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-ink-soft mb-1">Starts</label>
                      <input type="datetime-local" value={toDateTimeLocal(itemForm.special_starts_at)}
                        onChange={e => setItemForm(f => ({ ...f, special_starts_at: fromDateTimeLocal(e.target.value) }))}
                        className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink-soft mb-1">Ends</label>
                      <input type="datetime-local" value={toDateTimeLocal(itemForm.special_ends_at)}
                        onChange={e => setItemForm(f => ({ ...f, special_ends_at: fromDateTimeLocal(e.target.value) }))}
                        className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
                    </div>
                  </div>
                  <p className="text-[11px] text-ink-soft">Leave dates empty for an always-on special, or set a weekly/event window.</p>
                </div>
              )}

              {/* Actions */}
              <div className="sticky bottom-0 -mx-5 -mb-5 px-5 py-4 bg-paper border-t border-border flex gap-3">
                <button onClick={() => setItemModal({ open: false, editing: null })}
                  className="flex-1 h-11 rounded-xl border border-border text-ink-soft text-sm font-semibold hover:bg-paper-dark transition-colors">
                  Cancel
                </button>
                <button onClick={saveItem} disabled={saving || imgUploading}
                  className="flex-1 h-11 rounded-xl bg-saffron text-white text-sm font-semibold hover:bg-saffron/90 transition-colors disabled:opacity-60">
                  {saving ? 'Saving…' : itemModal.editing ? 'Update Item' : itemDraftMode === 'special' ? 'Create Special Item' : 'Create Item'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Category Modal ────────────────────────────────────── */}
      {catModal.open && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setCatModal({ open: false, editing: null }); }}>
          <div className="bg-paper rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-bold text-ink text-lg">{catModal.editing ? 'Edit Category' : 'New Category'}</h2>
              <button onClick={() => setCatModal({ open: false, editing: null })} className="p-2 rounded-lg hover:bg-paper-dark">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Name *</label>
                <input value={catForm.name_en} onChange={e => setCatForm(f => ({ ...f, name_en: e.target.value }))}
                  placeholder="e.g. Hot Beverages"
                  className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Local / Nepali Name</label>
                <input value={catForm.name_ne || ''} onChange={e => setCatForm(f => ({ ...f, name_ne: e.target.value }))}
                  placeholder="Defaults to English name"
                  className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Sort Order</label>
                <input type="number" min="0" max="9999" value={catForm.sort_order}
                  onChange={e => setCatForm(f => ({ ...f, sort_order: parseInt(e.target.value) || 0 }))}
                  className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={catForm.is_active} onChange={e => setCatForm(f => ({ ...f, is_active: e.target.checked }))}
                  className="w-4 h-4 accent-saffron" />
                <span className="text-sm font-medium text-ink">Active</span>
              </label>
              <div className="flex gap-3 pt-1">
                <button onClick={() => setCatModal({ open: false, editing: null })}
                  className="flex-1 h-11 rounded-xl border border-border text-ink-soft text-sm font-semibold hover:bg-paper-dark transition-colors">
                  Cancel
                </button>
                <button onClick={saveCat} disabled={saving}
                  className="flex-1 h-11 rounded-xl bg-saffron text-white text-sm font-semibold hover:bg-saffron/90 transition-colors disabled:opacity-60">
                  {saving ? 'Saving…' : catModal.editing ? 'Update' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[70] bg-overlay flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setConfirmDelete(null); }}>
          <div className="bg-paper rounded-2xl shadow-2xl w-full max-w-sm border border-border p-5">
            <h2 className="font-bold text-ink text-lg">Delete {confirmDelete.kind === 'item' ? 'item' : 'category'}?</h2>
            <p className="mt-2 text-sm text-ink-soft">
              {confirmDelete.kind === 'item'
                ? `This will remove "${confirmDelete.label}" from the customer menu.`
                : `This will remove "${confirmDelete.label}". Items in this category may become uncategorized.`}
            </p>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setConfirmDelete(null)} className="flex-1 h-11 rounded-xl border border-border text-ink-soft text-sm font-semibold hover:bg-paper-dark transition-colors">
                Cancel
              </button>
              <button
                onClick={async () => {
                  const pending = confirmDelete;
                  setConfirmDelete(null);
                  if (pending.kind === 'item') await removeItem(pending.id);
                  else await removeCat(pending.id);
                }}
                className="flex-1 h-11 rounded-xl bg-crimson text-white text-sm font-semibold hover:bg-crimson/90 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
