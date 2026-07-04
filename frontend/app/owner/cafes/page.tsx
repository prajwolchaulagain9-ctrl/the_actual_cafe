'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Lock,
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
import { canUseFeature } from '@/lib/planFeatures';
import { usePlanContext } from '@/contexts/PlanContext';
import {
  CUSTOMER_THEME_FONTS,
  CUSTOMER_THEME_LAYOUTS,
  CUSTOMER_THEME_PRESETS,
  DEFAULT_CUSTOMER_THEME,
  customerThemeFontClass,
  customerThemeStyle,
  normalizeCustomerTheme,
  presetTheme,
  type CustomerTheme,
} from '@/lib/customerTheme';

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
  const theme = normalizeCustomerTheme(form.customer_theme);
  const hasImage = Boolean(form.image_url);
  const hasName = Boolean(form.name);

  return (
    <div className={`bg-paper rounded-2xl border border-border shadow-card overflow-hidden ${customerThemeFontClass(theme.font)}`} style={customerThemeStyle(theme)}>
      {/* Card header */}
      <div className="p-5 border-b border-border flex items-center gap-2">
        <Store size={16} style={{ color: 'var(--customer-primary)' }} />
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
          <div className="absolute bottom-3 left-3 w-12 h-12 rounded-xl border-2 border-white shadow-card overflow-hidden" style={{ backgroundColor: 'var(--customer-background)' }}>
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
          <h2 className="font-fraunces text-xl font-bold leading-tight" style={{ color: 'var(--customer-primary)' }}>
            {form.name}
          </h2>
        ) : (
          <div className="h-6 w-40 bg-paper-dark rounded-lg" />
        )}

        {form.description && (
          <p className="text-sm text-ink-soft leading-relaxed line-clamp-3">
            {form.description}
          </p>
        )}

        <div className="pt-1 space-y-2">
          {form.address ? (
            <div className="flex items-start gap-2 text-sm text-ink-soft">
              <MapPin size={14} className="mt-0.5 shrink-0" style={{ color: 'var(--customer-accent)' }} />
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
              <Phone size={14} className="shrink-0" style={{ color: 'var(--customer-accent)' }} />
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
              <Mail size={14} className="shrink-0" style={{ color: 'var(--customer-accent)' }} />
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



function CustomerThemeEditor({ theme, onChange }: { theme: CustomerTheme; onChange: (theme: CustomerTheme) => void }) {
  const update = (patch: Partial<CustomerTheme>) => onChange(normalizeCustomerTheme({ ...theme, ...patch }));

  return (
    <section className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">
      <div className="p-5 border-b border-border">
        <h2 className="font-semibold text-ink text-sm">Customer Theme</h2>
        <p className="text-ink-soft text-xs mt-0.5">Controls the QR menu, cart, checkout, and order confirmation.</p>
      </div>
      <div className="p-5 space-y-5">
        <div>
          <Label>Preset</Label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {CUSTOMER_THEME_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => onChange(presetTheme(preset.value))}
                className={`text-left rounded-xl border p-3 transition-colors ${theme.preset === preset.value ? 'border-saffron bg-saffron-light' : 'border-border hover:bg-paper-dark'}`}
              >
                <span className="block text-sm font-semibold text-ink">{preset.label}</span>
                <span className="block text-xs text-ink-soft mt-1 leading-snug">{preset.description}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <Label>Font</Label>
            <select
              value={theme.font}
              onChange={(event) => update({ font: event.target.value as CustomerTheme['font'] })}
              className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"
            >
              {CUSTOMER_THEME_FONTS.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}
            </select>
          </label>
          <label className="block">
            <Label>Layout</Label>
            <select
              value={theme.layout}
              onChange={(event) => update({ layout: event.target.value as CustomerTheme['layout'] })}
              className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"
            >
              {CUSTOMER_THEME_LAYOUTS.map((layout) => <option key={layout.value} value={layout.value}>{layout.label}</option>)}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(['primary', 'accent', 'background'] as const).map((key) => (
            <label key={key} className="block">
              <Label>{key.charAt(0).toUpperCase() + key.slice(1)}</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={theme[key]}
                  onChange={(event) => update({ [key]: event.target.value } as Partial<CustomerTheme>)}
                  className="h-11 w-12 rounded-xl border border-border bg-paper p-1"
                />
                <input
                  value={theme[key]}
                  onChange={(event) => update({ [key]: event.target.value } as Partial<CustomerTheme>)}
                  className="h-11 min-w-0 flex-1 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm font-mono uppercase"
                />
              </div>
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}

function LockedCustomerThemeCard() {
  return (
    <section className="bg-paper rounded-2xl border border-border shadow-card p-5 flex items-start gap-3">
      <div className="w-10 h-10 rounded-xl bg-paper-dark flex items-center justify-center shrink-0">
        <Lock size={17} className="text-ink-soft" />
      </div>
      <div>
        <h2 className="font-semibold text-ink text-sm">Customer Theme</h2>
        <p className="text-ink-soft text-xs mt-1 leading-relaxed">Custom customer UI is available on the Business plan. Your customer menu will use the default Swad Link theme until this cafe is upgraded.</p>
      </div>
    </section>
  );
}


/* ─────────────────────────────────────────────────────────
   Main page
───────────────────────────────────────────────────────── */
export default function OwnerCafeProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const { tier } = usePlanContext();
  const canCustomizeTheme = canUseFeature(tier, 'customer_theme');
  const [form, setForm] = useState<CafeProfilePayload>({
    name: '',
    address: '',
    phone: '',
    email: '',
    description: '',
    customer_theme: DEFAULT_CUSTOMER_THEME,
  });

  useEffect(() => {
    getCafeProfile()
      .then((profile: CafeProfile) => {
        setForm({
          name: profile.name || '',
          address: profile.address || '',
          phone: profile.phone || '',
          email: profile.email || '',
          description: profile.description || '',
          image_url: profile.image_url || undefined,
          image_public_id: profile.image_public_id || undefined,
          logo_url: profile.logo_url || undefined,
          customer_theme: normalizeCustomerTheme(profile.customer_theme),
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
      const payload = canCustomizeTheme ? form : { ...form, customer_theme: undefined };
      const updated = await updateCafeProfile(payload);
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
                    <Label>Cafe name <span className="text-crimson">*</span></Label>
                    <input
                      value={form.name || ''}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="e.g. Mountain Brew"
                      className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"
                      required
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

            {canCustomizeTheme ? (
              <CustomerThemeEditor
                theme={normalizeCustomerTheme(form.customer_theme)}
                onChange={(customer_theme) => setForm({ ...form, customer_theme })}
              />
            ) : (
              <LockedCustomerThemeCard />
            )}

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
