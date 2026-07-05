'use client';

import { useEffect, useState } from 'react';
import { Loader2, Package, Pencil, Plus, X, AlertTriangle, ClipboardList } from 'lucide-react';
import { Toast, type ToastType } from '@/components/shared';
import { createInventory, listInventory, updateInventory, updateInventoryStock, type InventoryItem } from '@/lib/services/inventoryService';
import { getInventoryConsumptionReport, getRestockAlerts, type InventoryConsumptionRow, type RestockAlertRow } from '@/lib/services/reportService';
import FeatureGate from '@/components/shared/FeatureGate';

function amount(value: number | string): number { return Number(value || 0); }

function InventoryContent() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [consumption, setConsumption] = useState<InventoryConsumptionRow[]>([]);
  const [restockAlerts, setRestockAlerts] = useState<RestockAlertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [form, setForm] = useState({ name: '', unit: 'kg', current_stock: '0', min_threshold: '0', cost_per_unit: '0' });

  const load = () => {
    setLoading(true);
    Promise.all([
      listInventory(),
      getInventoryConsumptionReport().catch(() => []),
      getRestockAlerts().catch(() => []),
    ])
      .then(([inventoryRows, consumptionRows, restockRows]) => {
        setItems(inventoryRows);
        setConsumption(consumptionRows);
        setRestockAlerts(restockRows);
      })
      .catch(() => setToast({ msg: 'Could not load inventory.', type: 'error' }))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const resetForm = () => {
    setEditingId(null); setShowForm(false);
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
      setItems((c) => editingId ? c.map((i) => i.id === row.id ? row : i) : [row, ...c]);
      setToast({ msg: editingId ? 'Item updated.' : 'Item added.', type: 'success' });
      resetForm();
      load();
    } catch {
      setToast({ msg: 'Could not save item.', type: 'error' });
    } finally { setSaving(false); }
  };

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.id); setShowForm(true);
    setForm({
      name: item.name, unit: item.unit,
      current_stock: String(item.current_stock),
      min_threshold: String(item.min_threshold),
      cost_per_unit: String(item.cost_per_unit),
    });
  };

  const adjustStock = async (item: InventoryItem, delta: number) => {
    const nextStock = Math.max(0, amount(item.current_stock) + delta);
    try {
      const row = await updateInventoryStock(item.id, nextStock);
      setItems((c) => c.map((e) => e.id === row.id ? row : e));
      load();
    } catch { setToast({ msg: 'Could not update stock.', type: 'error' }); }
  };

  const lowItems = items.filter((i) => amount(i.current_stock) <= amount(i.min_threshold));

  return (
    <div className="p-4 md:p-8 flex flex-col gap-5 w-full max-w-7xl mx-auto pb-20 font-jakarta">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center"><Package size={19} className="text-blue-600" /></div>
          <div>
            <h1 className="text-2xl font-bold text-ink font-fraunces">Inventory</h1>
            <p className="text-sm text-ink-soft mt-0.5">Track stock, low inventory risk, and item-level consumption.</p>
          </div>
        </div>
        <button onClick={() => { setShowForm(!showForm); if (showForm) resetForm(); }} className="h-10 px-4 rounded-xl bg-saffron text-white text-sm font-bold flex items-center gap-2 hover:bg-saffron-dark transition-colors shadow-sm shrink-0">
          {showForm ? <X size={15} /> : <Plus size={15} />}
          {showForm ? 'Cancel' : 'Add Item'}
        </button>
      </div>

      {!loading && lowItems.length > 0 && (
        <div className="rounded-2xl border border-crimson/20 bg-crimson/5 px-5 py-3.5 flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-crimson shrink-0" />
          <p className="text-sm font-semibold text-ink"><span className="text-crimson">{lowItems.length} item{lowItems.length > 1 ? 's' : ''}</span> below minimum threshold: {lowItems.map((i) => i.name).join(', ')}</p>
        </div>
      )}

      {!loading && restockAlerts.length > 0 && (
        <div className="bg-paper rounded-2xl border border-border shadow-card p-5">
          <div className="flex items-center gap-2 mb-4"><AlertTriangle size={16} className="text-crimson" /><h2 className="font-semibold text-ink">Suggested Restock Actions</h2></div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {restockAlerts.map((alert) => (
              <div key={alert.inventory_id} className="rounded-2xl border border-border bg-paper-dark p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{alert.name}</p>
                    <p className="text-xs text-ink-soft mt-1">{alert.suggested_action}</p>
                  </div>
                  <span className={`text-[10px] font-bold uppercase rounded-full px-2 py-0.5 ${alert.severity === 'critical' ? 'bg-crimson/10 text-crimson' : 'bg-turmeric/10 text-turmeric'}`}>{alert.severity}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-ink-soft">Stock {alert.current_stock} / Min {alert.min_threshold} {alert.unit}</span>
                  <span className="font-bold text-forest">+{alert.suggested_restock} {alert.unit}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showForm && (
        <div className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden animate-in slide-in-from-top-2 fade-in duration-200">
          <div className="px-5 py-4 border-b border-border"><h2 className="font-semibold text-ink text-sm">{editingId ? 'Edit Item' : 'Add New Item'}</h2></div>
          <div className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Item Name *</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Arabica Coffee Beans" className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Unit</label>
                <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="kg / L / pcs" className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Stock</label>
                <input type="number" min={0} step="0.01" value={form.current_stock} onChange={(e) => setForm({ ...form, current_stock: e.target.value })} className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Min Threshold</label>
                <input type="number" min={0} step="0.01" value={form.min_threshold} onChange={(e) => setForm({ ...form, min_threshold: e.target.value })} className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-4">
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Cost / Unit (Rs)</label>
                <input type="number" min={0} step="0.01" value={form.cost_per_unit} onChange={(e) => setForm({ ...form, cost_per_unit: e.target.value })} className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors" />
              </div>
            </div>
            <button onClick={saveItem} disabled={saving || !form.name.trim()} className="h-11 px-6 rounded-xl bg-saffron text-white text-sm font-semibold flex items-center gap-2 hover:bg-saffron-dark transition-colors disabled:opacity-60">
              {saving ? <Loader2 size={15} className="animate-spin" /> : null}
              {saving ? 'Saving...' : editingId ? 'Update Item' : 'Add Item'}
            </button>
          </div>
        </div>
      )}

      {consumption.length > 0 && (
        <div className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center gap-2"><ClipboardList size={16} className="text-saffron" /><span className="font-semibold text-ink text-sm">Menu Item Consumption</span></div>
          <div className="divide-y divide-border">
            {consumption.slice(0, 8).map((row) => (
              <div key={row.menu_item_id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">{row.name_en}</p>
                  <p className="text-xs text-ink-soft mt-1">Estimated units consumed: {row.estimated_units_consumed}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-saffron">Rs. {row.estimated_revenue.toLocaleString()}</p>
                  <p className="text-xs text-ink-soft">{row.quantity_sold} sold</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between"><span className="font-semibold text-ink text-sm">Stock Overview</span><span className="text-[11px] font-bold text-ink-soft/60 uppercase tracking-widest">{items.length} items</span></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-paper-dark border-b border-border"><tr>{['Item', 'Stock Level', 'Min Threshold', 'Unit Cost', 'Status', 'Adjust', ''].map((h) => <th key={h} className="px-4 py-3 text-[10px] font-bold text-ink-soft uppercase tracking-wider text-left">{h}</th>)}</tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={7} className="p-10 text-center text-ink-soft"><Loader2 size={18} className="animate-spin inline mr-2 text-saffron" /> Loading...</td></tr> : items.length === 0 ? <tr><td colSpan={7} className="p-10 text-center"><Package size={28} className="mx-auto mb-3 text-ink-soft/30" /><p className="font-semibold text-ink">No inventory items yet</p><p className="text-sm text-ink-soft mt-1">Add your first item to start tracking stock.</p></td></tr> : items.map((item) => {
                const isLow = amount(item.current_stock) <= amount(item.min_threshold);
                return (
                  <tr key={item.id} className="border-b border-border last:border-0 hover:bg-paper-dark/40 transition-colors">
                    <td className="px-4 py-3 font-semibold text-ink">{item.name}</td>
                    <td className={`px-4 py-3 font-bold ${isLow ? 'text-crimson' : 'text-ink'}`}>{amount(item.current_stock).toLocaleString()} {item.unit}</td>
                    <td className="px-4 py-3 text-ink-soft">{amount(item.min_threshold).toLocaleString()} {item.unit}</td>
                    <td className="px-4 py-3 text-ink-soft">Rs. {amount(item.cost_per_unit).toLocaleString()}</td>
                    <td className="px-4 py-3"><span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${isLow ? 'bg-crimson/10 text-crimson' : 'bg-forest/10 text-forest'}`}>{isLow ? 'Low' : 'Good'}</span></td>
                    <td className="px-4 py-3"><div className="flex gap-1.5"><button onClick={() => adjustStock(item, -1)} className="w-8 h-8 rounded-lg border border-border font-bold text-ink-soft hover:bg-crimson/10 hover:text-crimson hover:border-crimson/30 transition-colors">-</button><button onClick={() => adjustStock(item, 1)} className="w-8 h-8 rounded-lg border border-border font-bold text-ink-soft hover:bg-forest/10 hover:text-forest hover:border-forest/30 transition-colors">+</button></div></td>
                    <td className="px-4 py-3"><button onClick={() => startEdit(item)} className="p-1.5 rounded-lg text-ink-soft hover:text-saffron hover:bg-saffron/10 transition-colors"><Pencil size={15} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}

export default function OwnerInventoryPage() {
  return (
    <FeatureGate feature="inventory">
      <InventoryContent />
    </FeatureGate>
  );
}
