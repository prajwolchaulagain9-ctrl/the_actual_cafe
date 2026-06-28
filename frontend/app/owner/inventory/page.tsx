'use client';

import { useEffect, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { Toast, type ToastType } from '@/components/shared';
import { createInventory, listInventory, updateInventory, updateInventoryStock, type InventoryItem } from '@/lib/services/inventoryService';

function amount(value: number | string): number {
  return Number(value || 0);
}

export default function OwnerInventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [form, setForm] = useState({ name: '', unit: 'kg', current_stock: '0', min_threshold: '0', cost_per_unit: '0' });

  const load = () => {
    setLoading(true);
    listInventory()
      .then(setItems)
      .catch(() => setToast({ msg: 'Could not load inventory.', type: 'error' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({ name: '', unit: 'kg', current_stock: '0', min_threshold: '0', cost_per_unit: '0' });
  };

  const saveItem = async () => {
    if (!form.name.trim() || saving) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      unit: form.unit.trim() || 'unit',
      current_stock: Number(form.current_stock || 0),
      min_threshold: Number(form.min_threshold || 0),
      cost_per_unit: Number(form.cost_per_unit || 0),
    };
    try {
      const row = editingId ? await updateInventory(editingId, payload) : await createInventory(payload);
      setItems((current) => editingId ? current.map((item) => item.id === row.id ? row : item) : [row, ...current]);
      setToast({ msg: editingId ? 'Inventory item updated.' : 'Inventory item added.', type: 'success' });
      resetForm();
    } catch {
      setToast({ msg: 'Could not save inventory item.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      unit: item.unit,
      current_stock: String(item.current_stock),
      min_threshold: String(item.min_threshold),
      cost_per_unit: String(item.cost_per_unit),
    });
  };

  const adjustStock = async (item: InventoryItem, delta: number) => {
    const nextStock = Math.max(0, amount(item.current_stock) + delta);
    try {
      const row = await updateInventoryStock(item.id, nextStock);
      setItems((current) => current.map((existing) => existing.id === row.id ? row : existing));
    } catch {
      setToast({ msg: 'Could not update stock.', type: 'error' });
    }
  };

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 w-full max-w-7xl mx-auto pb-20">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Cafe Inventory</h1>
          <p className="text-sm text-ink-soft mt-1">Manage stock levels for your assigned cafe.</p>
        </div>
      </div>

      <div className="bg-paper rounded-2xl border border-border shadow-card p-4">
        <h2 className="font-semibold text-ink mb-3 flex items-center gap-2"><Plus size={18} /> {editingId ? 'Edit item' : 'Add item'}</h2>
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Item name" className="h-11 rounded-2xl border border-border px-3 outline-none focus:border-saffron md:col-span-2" />
          <input value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} placeholder="Unit" className="h-11 rounded-2xl border border-border px-3 outline-none focus:border-saffron" />
          <input type="number" min={0} step="0.01" value={form.current_stock} onChange={(event) => setForm({ ...form, current_stock: event.target.value })} placeholder="Stock" className="h-11 rounded-2xl border border-border px-3 outline-none focus:border-saffron" />
          <input type="number" min={0} step="0.01" value={form.min_threshold} onChange={(event) => setForm({ ...form, min_threshold: event.target.value })} placeholder="Min" className="h-11 rounded-2xl border border-border px-3 outline-none focus:border-saffron" />
          <input type="number" min={0} step="0.01" value={form.cost_per_unit} onChange={(event) => setForm({ ...form, cost_per_unit: event.target.value })} placeholder="Cost" className="h-11 rounded-2xl border border-border px-3 outline-none focus:border-saffron" />
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={saveItem} disabled={saving || !form.name.trim()} className="h-11 px-4 rounded-2xl bg-saffron text-white font-semibold hover:bg-saffron/90 transition-colors disabled:opacity-60">
            {saving ? 'Saving...' : editingId ? 'Update item' : 'Add item'}
          </button>
          {editingId && <button onClick={resetForm} className="min-h-11 px-4 rounded-2xl border border-border font-semibold">Cancel</button>}
        </div>
      </div>

      <div className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden overflow-x-auto">
        <table className="w-full text-left min-w-[680px]">
          <thead className="bg-paper border-b border-border text-sm text-ink-soft">
            <tr>
              <th className="p-4 font-semibold">Item Name</th>
              <th className="p-4 font-semibold">Stock Level</th>
              <th className="p-4 font-semibold">Min Threshold</th>
              <th className="p-4 font-semibold">Unit Cost</th>
              <th className="p-4 font-semibold">Status</th>
              <th className="p-4 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-ink-soft">
                  <Loader2 size={18} className="animate-spin inline mr-2" /> Loading inventory...
                </td>
              </tr>
            ) : items.length ? items.map((item) => {
              const isLow = amount(item.current_stock) <= amount(item.min_threshold);
              return (
                <tr key={item.id} className="border-b border-border last:border-0 hover:bg-paper-dark transition-colors">
                  <td className="p-4 font-semibold text-ink">{item.name}</td>
                  <td className="p-4 text-ink font-medium">{amount(item.current_stock).toLocaleString()} {item.unit}</td>
                  <td className="p-4 text-ink-soft">{amount(item.min_threshold).toLocaleString()} {item.unit}</td>
                  <td className="p-4 text-ink-soft">Rs {amount(item.cost_per_unit).toLocaleString()}</td>
                  <td className="p-4">
                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${isLow ? 'bg-crimson-light text-crimson' : 'bg-forest-light text-forest'}`}>
                      {isLow ? 'Low' : 'Good'}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex gap-2">
                      <button onClick={() => adjustStock(item, -1)} className="min-h-9 min-w-9 rounded-2xl border border-border font-bold">-</button>
                      <button onClick={() => adjustStock(item, 1)} className="min-h-9 min-w-9 rounded-2xl border border-border font-bold">+</button>
                      <button onClick={() => startEdit(item)} className="min-h-9 px-3 rounded-2xl bg-paper-dark font-semibold">Edit</button>
                    </div>
                  </td>
                </tr>
              );
            }) : (
              <tr>
                <td colSpan={6} className="p-8 text-center text-ink-soft">No inventory rows have been added yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
