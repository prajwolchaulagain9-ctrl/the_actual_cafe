'use client';

import { useEffect, useState } from 'react';
import { Loader2, Save, Copy, RefreshCw } from 'lucide-react';
import { getCafeProfile, updateCafeProfile, getWaiterCode, updateWaiterCode, regenerateWaiterCode, type CafeProfilePayload } from '@/lib/services/cafeService';
import api from '@/lib/api';
import { ImageUploadField, Input, Textarea, Button } from '@/components/shared';

export default function AdminCafeProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState<CafeProfilePayload>({ name: '', address: '', phone: '', email: '', description: '' });
  const [waiterCode, setWaiterCode] = useState('');
  const [codeDraft, setCodeDraft] = useState('');
  const [codeMessage, setCodeMessage] = useState('');
  const [devices, setDevices] = useState<Array<{id:string;device_id:string;label:string|null;platform:string|null;last_seen_at:string;revoked_at:string|null;user:{name:string;staff_id:string|null}}>>([]);

  useEffect(() => {
    Promise.all([getCafeProfile(), getWaiterCode(), api.get('/staff/devices')])
      .then(([profile, codeData, deviceData]) => {
        setDevices(deviceData.data.devices || []);
        setWaiterCode(codeData.code); setCodeDraft(codeData.code);
        setForm({
          name: profile.name || '', address: profile.address || '', phone: profile.phone || '', email: profile.email || '', description: profile.description || '',
          image_url: profile.image_url || undefined, image_public_id: profile.image_public_id || undefined, logo_url: profile.logo_url || undefined,
        });
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const updated = await updateCafeProfile(form);
      setSaved(true);
      setForm((prev) => ({ ...prev, image_url: updated.image_url || undefined }));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen p-8 flex items-center justify-center text-ink-soft">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading cafe profile...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto w-full pb-20 font-jakarta">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink font-fraunces">Cafe Profile</h1>
        <p className="text-sm text-ink-soft mt-1">Update your cafe&apos;s name, contact details, and branding.</p>
      </div>
      <form onSubmit={submit} className="bg-paper border border-border rounded-2xl p-5 md:p-6">
        <section className="mb-6 rounded-xl border border-border bg-paper-dark p-4">
          <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-ink">Waiter app café code</h2><p className="text-sm text-ink-soft mt-1">Share this code with floor staff. Changing it only affects future device setup.</p></div><span className="rounded-full bg-forest-light px-2 py-1 text-xs font-semibold text-forest">Active</span></div>
          <div className="mt-3 flex flex-col sm:flex-row gap-2"><Input aria-label="Waiter café code" value={codeDraft} onChange={e => setCodeDraft(e.target.value)} /><Button type="button" variant="outline" onClick={async () => { try { const r = await updateWaiterCode(codeDraft); setWaiterCode(r.code); setCodeDraft(r.code); setCodeMessage('Saved'); } catch { setCodeMessage('Code is invalid or already in use.'); } }}>Save code</Button><Button type="button" variant="ghost" onClick={async () => { const r = await regenerateWaiterCode(); setWaiterCode(r.code); setCodeDraft(r.code); }} leftIcon={<RefreshCw size={16} />}>Regenerate</Button><Button type="button" variant="ghost" onClick={() => navigator.clipboard?.writeText(waiterCode)} leftIcon={<Copy size={16} />}>Copy</Button></div>
          {codeMessage && <p className="mt-2 text-sm text-ink-soft">{codeMessage}</p>}
          <div className="mt-4 rounded-xl bg-paper border border-border p-4 print:border-2 print:border-black"><p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Staff onboarding card</p><h3 className="mt-2 text-xl font-bold text-ink">{form.name || 'Your café'}</h3><p className="mt-1 text-sm text-ink-soft">Install SwadLink Waiter, then enter:</p><p className="mt-3 font-mono text-2xl font-bold tracking-wider text-forest">{waiterCode}</p><p className="mt-2 text-xs text-ink-soft">Your manager will provide your Staff ID and temporary password.</p></div>
          <Button type="button" variant="ghost" className="mt-2" onClick={() => window.print()}>Download / print onboarding card</Button>
        </section>
        <section className="mb-6 rounded-xl border border-border p-4"><h2 className="font-semibold text-ink">Registered waiter devices</h2><p className="text-sm text-ink-soft mt-1">Revoking a lost phone invalidates only that mobile session and removes its push token.</p><div className="mt-3 divide-y divide-border">{devices.length===0?<p className="py-3 text-sm text-ink-soft">No mobile devices registered yet.</p>:devices.map(device=><div key={device.id} className="py-3 flex items-center justify-between gap-3"><div><p className="font-semibold text-ink">{device.label || device.device_id}</p><p className="text-xs text-ink-soft">{device.user.name} · {device.platform || 'mobile'} · {new Date(device.last_seen_at).toLocaleString()}</p></div><Button type="button" variant="crimson" disabled={!!device.revoked_at} onClick={async()=>{await api.post(`/staff/devices/${device.id}/revoke`);setDevices(prev=>prev.map(d=>d.id===device.id?{...d,revoked_at:new Date().toISOString()}:d));}}>{device.revoked_at?'Revoked':'Revoke'}</Button></div>)}</div></section>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block text-sm font-semibold text-ink">
            Cafe name
            <Input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1" required />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Phone
            <Input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1" />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Email
            <Input type="email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1" />
          </label>
        </div>
        <label className="block mt-4 text-sm font-semibold text-ink">
          Address
          <Input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1" />
        </label>
        <label className="block mt-4 text-sm font-semibold text-ink">
          Description
          <Textarea value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 min-h-24" />
        </label>
        <div className="mt-4">
          <ImageUploadField
            label="Cafe image"
            value={form.image_url || null}
            onChange={(url) => setForm({ ...form, image_url: url || undefined })}
            previewAlt={form.name || 'Cafe image'}
          />
        </div>
        <div className="mt-6 flex items-center gap-3">
          <Button type="submit" variant="forest" size="lg" loading={saving} leftIcon={<Save size={18} />}>
            Save profile
          </Button>
          {saved && <span className="text-sm font-semibold text-forest">Saved.</span>}
        </div>
      </form>
    </div>
  );
}
