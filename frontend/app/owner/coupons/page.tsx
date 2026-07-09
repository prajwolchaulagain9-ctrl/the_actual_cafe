'use client';

import { useEffect, useState } from 'react';
import { Loader2, Plus, Ticket, Trash2 } from 'lucide-react';
import {
  createDiscount, deleteDiscount, listDiscounts, updateDiscount,
  type Discount, type DiscountPayload,
} from '@/lib/services/discountService';
import FeatureGate from '@/components/shared/FeatureGate';
import { Toast, ConfirmSheet, type ToastType } from '@/components/shared';

function todayLocal(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

const EMPTY: DiscountPayload = {
  code: '', type: 'percentage', value: 10,
  min_order: 0, max_uses: null,
  valid_from: todayLocal(), valid_to: todayLocal(90), is_active: true,
};

function CouponsContent() {
  const [coupons, setCoupons] = useState<Discount[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Discount | null>(null);
  const notify = (msg: string, type: ToastType) => setToast({ msg, type });
  const [form, setForm] = useState<DiscountPayload>(EMPTY);

  const load = () => {
    setLoading(true);
    listDiscounts()
      .then((data) => { setCoupons(data); setLoadError(null); })
      .catch(() => setLoadError('Could not load coupons. Please try again.'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true); setError(null);
    try {
      await createDiscount({
        ...form,
        code: form.code.trim().toUpperCase(),
        valid_from: new Date(form.valid_from).toISOString(),
        valid_to: new Date(form.valid_to).toISOString(),
        max_uses: form.max_uses ? Number(form.max_uses) : null,
      });
      notify('Coupon created.', 'success');
      setForm(EMPTY); load();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(detail || 'Could not create coupon.');
    } finally { setSaving(false); }
  };

  const toggle = async (coupon: Discount) => {
    try {
      await updateDiscount(coupon.id, { is_active: !coupon.is_active });
      notify(`Coupon ${coupon.is_active ? 'disabled' : 'enabled'}.`, 'success');
      load();
    } catch {
      notify('Could not update coupon. Please try again.', 'error');
    }
  };

  const remove = (coupon: Discount) => setPendingDelete(coupon);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const coupon = pendingDelete;
    setPendingDelete(null);
    try {
      await deleteDiscount(coupon.id);
      notify(`Coupon ${coupon.code} deleted.`, 'success');
      load();
    } catch {
      notify('Could not delete coupon. Please try again.', 'error');
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto w-full pb-20 font-jakarta">
      {/* Header */}
      <div className="flex items-center gap-3 mb-7">
        <div className="w-10 h-10 rounded-xl bg-saffron-light flex items-center justify-center">
          <Ticket size={19} className="text-saffron" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Coupons & Discounts</h1>
          <p className="text-sm text-ink-soft mt-0.5">Create promo codes customers can apply at checkout.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5">
        {/* Create form */}
        <form onSubmit={submit} className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden h-fit">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="font-semibold text-ink text-sm flex items-center gap-2"><Plus size={15} /> New Coupon</h2>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Code *</label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="WELCOME10"
                className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm uppercase bg-paper text-ink transition-colors"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value as DiscountPayload['type'] })}
                  className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors"
                >
                  <option value="percentage">Percentage %</option>
                  <option value="flat">Flat Rs.</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Value *</label>
                <input
                  type="number" min={0.01} step="0.01" value={form.value}
                  onChange={(e) => setForm({ ...form, value: Number(e.target.value) })}
                  className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Min Order (Rs)</label>
                <input
                  type="number" min={0} step="0.01" value={form.min_order}
                  onChange={(e) => setForm({ ...form, min_order: Number(e.target.value) })}
                  className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Max Uses</label>
                <input
                  type="number" min={1} value={form.max_uses ?? ''}
                  onChange={(e) => setForm({ ...form, max_uses: e.target.value ? Number(e.target.value) : null })}
                  placeholder="∞"
                  className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Valid From *</label>
                <input
                  type="date" value={form.valid_from}
                  onChange={(e) => setForm({ ...form, valid_from: e.target.value })}
                  className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Valid To *</label>
                <input
                  type="date" value={form.valid_to}
                  onChange={(e) => setForm({ ...form, valid_to: e.target.value })}
                  className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron text-sm bg-paper text-ink transition-colors"
                  required
                />
              </div>
            </div>
            {/* Live Preview */}
            <div className="mt-4 rounded-xl border border-saffron/30 bg-saffron/5 p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-saffron mb-2">Live Preview</p>
              <div className="flex justify-between items-center bg-paper rounded-lg p-3 border border-border">
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-ink">Order Subtotal</span>
                  <span className="text-xs text-ink-soft">Rs. 1,000</span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-sm font-bold text-crimson">
                    - Rs. {form.type === 'percentage' ? ((1000 * (form.value || 0)) / 100).toFixed(2) : (form.value || 0).toFixed(2)}
                  </span>
                  <span className="text-xs font-mono font-bold bg-paper-dark px-1.5 py-0.5 rounded text-ink-soft mt-1">
                    {form.code || 'CODE'}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-ink-soft mt-2 text-center">
                New Total: <span className="font-bold text-ink">Rs. {form.type === 'percentage' ? Math.max(0, 1000 - ((1000 * (form.value || 0)) / 100)).toFixed(2) : Math.max(0, 1000 - (form.value || 0)).toFixed(2)}</span>
              </p>
            </div>

            {error && <p className="text-sm text-crimson mt-2">{error}</p>}
            <button
              disabled={saving}
              className="mt-2 h-11 w-full rounded-xl bg-saffron text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-saffron-dark transition-colors disabled:opacity-60"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              {saving ? 'Creating…' : 'Create Coupon'}
            </button>
          </div>
        </form>

        {/* Coupons list */}
        <div className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <span className="font-semibold text-ink text-sm">Active Coupons</span>
            <span className="text-[11px] font-bold text-ink-soft/60 uppercase tracking-widest">{coupons.length} total</span>
          </div>
          {loadError ? (
            <div className="p-10 text-center">
              <p className="text-sm text-crimson mb-3">{loadError}</p>
              <button onClick={load} className="h-9 px-4 rounded-xl bg-saffron text-white text-sm font-semibold hover:bg-saffron-dark transition-colors">Retry</button>
            </div>
          ) : loading ? (
            <div className="p-10 flex items-center justify-center text-ink-soft">
              <Loader2 size={20} className="animate-spin text-saffron mr-2" /> Loading…
            </div>
          ) : coupons.length === 0 ? (
            <div className="p-12 text-center">
              <Ticket size={28} className="mx-auto mb-3 text-ink-soft/30" />
              <p className="font-semibold text-ink">No coupons yet</p>
              <p className="text-sm text-ink-soft mt-1">Create your first coupon on the left.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[600px]">
                <thead className="bg-paper-dark border-b border-border">
                  <tr>
                    {['Code', 'Discount', 'Min Order', 'Uses', 'Expires', 'Status', ''].map((h) => (
                      <th key={h} className={`px-4 py-3 text-[10px] font-bold text-ink-soft uppercase tracking-wider ${h === '' || h === 'Status' || h === 'Uses' ? 'text-right' : 'text-left'}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((c) => (
                    <tr key={c.id} className="border-b border-border last:border-0 hover:bg-paper-dark/40 transition-colors">
                      <td className="px-4 py-3 font-bold text-ink font-mono tracking-wide">{c.code}</td>
                      <td className="px-4 py-3 text-ink font-semibold">
                        {c.type === 'percentage' ? `${Number(c.value)}% off` : `Rs. ${Number(c.value)} off`}
                      </td>
                      <td className="px-4 py-3 text-ink-soft">Rs. {Number(c.min_order)}</td>
                      <td className="px-4 py-3 text-right text-ink-soft">
                        {c.uses_count}{c.max_uses ? ` / ${c.max_uses}` : ''}
                      </td>
                      <td className="px-4 py-3 text-ink-soft">
                        {new Date(c.valid_to).toLocaleDateString('en-NP', { day: 'numeric', month: 'short', year: '2-digit' })}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => toggle(c)}
                          className={`h-7 px-2.5 rounded-full text-[10px] font-bold uppercase tracking-wide transition-colors ${
                            c.is_active ? 'bg-forest/10 text-forest hover:bg-forest/20' : 'bg-crimson/10 text-crimson hover:bg-crimson/20'
                          }`}
                        >
                          {c.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => remove(c)}
                          aria-label={`Delete ${c.code}`}
                          className="p-1.5 rounded-lg text-ink-soft hover:text-crimson hover:bg-crimson/10 transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {pendingDelete && (
        <ConfirmSheet
          isOpen={!!pendingDelete}
          onClose={() => setPendingDelete(null)}
          title="Delete coupon"
          description={`Delete coupon ${pendingDelete.code}? This cannot be undone.`}
          dangerActionLabel="Delete coupon"
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}

export default function OwnerCouponsPage() {
  return (
    <FeatureGate feature="coupons">
      <CouponsContent />
    </FeatureGate>
  );
}
