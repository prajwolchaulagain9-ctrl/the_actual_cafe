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

  CUSTOMER_THEME_DENSITIES,

  CUSTOMER_THEME_LAYOUTS,

  CUSTOMER_THEME_PRESETS,

  CUSTOMER_THEME_RADII,

  DEFAULT_CUSTOMER_THEME,

  customerThemeDensityClass,

  customerThemeFontClass,

  customerThemeRadiusClass,

  customerThemeStyle,

  normalizeCustomerTheme,

  presetTheme,

  type CustomerTheme,

} from '@/lib/customerTheme';



/* ---------------------------------------------------------

   Small helper: field label

--------------------------------------------------------- */

function Label({ children }: { children: React.ReactNode }) {

  return (

    <span className="block text-sm font-semibold text-ink mb-1">{children}</span>

  );

}



/* ---------------------------------------------------------

   Loading skeleton

--------------------------------------------------------- */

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



/* ---------------------------------------------------------

   Preview card shown in right column

--------------------------------------------------------- */

function CafePreviewCard({ form }: { form: CafeProfilePayload }) {

  const theme = normalizeCustomerTheme(form.customer_theme);

  const radius = customerThemeRadiusClass(theme.radius);

  const density = customerThemeDensityClass(theme.density);

  const items = ['Everest Cappuccino', 'Chicken Momo', 'Lemon Iced Tea'];



  return (

    <section className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">

      <div className="p-5 border-b border-border flex items-center gap-2">

        <Store size={16} className="text-saffron" />

        <div>

          <span className="font-semibold text-ink text-sm block">Live customer preview</span>

          <span className="text-xs text-ink-soft">Updates before you click save</span>

        </div>

      </div>

      <div className="p-4 flex justify-center bg-paper-dark">

        <div className={`w-full max-w-[360px] border border-border shadow-xl overflow-hidden ${customerThemeFontClass(theme.font)}`} style={{ ...customerThemeStyle(theme), backgroundColor: 'var(--customer-background)', color: 'var(--customer-text)', borderRadius: theme.radius === 'square' ? 0 : theme.radius === 'soft' ? 18 : 28 }}>

          <div className="h-9 flex items-center justify-between px-4 text-[10px] font-bold" style={{ color: 'var(--customer-muted)' }}>

            <span>9:41</span><span>Customer Menu</span>

          </div>

          <div className="px-4 pb-4">

            <div className={`relative h-36 overflow-hidden ${radius}`}>

              {form.image_url ? (

                // eslint-disable-next-line @next/next/no-img-element

                <img src={form.image_url} alt={form.name || 'Cafe cover'} className="w-full h-full object-cover" />

              ) : (

                <div className="w-full h-full flex items-center justify-center" style={{ backgroundColor: 'var(--customer-primary-soft)' }}>

                  <Building2 size={34} style={{ color: 'var(--customer-primary)' }} />

                </div>

              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />

              <div className="absolute left-3 bottom-3 right-3 text-white">

                <h2 className="font-fraunces text-xl font-bold leading-tight truncate">{form.name || 'Your Cafe Name'}</h2>

                <p className="text-xs text-white/80 truncate">{form.address || 'Table menu and takeaway ordering'}</p>

              </div>

              {form.logo_url && (

                <div className={`absolute top-3 left-3 w-10 h-10 overflow-hidden border-2 border-white ${radius}`}>

                  {/* eslint-disable-next-line @next/next/no-img-element */}

                  <img src={form.logo_url} alt="Cafe logo" className="w-full h-full object-cover" />

                </div>

              )}

            </div>



            <div className={`mt-4 flex ${theme.density === 'compact' ? 'gap-1.5' : 'gap-2'} overflow-hidden`}>

              {['All', 'Coffee', 'Food'].map((category, index) => (

                <span key={category} className={`px-3 py-2 text-xs font-bold whitespace-nowrap ${radius}`} style={index === 0 ? { backgroundColor: 'var(--customer-primary)', color: 'var(--customer-on-primary)' } : { backgroundColor: 'var(--customer-surface)', color: 'var(--customer-muted)', border: '1px solid var(--customer-border)' }}>

                  {category}

                </span>

              ))}

            </div>



            <div className={`mt-4 grid ${theme.layout === 'visual-cards' ? 'grid-cols-1' : 'grid-cols-1'} ${density}`}>

              {items.map((item, index) => (

                <div key={item} className={`flex gap-3 p-3 shadow-sm ${radius}`} style={{ backgroundColor: 'var(--customer-surface)', border: '1px solid var(--customer-border)' }}>

                  <div className={`${theme.layout === 'visual-cards' ? 'w-24 h-20' : 'w-16 h-16'} shrink-0 ${radius}`} style={{ backgroundColor: index === 0 ? 'var(--customer-accent-soft)' : 'var(--customer-primary-soft)' }} />

                  <div className="min-w-0 flex-1">

                    <p className="font-bold text-sm truncate" style={{ color: 'var(--customer-text)' }}>{item}</p>

                    <p className="text-[11px] line-clamp-2" style={{ color: 'var(--customer-muted)' }}>Freshly prepared, customer-visible description.</p>

                    <div className="mt-2 flex items-center justify-between">

                      <span className="font-bold text-sm" style={{ color: 'var(--customer-primary)' }}>Rs. {index === 0 ? 180 : index === 1 ? 220 : 140}</span>

                      <span className={`h-8 w-8 flex items-center justify-center text-sm font-bold ${radius}`} style={{ backgroundColor: 'var(--customer-accent)', color: 'var(--customer-on-accent)' }}>+</span>

                    </div>

                  </div>

                </div>

              ))}

            </div>



            <button type="button" className={`mt-4 w-full h-12 font-bold shadow-sm ${radius}`} style={{ backgroundColor: 'var(--customer-accent)', color: 'var(--customer-on-accent)' }}>

              View Order · Rs. 540

            </button>

          </div>

        </div>

      </div>

    </section>

  );

}







function CustomerThemeEditor({ theme, onChange }: { theme: CustomerTheme; onChange: (theme: CustomerTheme) => void }) {

  const update = (patch: Partial<CustomerTheme>) => onChange(normalizeCustomerTheme({ ...theme, ...patch }));



  return (

    <section className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">

      <div className="p-5 border-b border-border">

        <h2 className="font-semibold text-ink text-sm">Customer Theme</h2>

        <p className="text-ink-soft text-xs mt-0.5">Choose a ready-made style, then fine tune exactly what customers see before saving.</p>

      </div>

      <div className="p-5 space-y-6">

        <div>

          <div className="flex items-center justify-between gap-3 mb-2">

            <Label>Preset library</Label>

            <span className="text-xs font-semibold text-ink-soft">{CUSTOMER_THEME_PRESETS.length} styles</span>

          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 max-h-[420px] overflow-y-auto pr-1">

            {CUSTOMER_THEME_PRESETS.map((preset) => (

              <button

                key={preset.value}

                type="button"

                onClick={() => onChange(presetTheme(preset.value))}

                className={`text-left rounded-xl border p-3 transition-colors ${theme.preset === preset.value ? 'border-saffron bg-saffron-light' : 'border-border hover:bg-paper-dark'}`}

              >

                <span className="flex items-center gap-1.5 mb-2">

                  {[preset.theme.primary, preset.theme.accent, preset.theme.background].map((color) => (

                    <span key={color} className="h-4 w-4 rounded-full border border-border" style={{ backgroundColor: color }} />

                  ))}

                </span>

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

              onChange={(event) => update({ font: event.target.value as CustomerTheme['font'], preset: 'custom' })}

              className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"

            >

              {CUSTOMER_THEME_FONTS.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}

            </select>

          </label>

          <label className="block">

            <Label>Layout</Label>

            <select

              value={theme.layout}

              onChange={(event) => update({ layout: event.target.value as CustomerTheme['layout'], preset: 'custom' })}

              className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"

            >

              {CUSTOMER_THEME_LAYOUTS.map((layout) => <option key={layout.value} value={layout.value}>{layout.label}</option>)}

            </select>

          </label>

          <label className="block">

            <Label>Corner style</Label>

            <select

              value={theme.radius}

              onChange={(event) => update({ radius: event.target.value as CustomerTheme['radius'], preset: 'custom' })}

              className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"

            >

              {CUSTOMER_THEME_RADII.map((radius) => <option key={radius.value} value={radius.value}>{radius.label}</option>)}

            </select>

          </label>

          <label className="block">

            <Label>Spacing</Label>

            <select

              value={theme.density}

              onChange={(event) => update({ density: event.target.value as CustomerTheme['density'], preset: 'custom' })}

              className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm w-full transition-colors"

            >

              {CUSTOMER_THEME_DENSITIES.map((density) => <option key={density.value} value={density.value}>{density.label}</option>)}

            </select>

          </label>

        </div>



        <div>

          <Label>Colors</Label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            {([

              ['primary', 'Primary'],

              ['accent', 'Buttons'],

              ['background', 'Page background'],

              ['surface', 'Cards'],

              ['text', 'Text'],

            ] as const).map(([key, label]) => (

              <label key={key} className="block">

                <span className="block text-xs font-semibold text-ink-soft mb-1">{label}</span>

                <div className="flex items-center gap-2">

                  <input

                    type="color"

                    value={theme[key]}

                    onChange={(event) => update({ [key]: event.target.value, preset: 'custom' } as Partial<CustomerTheme>)}

                    className="h-11 w-12 rounded-xl border border-border bg-paper p-1"

                  />

                  <input

                    value={theme[key]}

                    onChange={(event) => update({ [key]: event.target.value, preset: 'custom' } as Partial<CustomerTheme>)}

                    className="h-11 min-w-0 flex-1 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink text-sm font-mono uppercase"

                  />

                </div>

              </label>

            ))}

          </div>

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





/* ---------------------------------------------------------

   Main page

--------------------------------------------------------- */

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

      {/* Page header */}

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



      {/* Two-column layout */}

      <form onSubmit={submit}>

        <div className="px-5 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-5 max-w-[1200px]">



          {/* Left column: form cards */}

          <div className="space-y-5">



            {/* Basic info */}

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

                    placeholder="Tell customers what makes your cafe special..."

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



            {/* Media */}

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

                      placeholder="https://..."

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



            {/* Desktop save button */}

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

                {saving ? 'Saving...' : 'Save profile'}

              </button>

            </div>

          </div>



          {/* Right column: live preview */}

          <div className="lg:sticky lg:top-6 lg:self-start">

            <CafePreviewCard form={form} />

          </div>

        </div>



        {/* Mobile sticky save bar */}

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

            {saving ? 'Saving...' : 'Save profile'}

          </button>

        </div>

      </form>

    </div>

  );

}
