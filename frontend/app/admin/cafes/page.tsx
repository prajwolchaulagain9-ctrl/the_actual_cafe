'use client';

import { useEffect, useState } from 'react';
import { Building2, Loader2, Plus } from 'lucide-react';
import { createCafe, listCafes, updateCafe, type Cafe, type CafePayload, type CafePublic } from '@/lib/services/cafeService';
import { ImageUploadField } from '@/components/shared';

export default function AdminCafesPage() {
  const [cafes, setCafes] = useState<(Cafe | CafePublic)[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CafePayload>({ name: '', address: '', phone: '', description: '', is_active: true });

  const load = () => {
    setLoading(true);
    listCafes(true).then(setCafes).finally(() => setLoading(false));
  };

  useEffect(load, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await createCafe(form);
      setForm({ name: '', address: '', phone: '', description: '', is_active: true });
      load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto w-full pb-20">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Cafes</h1>
        <p className="text-sm text-ink-soft mt-1">Create and manage cafe workspaces across the platform.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5">
        <form onSubmit={submit} className="bg-white border border-border rounded-lg p-5 h-fit">
          <h2 className="font-jakarta font-bold text-ink mb-4 flex items-center gap-2"><Plus size={18} /> New cafe</h2>
          {[
            ['name', 'Cafe name'],
            ['address', 'Address'],
            ['phone', 'Phone'],
          ].map(([key, label]) => {
            const field = key as keyof Pick<CafePayload, 'name' | 'address' | 'phone'>;
            return (
            <label key={key} className="block mb-3 text-sm font-semibold text-ink">
              {label}
              <input value={(form[field] as string) || ''} onChange={(event) => setForm({ ...form, [field]: event.target.value })} className="mt-1 h-11 w-full rounded-lg border border-border px-3 outline-none focus:border-saffron" required={key === 'name'} />
            </label>
            );
          })}
          <div className="mb-3">
            <ImageUploadField
              label="Cafe image"
              value={form.image_url || null}
              onChange={(url) => setForm({ ...form, image_url: url || undefined })}
              previewAlt={form.name || 'Cafe image'}
            />
          </div>
          <label className="block mb-4 text-sm font-semibold text-ink">
            Description
            <textarea value={form.description || ''} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1 min-h-24 w-full rounded-lg border border-border px-3 py-2 outline-none focus:border-saffron" />
          </label>
          <button disabled={saving} className="min-h-11 w-full rounded-lg bg-forest text-white font-semibold flex items-center justify-center">
            {saving ? <Loader2 size={18} className="animate-spin" /> : 'Create cafe'}
          </button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {loading ? (
            <div className="text-sm text-ink-soft">Loading cafes...</div>
          ) : cafes.map((cafe) => (
            <div key={cafe.id} className="bg-white border border-border rounded-lg p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Building2 size={22} className="text-forest mb-3" />
                  <h3 className="font-fraunces text-xl font-semibold text-ink">{cafe.name}</h3>
                  <p className="text-sm text-ink-soft mt-1">{cafe.address || 'No address'}</p>
                </div>
                {'is_active' in cafe && (
                  <button onClick={() => updateCafe(cafe.id, { is_active: !cafe.is_active }).then(load)} className={`min-h-9 px-3 rounded-lg text-xs font-bold ${cafe.is_active ? 'bg-forest-light text-forest' : 'bg-crimson-light text-crimson'}`}>
                    {cafe.is_active ? 'Active' : 'Inactive'}
                  </button>
                )}
              </div>
              {cafe.description && <p className="text-sm text-ink-soft mt-3">{cafe.description}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
