'use client';

import Image from 'next/image';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Building2, Loader2, Save, Sparkles, Eye, Palette, MessageSquare, Type } from 'lucide-react';
import { getCafeProfile, updateCafeProfile, type CafeProfile, type CafeProfilePayload } from '@/lib/services/cafeService';
import { canUseFeature } from '@/lib/planFeatures';
import { usePlanContext } from '@/contexts/PlanContext';
import {
  CUSTOMER_THEME_DENSITIES,
  CUSTOMER_THEME_FONTS,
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

function Label({ children }: { children: ReactNode }) {
  return <span className="block text-xs font-bold uppercase tracking-[0.14em] text-ink-soft mb-1.5">{children}</span>;
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 rounded-2xl border border-border bg-paper p-4 cursor-pointer hover:bg-paper-dark/40 transition-colors">
      <div className="min-w-0">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="block text-xs text-ink-soft mt-1 leading-relaxed">{description}</span>
      </div>
      <button type="button" onClick={() => onChange(!checked)} className={`shrink-0 rounded-full px-3 py-2 text-xs font-bold ${checked ? 'bg-forest text-white' : 'bg-paper-dark text-ink-soft'}`}>
        {checked ? 'On' : 'Off'}
      </button>
    </label>
  );
}

function CustomerViewPreview({
  cafeName,
  imageUrl,
  logoUrl,
  address,
  phone,
  theme,
}: {
  cafeName: string;
  imageUrl?: string | null;
  logoUrl?: string | null;
  address?: string | null;
  phone?: string | null;
  theme: CustomerTheme;
}) {
  const radiusClass = customerThemeRadiusClass(theme.radius);
  const densityClass = customerThemeDensityClass(theme.density);
  const menuItems = [
    { name: 'Everest Cappuccino', description: 'Velvety, bold, and warm.', price: 'Rs. 180' },
    { name: 'Chicken Momo', description: 'Customer favourite with house chutney.', price: 'Rs. 240' },
    { name: 'Lemon Iced Tea', description: 'Fresh, bright, and chilled.', price: 'Rs. 140' },
  ];

  return (
    <section className="bg-paper rounded-3xl border border-border shadow-card overflow-hidden">
      <div className="p-5 border-b border-border flex items-center justify-between gap-3">
        <div>
          <span className="font-semibold text-ink text-sm block">Customer preview</span>
          <span className="text-xs text-ink-soft">What guests see on mobile</span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-saffron-light px-3 py-1 text-xs font-bold text-saffron-dark">
          <Sparkles size={12} /> Live
        </span>
      </div>

      <div className="p-4 md:p-5" style={customerThemeStyle(theme)}>
        <div className={`${customerThemeFontClass(theme.font)} rounded-[28px] border overflow-hidden`} style={{ backgroundColor: 'var(--customer-background)', color: 'var(--customer-text)', borderColor: 'var(--customer-border)' }}>
          <div className="relative h-52 overflow-hidden">
            <Image src={imageUrl || 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&q=80&w=1200'} alt={cafeName || 'Cafe preview'} fill className="object-cover" sizes="(max-width: 768px) 100vw, 480px" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            {theme.show_logo_badge && logoUrl && (
              <div className={`absolute top-4 left-4 h-11 w-11 overflow-hidden border-2 border-white bg-white shadow-card ${radiusClass}`}>
                <Image src={logoUrl} alt="Cafe logo" fill className="object-contain p-1" sizes="44px" />
              </div>
            )}
            <div className="absolute left-4 right-4 bottom-4 text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] opacity-90">{theme.menu_label}</p>
              <h3 className="mt-1 font-fraunces text-2xl font-bold leading-tight">{theme.hero_title}</h3>
              <p className="mt-2 text-sm text-white/85 leading-relaxed">{theme.hero_subtitle}</p>
            </div>
          </div>

          <div className="p-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {theme.show_specials && <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-primary)' }}>{theme.specials_title}</span>}
              {theme.show_reviews && <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: 'var(--customer-accent-soft)', color: 'var(--customer-text)' }}>{theme.reviews_title}</span>}
              {theme.show_order_cta && <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: 'var(--customer-surface)', color: 'var(--customer-text)', border: '1px solid var(--customer-border)' }}>{theme.checkout_label}</span>}
            </div>

            {theme.show_store_contact && (address || phone) && (
              <div className="flex flex-wrap gap-2 text-[11px] font-medium" style={{ color: 'var(--customer-muted)' }}>
                {address && <span className="rounded-full border px-3 py-1" style={{ borderColor: 'var(--customer-border)' }}>{address}</span>}
                {phone && <span className="rounded-full border px-3 py-1" style={{ borderColor: 'var(--customer-border)' }}>{phone}</span>}
              </div>
            )}

            <div className={`grid ${theme.layout === 'visual-cards' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'} ${densityClass}`}>
              {menuItems.map((item, index) => (
                <div key={item.name} className="flex gap-3 p-3 rounded-2xl border" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
                  {theme.show_item_images && <div className={`h-16 w-16 shrink-0 rounded-xl bg-gradient-to-br ${index === 0 ? 'from-amber-100 to-orange-100' : 'from-emerald-100 to-teal-100'}`} />}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold" style={{ color: 'var(--customer-primary)' }}>Item</p>
                    <p className="font-semibold truncate">{item.name}</p>
                    <p className="text-xs mt-1" style={{ color: 'var(--customer-muted)' }}>{theme.show_item_descriptions ? item.description : 'Description hidden'}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-sm font-bold" style={{ color: 'var(--customer-primary)' }}>{item.price}</span>
                      <span className="rounded-lg px-2 py-1 text-xs font-bold" style={{ backgroundColor: 'var(--customer-accent)', color: 'var(--customer-on-accent)' }}>+</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function CustomerViewPage() {
  const { tier } = usePlanContext();
  const canCustomizeTheme = canUseFeature(tier, 'customer_theme');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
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
      .finally(() => setLoading(false));
  }, []);

  const theme = normalizeCustomerTheme(form.customer_theme);

  const updateTheme = (patch: Partial<CustomerTheme>) => {
    setForm((current) => ({
      ...current,
      customer_theme: normalizeCustomerTheme({ ...theme, ...patch, preset: patch.preset ?? theme.preset }),
    }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const payload = canCustomizeTheme ? form : { ...form, customer_theme: undefined };
      await updateCafeProfile(payload);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-ink-soft">
        <Loader2 size={22} className="animate-spin mr-2" /> Loading customer view...
      </div>
    );
  }

  if (!canCustomizeTheme) {
    return (
      <div className="min-h-screen p-6 md:p-8 bg-paper">
        <div className="max-w-3xl mx-auto rounded-3xl border border-border bg-paper shadow-card p-6 md:p-8">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-paper-dark flex items-center justify-center shrink-0">
              <Building2 size={20} className="text-ink-soft" />
            </div>
            <div>
              <h1 className="font-fraunces text-3xl font-bold text-ink">Customer View</h1>
              <p className="mt-2 text-sm text-ink-soft max-w-xl">Customer UI editing is available on the Business plan. Upgrade to customize the menu experience, copy, and section visibility.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper pb-32 lg:pb-0">
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
        <div className="flex items-center gap-3">
          <div className="bg-saffron-light rounded-xl p-2.5">
            <Sparkles size={20} className="text-saffron" />
          </div>
          <div>
            <h1 className="font-fraunces text-2xl md:text-3xl font-bold text-ink">Customer View</h1>
            <p className="text-ink-soft text-sm mt-0.5">Edit what customers see, read, and tap in the menu experience.</p>
          </div>
        </div>
      </div>

      <form onSubmit={submit}>
        <div className="px-5 md:px-8 py-6 grid grid-cols-1 xl:grid-cols-[1fr_440px] gap-5 max-w-[1440px] mx-auto">
          <div className="space-y-5">
            <section className="bg-paper rounded-3xl border border-border shadow-card overflow-hidden">
              <div className="p-5 border-b border-border">
                <h2 className="font-semibold text-ink text-sm flex items-center gap-2"><Type size={16} /> Hero copy</h2>
                <p className="text-ink-soft text-xs mt-0.5">Change the top section text and the main customer-facing label.</p>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <Label>Menu label</Label>
                  <input value={theme.menu_label} onChange={(e) => updateTheme({ menu_label: e.target.value, preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron" />
                </div>
                <div>
                  <Label>Hero title</Label>
                  <input value={theme.hero_title} onChange={(e) => updateTheme({ hero_title: e.target.value, preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron" />
                </div>
                <div>
                  <Label>Hero subtitle</Label>
                  <textarea value={theme.hero_subtitle} onChange={(e) => updateTheme({ hero_subtitle: e.target.value, preset: 'custom' })} className="min-h-24 w-full rounded-xl border border-border bg-paper px-3 py-2.5 text-sm outline-none focus:border-saffron resize-none" />
                </div>
              </div>
            </section>

            <section className="bg-paper rounded-3xl border border-border shadow-card overflow-hidden">
              <div className="p-5 border-b border-border">
                <h2 className="font-semibold text-ink text-sm flex items-center gap-2"><Eye size={16} /> Visibility</h2>
                <p className="text-ink-soft text-xs mt-0.5">Turn entire parts of the customer menu on or off.</p>
              </div>
              <div className="p-5 space-y-3">
                <ToggleRow label="Today's specials" description="Show the featured items strip at the top of the menu." checked={theme.show_specials} onChange={(checked) => updateTheme({ show_specials: checked, preset: 'custom' })} />
                <ToggleRow label="Reviews" description="Show the public review summary and review form." checked={theme.show_reviews} onChange={(checked) => updateTheme({ show_reviews: checked, preset: 'custom' })} />
                <ToggleRow label="Rewards" description="Show loyalty-oriented customer content where available." checked={theme.show_loyalty} onChange={(checked) => updateTheme({ show_loyalty: checked, preset: 'custom' })} />
                <ToggleRow label="Coupons" description="Show saved coupon prompts in checkout." checked={theme.show_coupons} onChange={(checked) => updateTheme({ show_coupons: checked, preset: 'custom' })} />
                <ToggleRow label="Streaks" description="Show streak-related UI when the feature is active." checked={theme.show_streaks} onChange={(checked) => updateTheme({ show_streaks: checked, preset: 'custom' })} />
                <ToggleRow label="Category tabs" description="Show the category pill row above the menu items." checked={theme.show_category_tabs} onChange={(checked) => updateTheme({ show_category_tabs: checked, preset: 'custom' })} />
                <ToggleRow label="Item images" description="Show item photography or fall back to a text-only tile." checked={theme.show_item_images} onChange={(checked) => updateTheme({ show_item_images: checked, preset: 'custom' })} />
                <ToggleRow label="Item descriptions" description="Show the short item description under each card." checked={theme.show_item_descriptions} onChange={(checked) => updateTheme({ show_item_descriptions: checked, preset: 'custom' })} />
                <ToggleRow label="Logo badge" description="Show the logo badge on the customer hero image." checked={theme.show_logo_badge} onChange={(checked) => updateTheme({ show_logo_badge: checked, preset: 'custom' })} />
                <ToggleRow label="Contact chips" description="Show address and phone chips in the hero block." checked={theme.show_store_contact} onChange={(checked) => updateTheme({ show_store_contact: checked, preset: 'custom' })} />
                <ToggleRow label="Cart CTA" description="Show the cart button label you want guests to see." checked={theme.show_order_cta} onChange={(checked) => updateTheme({ show_order_cta: checked, preset: 'custom' })} />
              </div>
            </section>

            <section className="bg-paper rounded-3xl border border-border shadow-card overflow-hidden">
              <div className="p-5 border-b border-border">
                <h2 className="font-semibold text-ink text-sm flex items-center gap-2"><MessageSquare size={16} /> Section labels</h2>
                <p className="text-ink-soft text-xs mt-0.5">Rename the labels on the customer page.</p>
              </div>
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block"><Label>Specials title</Label><input value={theme.specials_title} onChange={(e) => updateTheme({ specials_title: e.target.value, preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron" /></label>
                <label className="block"><Label>Reviews title</Label><input value={theme.reviews_title} onChange={(e) => updateTheme({ reviews_title: e.target.value, preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron" /></label>
                <label className="block"><Label>Rewards title</Label><input value={theme.loyalty_title} onChange={(e) => updateTheme({ loyalty_title: e.target.value, preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron" /></label>
                <label className="block"><Label>Cart label</Label><input value={theme.checkout_label} onChange={(e) => updateTheme({ checkout_label: e.target.value, preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron" /></label>
              </div>
            </section>

            <section className="bg-paper rounded-3xl border border-border shadow-card overflow-hidden">
              <div className="p-5 border-b border-border">
                <h2 className="font-semibold text-ink text-sm flex items-center gap-2"><Palette size={16} /> Visual style</h2>
                <p className="text-ink-soft text-xs mt-0.5">Presets, fonts, shapes, and spacing.</p>
              </div>
              <div className="p-5 space-y-5">
                <div>
                  <div className="flex items-center justify-between gap-3 mb-2"><Label>Presets</Label><span className="text-xs font-semibold text-ink-soft">{CUSTOMER_THEME_PRESETS.length} styles</span></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[280px] overflow-y-auto pr-1">
                    {CUSTOMER_THEME_PRESETS.map((presetOption) => (
                      <button key={presetOption.value} type="button" onClick={() => updateTheme(presetTheme(presetOption.value))} className={`text-left rounded-2xl border p-3 transition-colors ${theme.preset === presetOption.value ? 'border-saffron bg-saffron-light' : 'border-border hover:bg-paper-dark'}`}>
                        <span className="flex items-center gap-1.5 mb-2">
                          {[presetOption.theme.primary, presetOption.theme.accent, presetOption.theme.background].map((color) => <span key={color} className="h-4 w-4 rounded-full border border-border" style={{ backgroundColor: color }} />)}
                        </span>
                        <span className="block text-sm font-semibold text-ink">{presetOption.label}</span>
                        <span className="block text-xs text-ink-soft mt-1 leading-snug">{presetOption.description}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block"><Label>Font</Label><select value={theme.font} onChange={(e) => updateTheme({ font: e.target.value as CustomerTheme['font'], preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron">{CUSTOMER_THEME_FONTS.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}</select></label>
                  <label className="block"><Label>Layout</Label><select value={theme.layout} onChange={(e) => updateTheme({ layout: e.target.value as CustomerTheme['layout'], preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron">{CUSTOMER_THEME_LAYOUTS.map((layout) => <option key={layout.value} value={layout.value}>{layout.label}</option>)}</select></label>
                  <label className="block"><Label>Corner style</Label><select value={theme.radius} onChange={(e) => updateTheme({ radius: e.target.value as CustomerTheme['radius'], preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron">{CUSTOMER_THEME_RADII.map((radius) => <option key={radius.value} value={radius.value}>{radius.label}</option>)}</select></label>
                  <label className="block"><Label>Spacing</Label><select value={theme.density} onChange={(e) => updateTheme({ density: e.target.value as CustomerTheme['density'], preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron">{CUSTOMER_THEME_DENSITIES.map((density) => <option key={density.value} value={density.value}>{density.label}</option>)}</select></label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(['primary', 'accent', 'background', 'surface', 'text'] as const).map((key) => (
                    <label key={key} className="block"><span className="block text-xs font-semibold text-ink-soft mb-1 capitalize">{key}</span><input type="color" value={theme[key]} onChange={(e) => updateTheme({ [key]: e.target.value, preset: 'custom' } as Partial<CustomerTheme>)} className="h-11 w-full rounded-xl border border-border bg-paper p-1" /></label>
                  ))}
                </div>
              </div>
            </section>

            <div className="hidden lg:flex items-center justify-end gap-3">
              {saved && <span className="text-sm font-semibold text-forest">Saved.</span>}
              <button type="submit" disabled={saving} className="bg-saffron hover:bg-saffron-dark text-white rounded-xl px-5 py-2.5 font-semibold transition-colors flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {saving ? 'Saving...' : 'Save customer view'}
              </button>
            </div>
          </div>

          <div className="xl:sticky xl:top-6 xl:self-start space-y-5">
            <CustomerViewPreview
              cafeName={form.name || 'Your Cafe'}
              imageUrl={form.image_url || undefined}
              logoUrl={form.logo_url || undefined}
              address={form.address || undefined}
              phone={form.phone || undefined}
              theme={theme}
            />
            <div className="rounded-3xl border border-border bg-saffron-light p-5 text-sm text-saffron-dark">
              <p className="font-semibold">Notes</p>
              <p className="mt-1 leading-relaxed">These settings are saved into the cafe profile and immediately affect the public customer menu. If a section is switched off here, guests will stop seeing it in the customer UI.</p>
            </div>
          </div>
        </div>

        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-paper border-t border-border px-5 py-3 flex items-center justify-between gap-3">
          {saved ? <span className="text-sm font-semibold text-forest">Saved.</span> : <span className="text-xs text-ink-soft">Changes are not saved yet.</span>}
          <button type="submit" disabled={saving} className="bg-saffron hover:bg-saffron-dark text-white rounded-xl px-5 py-2.5 font-semibold transition-colors flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? 'Saving...' : 'Save customer view'}
          </button>
        </div>
      </form>
    </div>
  );
}


