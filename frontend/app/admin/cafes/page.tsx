'use client';

import { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { getCafeProfile, updateCafeProfile, type CafeProfile, type CafeProfilePayload } from '@/lib/services/cafeService';
import { ImageUploadField } from '@/components/shared';

export default function AdminCafeProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState<CafeProfilePayload>({ name: '', name_ne: '', address: '', phone: '', email: '', description: '' });

  useEffect(() => {
    getCafeProfile()
      .then((profile: CafeProfile) => {
        setForm({
          name: profile.name || '',
          name_ne: profile.name_ne || '',
          address: profile.address || '',
          phone: profile.phone || '',
          email: profile.email || '',
          description: profile.description || '',
          image_url: profile.image_url || undefined,
          image_public_id: profile.image_public_id || undefined,
          logo_url: profile.logo_url || undefined,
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
      <form onSubmit={submit} className="bg-white border border-border rounded-2xl p-5 md:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block text-sm font-semibold text-ink">
            Cafe name
            <input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron" required />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Cafe name (Nepali)
            <input value={form.name_ne || ''} onChange={(e) => setForm({ ...form, name_ne: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron" />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Phone
            <input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron" />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Email
            <input type="email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron" />
          </label>
        </div>
        <label className="block mt-4 text-sm font-semibold text-ink">
          Address
          <input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron" />
        </label>
        <label className="block mt-4 text-sm font-semibold text-ink">
          Description
          <textarea value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 min-h-24 w-full rounded-2xl border border-border px-3 py-2 outline-none focus:border-saffron" />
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
          <button disabled={saving} className="min-h-11 px-5 rounded-2xl bg-forest text-white font-semibold flex items-center justify-center gap-2">
            {saving ? <Loader2 size={18} className="animate-spin" /> : <><Save size={18} /> Save profile</>}
          </button>
          {saved && <span className="text-sm font-semibold text-forest">Saved.</span>}
        </div>
      </form>
    </div>
  );
}
