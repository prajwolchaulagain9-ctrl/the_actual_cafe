'use client';

import Image from 'next/image';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Loader2, Save, Sparkles, Eye, Palette, MessageSquare, Type, Smartphone, RotateCcw, AlertTriangle } from 'lucide-react';
import { Toast, type ToastType } from '@/components/shared';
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
  contrastRatio,
  type CustomerTheme,
} from '@/lib/customerTheme';

function Label({ children }: { children: ReactNode }) {
  return <span className="block text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1.5">{children}</span>;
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
    <div className="flex items-center justify-between gap-4 p-4 rounded-2xl border border-border bg-paper hover:bg-paper-dark/40 transition-all duration-200 cursor-pointer" onClick={() => onChange(!checked)}>
      <div className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="block text-[11px] text-ink-soft mt-0.5 leading-relaxed">{description}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2 ${checked ? 'bg-forest' : 'bg-paper-dark border border-border'}`}
      >
        <span className="sr-only">Toggle {label}</span>
        <span
          aria-hidden="true"
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-300 ease-in-out ${checked ? 'translate-x-[22px]' : 'translate-x-1'}`}
        />
      </button>
    </div>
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
    <div className="flex flex-col items-center sticky top-6">
      <div className="w-full flex items-center justify-between mb-4 px-2">
        <div className="flex items-center gap-2">
          <Smartphone size={16} className="text-ink-soft" />
          <span className="text-sm font-bold text-ink">Mobile Preview</span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-forest/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-forest">
          <span className="w-1.5 h-1.5 rounded-full bg-forest animate-pulse" /> Live
        </span>
      </div>

      {/* ── Realistic Phone Frame ── */}
      <div className="relative w-[320px] h-[640px] rounded-[44px] border-[8px] border-ink bg-ink shadow-2xl overflow-hidden ring-1 ring-border/50">
        {/* Notch */}
        <div className="absolute top-0 inset-x-0 h-6 flex justify-center z-50">
          <div className="w-32 h-6 bg-ink rounded-b-[18px]"></div>
        </div>

        {/* Screen Content */}
        <div className="absolute inset-0 bg-paper overflow-y-auto hide-scrollbar" style={customerThemeStyle(theme)}>
          <div className={`${customerThemeFontClass(theme.font)} min-h-full flex flex-col pb-6`} style={{ backgroundColor: 'var(--customer-background)', color: 'var(--customer-text)' }}>
            
            <div className="relative h-56 shrink-0 bg-paper-dark">
              <Image src={imageUrl || 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&q=80&w=1200'} alt={cafeName || 'Cafe preview'} fill className="object-cover" sizes="(max-width: 768px) 100vw, 480px" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              
              {theme.show_logo_badge && logoUrl && (
                <div className={`absolute top-10 left-5 h-12 w-12 overflow-hidden border border-white/60 bg-white/80 backdrop-blur-sm shadow-lg ${radiusClass}`}>
                  <Image src={logoUrl} alt="Cafe logo" fill className="object-contain p-1" sizes="48px" />
                </div>
              )}
              
              <div className="absolute left-5 right-5 bottom-5 text-white">
                {theme.menu_label && (
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/80 mb-1">{theme.menu_label}</p>
                )}
                {theme.hero_title && (
                  <h3 className={`${customerThemeFontClass(theme.font)} text-2xl font-bold leading-tight`}>{theme.hero_title}</h3>
                )}
                {theme.hero_subtitle && (
                  <p className="mt-1.5 text-xs text-white/90 leading-relaxed">{theme.hero_subtitle}</p>
                )}
              </div>
            </div>

            <div className="p-4 space-y-5">
              <div className="flex flex-wrap gap-2">
                {theme.show_specials && theme.specials_title && <span className="rounded-full px-3 py-1 text-[11px] font-bold" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-primary)' }}>{theme.specials_title}</span>}
                {theme.show_reviews && theme.reviews_title && <span className="rounded-full px-3 py-1 text-[11px] font-bold" style={{ backgroundColor: 'var(--customer-accent-soft)', color: 'var(--customer-text)' }}>{theme.reviews_title}</span>}
                {theme.show_order_cta && theme.checkout_label && <span className="rounded-full px-3 py-1 text-[11px] font-bold" style={{ backgroundColor: 'var(--customer-surface)', color: 'var(--customer-text)', border: '1px solid var(--customer-border)' }}>{theme.checkout_label}</span>}
              </div>

              {theme.show_store_contact && (address || phone) && (
                <div className="flex flex-wrap gap-2 text-[10px] font-medium" style={{ color: 'var(--customer-muted)' }}>
                  {address && <span className="rounded-full border px-2.5 py-1" style={{ borderColor: 'var(--customer-border)' }}>{address}</span>}
                  {phone && <span className="rounded-full border px-2.5 py-1" style={{ borderColor: 'var(--customer-border)' }}>{phone}</span>}
                </div>
              )}

              {theme.show_category_tabs && (
                <div className="flex gap-2 overflow-x-hidden border-b pb-3" style={{ borderColor: 'var(--customer-border)' }}>
                  <span className="rounded-full px-3 py-1 text-xs font-bold shrink-0" style={{ backgroundColor: 'var(--customer-primary)', color: 'var(--customer-on-primary)' }}>Coffee</span>
                  <span className="rounded-full px-3 py-1 text-xs font-semibold shrink-0" style={{ backgroundColor: 'transparent', color: 'var(--customer-muted)' }}>Food</span>
                  <span className="rounded-full px-3 py-1 text-xs font-semibold shrink-0" style={{ backgroundColor: 'transparent', color: 'var(--customer-muted)' }}>Desserts</span>
                </div>
              )}

              <div className={`flex flex-col ${densityClass}`}>
                {menuItems.map((item, index) => (
                  <div key={item.name} className={`flex gap-3 p-3 border ${theme.layout === 'visual-cards' ? 'rounded-2xl' : 'rounded-none border-x-0 border-t-0 first:border-t-0'}`} style={{ backgroundColor: theme.layout === 'visual-cards' ? 'var(--customer-surface)' : 'transparent', borderColor: 'var(--customer-border)' }}>
                    {theme.show_item_images && <div className={`h-16 w-16 shrink-0 rounded-xl bg-gradient-to-br ${index === 0 ? 'from-amber-100 to-orange-100' : index === 1 ? 'from-red-100 to-orange-50' : 'from-emerald-100 to-teal-100'}`} />}
                    <div className="min-w-0 flex-1 flex flex-col justify-center">
                      <p className="font-semibold text-sm truncate leading-none">{item.name}</p>
                      {theme.show_item_descriptions && <p className="text-[11px] mt-1 line-clamp-2 leading-relaxed" style={{ color: 'var(--customer-muted)' }}>{item.description}</p>}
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
      </div>
      
      {/* Disclaimer */}
      <div className="mt-6 rounded-2xl border border-saffron/30 bg-saffron/5 p-4 text-sm text-saffron-dark max-w-[320px]">
        <p className="font-bold flex items-center gap-1.5"><Sparkles size={14}/> Instant Sync</p>
        <p className="mt-1 text-xs leading-relaxed opacity-90">These settings are saved into your profile and instantly update what guests see when scanning your QR code.</p>
      </div>
    </div>
  );
}

export default function CustomerViewPage() {
  const { tier } = usePlanContext();
  const canCustomizeTheme = canUseFeature(tier, 'customer_theme');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const savedTheme = useRef<CustomerTheme>(DEFAULT_CUSTOMER_THEME);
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
        const loadedTheme = normalizeCustomerTheme(profile.customer_theme);
        savedTheme.current = loadedTheme;
        setForm({
          name: profile.name || '',
          address: profile.address || '',
          phone: profile.phone || '',
          email: profile.email || '',
          description: profile.description || '',
          image_url: profile.image_url || undefined,
          image_public_id: profile.image_public_id || undefined,
          logo_url: profile.logo_url || undefined,
          customer_theme: loadedTheme,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const theme = normalizeCustomerTheme(form.customer_theme);

  const hasUnsavedChanges = !loading && JSON.stringify(theme) !== JSON.stringify(savedTheme.current);

  const contrastWarnings = useMemo(() => {
    const warnings: string[] = [];
    try {
      if (contrastRatio(theme.text, theme.background) < 3.0) {
        warnings.push('Text vs Background contrast is very low — text may be hard to read.');
      }
      if (contrastRatio(theme.primary, theme.background) < 2.0) {
        warnings.push('Primary color blends into the background — buttons may be invisible.');
      }
    } catch { /* ignore invalid hex */ }
    return warnings;
  }, [theme.text, theme.background, theme.primary]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  const updateTheme = (patch: Partial<CustomerTheme>) => {
    setForm((current) => {
      const cur = normalizeCustomerTheme(current.customer_theme);
      return {
        ...current,
        customer_theme: normalizeCustomerTheme({ ...cur, ...patch, preset: patch.preset ?? cur.preset }),
      };
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const payload = canCustomizeTheme ? form : { ...form, customer_theme: undefined };
      await updateCafeProfile(payload);
      savedTheme.current = normalizeCustomerTheme(form.customer_theme);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    updateTheme(DEFAULT_CUSTOMER_THEME);
    setToast({ msg: 'Theme reset to defaults.', type: 'success' });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-ink-soft bg-paper">
        <Loader2 size={24} className="animate-spin mr-2 text-saffron" /> 
        <span className="text-sm font-medium">Loading editor...</span>
      </div>
    );
  }

  if (!canCustomizeTheme) {
    return (
      <div className="min-h-screen p-6 md:p-8 bg-paper">
        <div className="max-w-3xl mx-auto rounded-3xl border border-border bg-paper-dark/30 shadow-sm p-8 md:p-12 text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-saffron/10 flex items-center justify-center mb-4">
            <Palette size={28} className="text-saffron" />
          </div>
          <h1 className="font-fraunces text-3xl font-bold text-ink">Custom Branding</h1>
          <p className="mt-3 text-sm text-ink-soft max-w-lg mx-auto leading-relaxed">
            Customer UI editing is available on the Growth plan and above. Upgrade to customize your menu&apos;s fonts, colors, and layout to match your cafe&apos;s brand perfectly.
          </p>
          <button className="mt-6 bg-saffron hover:bg-saffron-dark text-white font-bold py-2.5 px-6 rounded-xl transition-colors">
            Upgrade Plan
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper pb-32 lg:pb-0 font-jakarta">
      {/* Header */}
      <div className="px-4 md:px-8 pt-6 pb-4 border-b border-border bg-paper/80 backdrop-blur sticky top-0 z-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-saffron/10 border border-saffron/20 rounded-xl p-2.5">
            <Palette size={20} className="text-saffron" />
          </div>
          <div>
            <h1 className="font-fraunces text-2xl font-bold text-ink">Appearance</h1>
            <p className="text-ink-soft text-xs mt-0.5">Design the digital experience for your guests.</p>
          </div>
        </div>
        <div className="hidden lg:flex items-center gap-3">
          {saved && <span className="text-xs font-bold text-forest uppercase tracking-widest">Changes Saved</span>}
          {hasUnsavedChanges && !saved && (
            <span className="text-xs font-semibold text-turmeric flex items-center gap-1">
              <AlertTriangle size={12} /> Unsaved changes
            </span>
          )}
          <button onClick={submit} disabled={saving} className="bg-ink hover:bg-ink/90 text-white rounded-xl px-5 py-2.5 text-sm font-bold transition-all flex items-center gap-2 disabled:opacity-60 shadow-md hover:shadow-lg hover:-translate-y-0.5">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? 'Publishing...' : 'Publish changes'}
          </button>
        </div>
      </div>

      <div className="px-4 md:px-8 py-6 grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-8 max-w-[1440px] mx-auto">
        <div className="space-y-6">
          
          {/* Section: Visual Style */}
          <section className="bg-paper rounded-3xl border border-border shadow-card overflow-hidden">
            <div className="px-6 py-5 border-b border-border flex items-center gap-2 bg-paper-dark/20">
              <Sparkles size={18} className="text-saffron" />
              <h2 className="font-bold text-ink text-base flex-1">Brand Identity</h2>
              <button type="button" onClick={handleReset} className="flex items-center gap-1.5 text-xs font-bold text-ink-soft hover:text-ink transition-colors px-2 py-1 rounded-lg hover:bg-paper-dark">
                <RotateCcw size={12} /> Reset
              </button>
            </div>
            <div className="p-6 space-y-6">
              
              {/* Presets */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <Label>Quick Presets</Label>
                  <span className="text-[10px] font-bold text-ink-soft/60 uppercase tracking-widest">{CUSTOMER_THEME_PRESETS.length} styles</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {CUSTOMER_THEME_PRESETS.map((presetOption) => (
                    <button
                      key={presetOption.value}
                      type="button"
                      onClick={() => updateTheme(presetTheme(presetOption.value))}
                      className={`text-left rounded-2xl border p-3 transition-all duration-200 group ${
                        theme.preset === presetOption.value
                          ? 'border-saffron bg-saffron/5 shadow-[0_0_0_1px_rgba(217,119,6,0.2)]'
                          : 'border-border hover:border-ink/20 hover:bg-paper-dark hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-1 mb-3">
                        {[presetOption.theme.primary, presetOption.theme.accent, presetOption.theme.background].map((color, i) => (
                          <div key={i} className="h-5 w-5 rounded-full border border-black/10 shadow-sm" style={{ backgroundColor: color }} />
                        ))}
                      </div>
                      <span className="block text-sm font-bold text-ink mb-0.5">{presetOption.label}</span>
                      <span className="block text-[10px] text-ink-soft leading-snug line-clamp-2">{presetOption.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Colors */}
              <div>
                <Label>Brand Colors</Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {(['primary', 'accent', 'background', 'surface', 'text'] as const).map((key) => (
                    <label key={key} className="block group">
                      <div className="relative flex items-center h-12 w-full rounded-xl border border-border bg-paper hover:border-saffron/40 transition-colors overflow-hidden cursor-pointer shadow-sm">
                        <input type="color" value={theme[key]} onChange={(e) => updateTheme({ [key]: e.target.value, preset: 'custom' } as Partial<CustomerTheme>)} className="absolute -inset-2 w-[200%] h-[200%] opacity-0 cursor-pointer" />
                        <div className="w-full flex flex-col justify-center px-3 pointer-events-none">
                          <span className="text-[9px] font-bold text-ink-soft/70 uppercase tracking-wide mb-0.5">{key}</span>
                          <div className="flex items-center gap-2">
                            <div className="w-3.5 h-3.5 rounded-md border border-black/10 shadow-inner" style={{ backgroundColor: theme[key] }} />
                            <span className="text-xs font-semibold text-ink">{theme[key]}</span>
                          </div>
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {contrastWarnings.length > 0 && (
                <div className="rounded-xl border border-turmeric/30 bg-turmeric/10 px-4 py-3 space-y-1">
                  {contrastWarnings.map((w) => (
                    <p key={w} className="text-xs text-ink flex items-start gap-1.5">
                      <AlertTriangle size={12} className="text-turmeric mt-0.5 shrink-0" /> {w}
                    </p>
                  ))}
                </div>
              )}

              {/* Typography & Structure */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <label className="block sm:col-span-2">
                  <Label>Typography</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-1">
                    {CUSTOMER_THEME_FONTS.map((font) => (
                      <button
                        key={font.value}
                        type="button"
                        onClick={() => updateTheme({ font: font.value, preset: 'custom' })}
                        className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left transition-all ${theme.font === font.value ? 'border-saffron bg-saffron/5 ring-1 ring-saffron' : 'border-border bg-paper hover:border-saffron/50'}`}
                      >
                        <span className="text-sm font-semibold text-ink leading-none">{font.label}</span>
                        <span className="text-[10px] text-ink-soft leading-snug">{font.description}</span>
                      </button>
                    ))}
                  </div>
                </label>
                <label className="block">
                  <Label>Card Layout</Label>
                  <select value={theme.layout} onChange={(e) => updateTheme({ layout: e.target.value as CustomerTheme['layout'], preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm font-medium outline-none focus:border-saffron focus:ring-1 focus:ring-saffron transition-all">
                    {CUSTOMER_THEME_LAYOUTS.map((layout) => <option key={layout.value} value={layout.value}>{layout.label}</option>)}
                  </select>
                </label>
                <label className="block">
                  <Label>Corner Rounding</Label>
                  <select value={theme.radius} onChange={(e) => updateTheme({ radius: e.target.value as CustomerTheme['radius'], preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm font-medium outline-none focus:border-saffron focus:ring-1 focus:ring-saffron transition-all">
                    {CUSTOMER_THEME_RADII.map((radius) => <option key={radius.value} value={radius.value}>{radius.label}</option>)}
                  </select>
                </label>
                <label className="block">
                  <Label>List Density</Label>
                  <select value={theme.density} onChange={(e) => updateTheme({ density: e.target.value as CustomerTheme['density'], preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm font-medium outline-none focus:border-saffron focus:ring-1 focus:ring-saffron transition-all">
                    {CUSTOMER_THEME_DENSITIES.map((density) => <option key={density.value} value={density.value}>{density.label}</option>)}
                  </select>
                </label>
              </div>

            </div>
          </section>

          {/* Section: Hero Copy */}
          <section className="bg-paper rounded-3xl border border-border shadow-card overflow-hidden">
            <div className="px-6 py-5 border-b border-border flex items-center gap-2 bg-paper-dark/20">
              <Type size={18} className="text-saffron" />
              <h2 className="font-bold text-ink text-base">Hero Section</h2>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <Label>Menu Kicker</Label>
                <input value={theme.menu_label} onChange={(e) => updateTheme({ menu_label: e.target.value, preset: 'custom' })} placeholder="e.g. DIGITAL MENU" className="h-11 w-full rounded-xl border border-border bg-paper px-4 text-sm font-medium outline-none focus:border-saffron focus:ring-1 focus:ring-saffron transition-all placeholder:text-ink-soft/40" />
              </div>
              <div>
                <Label>Main Title</Label>
                <input value={theme.hero_title} onChange={(e) => updateTheme({ hero_title: e.target.value, preset: 'custom' })} placeholder="e.g. Welcome to Our Cafe" className="h-11 w-full rounded-xl border border-border bg-paper px-4 text-sm font-medium outline-none focus:border-saffron focus:ring-1 focus:ring-saffron transition-all placeholder:text-ink-soft/40" />
              </div>
              <div>
                <Label>Subtitle</Label>
                <textarea value={theme.hero_subtitle} onChange={(e) => updateTheme({ hero_subtitle: e.target.value, preset: 'custom' })} placeholder="A short description..." className="min-h-24 w-full rounded-xl border border-border bg-paper px-4 py-3 text-sm font-medium outline-none focus:border-saffron focus:ring-1 focus:ring-saffron transition-all resize-none placeholder:text-ink-soft/40" />
              </div>
            </div>
          </section>

          {/* Section: Visibility */}
          <section className="bg-paper rounded-3xl border border-border shadow-card overflow-hidden">
            <div className="px-6 py-5 border-b border-border flex items-center gap-2 bg-paper-dark/20">
              <Eye size={18} className="text-saffron" />
              <h2 className="font-bold text-ink text-base">Section Toggles</h2>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ToggleRow label="Today's Specials" description="Show featured items at the top" checked={theme.show_specials} onChange={(checked) => updateTheme({ show_specials: checked, preset: 'custom' })} />
              <ToggleRow label="Item Images" description="Display photos for menu items" checked={theme.show_item_images} onChange={(checked) => updateTheme({ show_item_images: checked, preset: 'custom' })} />
              <ToggleRow label="Item Descriptions" description="Show text under menu items" checked={theme.show_item_descriptions} onChange={(checked) => updateTheme({ show_item_descriptions: checked, preset: 'custom' })} />
              <ToggleRow label="Category Tabs" description="Show scrollable category filters" checked={theme.show_category_tabs} onChange={(checked) => updateTheme({ show_category_tabs: checked, preset: 'custom' })} />
              <ToggleRow label="Reviews" description="Show customer review summaries" checked={theme.show_reviews} onChange={(checked) => updateTheme({ show_reviews: checked, preset: 'custom' })} />
              <ToggleRow label="Logo Badge" description="Show logo over the hero image" checked={theme.show_logo_badge} onChange={(checked) => updateTheme({ show_logo_badge: checked, preset: 'custom' })} />
              <ToggleRow label="Contact Chips" description="Show address and phone number" checked={theme.show_store_contact} onChange={(checked) => updateTheme({ show_store_contact: checked, preset: 'custom' })} />
              <ToggleRow label="Rewards" description="Show loyalty program details" checked={theme.show_loyalty} onChange={(checked) => updateTheme({ show_loyalty: checked, preset: 'custom' })} />
            </div>
          </section>

          {/* Section: Custom Labels */}
          <section className="bg-paper rounded-3xl border border-border shadow-card overflow-hidden">
            <div className="px-6 py-5 border-b border-border flex items-center gap-2 bg-paper-dark/20">
              <MessageSquare size={18} className="text-saffron" />
              <h2 className="font-bold text-ink text-base">Interface Text</h2>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <label className="block"><Label>Specials Banner</Label><input value={theme.specials_title} onChange={(e) => updateTheme({ specials_title: e.target.value, preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-4 text-sm font-medium outline-none focus:border-saffron focus:ring-1 focus:ring-saffron transition-all" /></label>
              <label className="block"><Label>Reviews Section</Label><input value={theme.reviews_title} onChange={(e) => updateTheme({ reviews_title: e.target.value, preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-4 text-sm font-medium outline-none focus:border-saffron focus:ring-1 focus:ring-saffron transition-all" /></label>
              <label className="block"><Label>Rewards Section</Label><input value={theme.loyalty_title} onChange={(e) => updateTheme({ loyalty_title: e.target.value, preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-4 text-sm font-medium outline-none focus:border-saffron focus:ring-1 focus:ring-saffron transition-all" /></label>
              <label className="block"><Label>Checkout Button</Label><input value={theme.checkout_label} onChange={(e) => updateTheme({ checkout_label: e.target.value, preset: 'custom' })} className="h-11 w-full rounded-xl border border-border bg-paper px-4 text-sm font-medium outline-none focus:border-saffron focus:ring-1 focus:ring-saffron transition-all" /></label>
            </div>
          </section>

        </div>

        {/* Sidebar Preview */}
        <div>
          <CustomerViewPreview
            cafeName={form.name || 'Your Cafe'}
            imageUrl={form.image_url || undefined}
            logoUrl={form.logo_url || undefined}
            address={form.address || undefined}
            phone={form.phone || undefined}
            theme={theme}
          />
        </div>
      </div>

      {/* Mobile Sticky Footer */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-paper/90 backdrop-blur border-t border-border px-5 py-4 flex items-center justify-between gap-3 shadow-[0_-4px_24px_rgba(0,0,0,0.05)]">
        {saved ? (
          <span className="text-xs font-bold uppercase tracking-widest text-forest">Changes Saved</span>
        ) : hasUnsavedChanges ? (
          <span className="text-xs font-semibold text-turmeric flex items-center gap-1"><AlertTriangle size={11} /> Unsaved changes</span>
        ) : (
          <span className="text-xs font-semibold text-ink-soft">No changes</span>
        )}
        <button onClick={submit} disabled={saving} className="bg-ink hover:bg-ink/90 text-white rounded-xl px-6 py-3 font-bold transition-all flex items-center gap-2 disabled:opacity-60 shadow-lg">
          {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
          {saving ? 'Publishing...' : 'Publish'}
        </button>
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

    </div>
  );
}
