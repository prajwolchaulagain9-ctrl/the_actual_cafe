'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Save,
  Store,
} from 'lucide-react';
import {
  getCafeProfile,
  updateCafeProfile,
  type CafeProfile,
  type CafeProfilePayload,
} from '@/lib/services/cafeService';
import { ImageUploadField } from '@/components/shared';

/* ─────────────────────────────────────────────────────────
   Small helper: field label
───────────────────────────────────────────────────────── */
function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="block text-sm font-semibold text-ink mb-1">{children}</span>
  );
}

/* ─────────────────────────────────────────────────────────
   Loading skeleton
───────────────────────────────────────────────────────── */
function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-5 p-5 md:p-8">
      <div className="h-8 w-48 bg-paper-dark rounded-xl" />
      <div className="h-4 w-64 bg-paper-dark rounded-xl" />
      <div className="grid grid-cols-1 lg:grid-cols-[60%_40%] gap-5 mt-6">
        <div className="space-y-4">
          <div className="bg-paper-dark rounded-2xl h-64" />
          <div className="bg-paper-dark rounded-2xl h-48" />
        </div>
        <div className="bg-paper-dark rounded-2xl h-80" />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   Preview card shown in right column
───────────────────────────────────────────────────────── */
function CafePreviewCard({ form }: { form: CafeProfilePayload }) {
  const hasImage = Boolean(form.image_url);
  const hasName = Boolean(form.name);

  return (
    <div className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">
      {/* Card header */}
      <div className="p-5 border-b border-border flex items-center gap-2">
        <Store size={16} className="text-ink-soft" />
        <span className="font-semibold text-ink text-sm">Customer preview</span>
      </div>

      {/* Cover image */}
      <div className="relative w-full aspect-video bg-paper-dark overflow-hidden">
        {hasImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={form.image_url || undefined}
            alt={form.name || 'Cafe cover'}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-ink-soft/50">
            <div className="bg-paper-dark rounded-full p-4">
              <Building2 size={28} />
            </div>
            <span className="text-xs font-semibold">No cover image</span>
          </div>
        )}

        {/* Logo badge overlay */}
        {form.logo_url && (
          <div className="absolute bottom-3 left-3 w-12 h-12 rounded-xl border-2 border-white shadow-card overflow-hidden bg-paper">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={form.logo_url}
              alt="Cafe logo"
              className="w-full h-full object-cover"
            />
          </div>
        )}
      </div>

      {/* Details */}
      <div className="p-5 space-y-3">
        {hasName ? (
          <h2 className="font-fraunces text-xl font-bold text-ink leading-tight">
            {form.name}
          </h2>
        ) : (
          <div className="h-6 w-40 bg-paper-dark rounded-lg" />
        )}

        {form.name_ne && (
          <p className="text-sm text-ink-soft font-jakarta">{form.name_ne}</p>
        )}

        {form.description && (
          <p className="text-sm text-ink-soft leading-relaxed line-clamp-3">
            {form.description}
          </p>
        )}

        <div className="pt-1 space-y-2">
          {form.address ? (
            <div className="flex items-start gap-2 text-sm text-ink-soft">
              <MapPin size={14} className="mt-0.5 shrink-0 text-saffron" />
              <span>{form.address}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <MapPin size={14} className="text-ink-soft/40" />
              <div className="h-3.5 w-36 bg-paper-dark rounded" />
            </div>
          )}

          {form.phone ? (
            <div className="flex items-center gap-2 text-sm text-ink-soft">
              <Phone size={14} className="shrink-0 text-saffron" />
              <span>{form.phone}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Phone size={14} className="text-ink-soft/40" />
              <div className="h-3.5 w-28 bg-paper-dark rounded" />
            </div>
          )}

          {form.email ? (
            <div className="flex items-center gap-2 text-sm text-ink-soft">
              <Mail size={14} className="shrink-0 text-saffron" />
              <span>{form.email}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Mail size={14} className="text-ink-soft/40" />
              <div className="h-3.5 w-32 bg-paper-dark rounded" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   Main page
───────────────────────────────────────────────────────── */
export default function OwnerCafeProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState<CafeProfilePayload>({
    name: '',
    name_ne: '',
    address: '',
    phone: '',
    email: '',
    description: '',
  });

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
      // Auto-clear the "Saved!" state after 3 seconds
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <PageSkeleton />;
  }

  return (
    <div className="min-h-screen bg-paper pb-32 lg:pb-0">
      {/* ── Page header ── */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
        <div className="flex items-center gap-3">
          <div className="bg-saffron-light rounded-xl p-2.5">
            <Building2 size={20} className="text-saffron" />
          </div>
          <div>
            <h1 className="font-fraunces text-2xl md:text-3xl font-bold text-ink">
              Cafe Profile
            </h1>
            <p className="text-ink-soft text-sm mt-0.5">
              Your cafe&apos;s public identity
            </p>
          </div>
        </div>
      </div>

      {/* ── Two-column layout ── */}
      <form onSubmit={submit}>
        <div className="px-5 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-5 max-w-[1200px]">

          {/* ── LEFT COLUMN: form cards ── */}
          <div className="space-y-5">

            {/* CARD 1 — Basic Info */}
            <section className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">
              <div className="p-5 border-b border-border">
                <h2 className="font-semibold text-ink text-sm">Basic Info</h2>
                <p className="text-ink-soft text-xs mt-0.5">Name, description, and contact details</p>
              </div>

              <div className="p-5 space-y-4">
                {/* Cafe name row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Cafe name (English) <span className="text-crimson">*</span></Label>
                    <input
                      value={form.name || ''}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="e.g. Mountain Brew"
                      className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"
                      required
                    />
                  </div>
                  <div>
                    <Label>Cafe name (Nepali)</Label>
                    <input
                      value={form.name_ne || ''}
                      onChange={(e) => setForm({ ...form, name_ne: e.target.value })}
                      placeholder="e.g. माउन्टेन ब्रु"
                      className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors font-devanagari"
                    />
                  </div>
                </div>

                {/* Description */}
                <div>
                  <Label>Description</Label>
                  <textarea
                    value={form.description || ''}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Tell customers what makes your cafe special…"
                    rows={4}
                    className="px-3 py-2.5 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full resize-none transition-colors leading-relaxed"
                  />
                </div>

                {/* Address */}
                <div>
                  <Label>Address</Label>
                  <div className="relative">
                    <MapPin
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none"
                    />
                    <input
                      value={form.address || ''}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="e.g. Thamel, Kathmandu"
                      className="h-11 pl-9 pr-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"
                    />
                  </div>
                </div>

                {/* Phone + Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Phone</Label>
                    <div className="relative">
                      <Phone
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none"
                      />
                      <input
                        type="tel"
                        value={form.phone || ''}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+977 98XXXXXXXX"
                        className="h-11 pl-9 pr-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Email</Label>
                    <div className="relative">
                      <Mail
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none"
                      />
                      <input
                        type="email"
                        value={form.email || ''}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="hello@yourcafe.com"
                        className="h-11 pl-9 pr-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"
                      />
                    </div>
                  </div>
                  <div>
                    <Label>VAT / PAN Number</Label>
                    <p className="text-xs text-ink-soft mb-1.5">Printed on every customer bill</p>
                    <input
                      type="text"
                      value={(form as typeof form & { vat_number?: string }).vat_number || ''}
                      onChange={(e) => setForm({ ...form, vat_number: e.target.value } as typeof form & { vat_number: string })}
                      placeholder="e.g. 604773079"
                      className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* CARD 2 — Media */}
            <section className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">
              <div className="p-5 border-b border-border">
                <h2 className="font-semibold text-ink text-sm">Media</h2>
                <p className="text-ink-soft text-xs mt-0.5">Cover photo and logo shown to customers</p>
              </div>

              <div className="p-5 space-y-6">
                {/* Cover image upload */}
                <ImageUploadField
                  label="Cover image"
                  value={form.image_url || null}
                  onChange={(url) => setForm({ ...form, image_url: url || undefined })}
                  previewAlt={form.name || 'Cafe cover image'}
                />

                {/* Logo URL */}
                <div>
                  <Label>Logo URL</Label>
                  <div className="relative">
                    <Globe
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none"
                    />
                    <input
                      type="url"
                      value={form.logo_url || ''}
                      onChange={(e) =>
                        setForm({ ...form, logo_url: e.target.value || undefined })
                      }
                      placeholder="https://…"
                      className="h-11 pl-9 pr-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"
                    />
                  </div>
                  <p className="text-xs text-ink-soft mt-1.5">
                    Paste a public image URL for your cafe&apos;s logo badge.
                  </p>

                  {/* Logo preview */}
                  {form.logo_url && (
                    <div className="mt-3 flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl border border-border overflow-hidden bg-paper-dark shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={form.logo_url}
                          alt="Logo preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-xs text-ink-soft">Logo preview</span>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* ── Desktop save button (inside left column) ── */}
            <div className="hidden lg:flex items-center justify-end gap-3">
              {saved && (
                <span className="flex items-center gap-1.5 text-sm font-semibold text-forest animate-in fade-in slide-in-from-left-2 duration-200">
                  <CheckCircle2 size={16} />
                  Saved!
                </span>
              )}
              <button
                type="submit"
                disabled={saving}
                className="bg-saffron hover:bg-saffron-dark text-white rounded-xl px-5 py-2.5 font-semibold transition-colors flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Save size={16} />
                )}
                {saving ? 'Saving…' : 'Save profile'}
              </button>
            </div>
          </div>

          {/* ── RIGHT COLUMN: live preview ── */}
          <div className="lg:sticky lg:top-6 lg:self-start">
            <CafePreviewCard form={form} />
          </div>
        </div>

        {/* ── Mobile sticky save bar ── */}
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-paper border-t border-border px-5 py-3 flex items-center justify-between gap-3">
          {saved ? (
            <span className="flex items-center gap-1.5 text-sm font-semibold text-forest">
              <CheckCircle2 size={16} />
              Saved!
            </span>
          ) : (
            <span className="text-xs text-ink-soft">Changes are not saved yet.</span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="bg-saffron hover:bg-saffron-dark text-white rounded-xl px-5 py-2.5 font-semibold transition-colors flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
