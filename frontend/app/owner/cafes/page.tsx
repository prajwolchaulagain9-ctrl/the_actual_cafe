'use client';



import { useEffect, useState } from 'react';

import {

  Building2,

  CheckCircle2,
  ArrowRight,
  Copy,


  Loader2,

  Mail,

  MapPin,

  Phone,
  RefreshCw,

  Save,

  Store,

} from 'lucide-react';

import {

  getCafeProfile,

  getWaiterCode,

  regenerateWaiterCode,

  updateCafeProfile,

  updateWaiterCode,

  type CafeProfile,

  type CafeProfilePayload,

} from '@/lib/services/cafeService';

import Image from 'next/image';
import { ImageUploadField } from '@/components/shared';



import {






  DEFAULT_CUSTOMER_THEME,

  customerThemeDensityClass,

  customerThemeFontClass,

  customerThemeRadiusClass,

  customerThemeStyle,

  normalizeCustomerTheme,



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

                <Image src={form.image_url} alt={form.name || 'Cafe cover'} fill className="object-cover" sizes="(max-width: 360px) 360px, 100vw" />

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

                  <Image src={form.logo_url} alt="Cafe logo" fill className="object-cover" sizes="40px" />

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







/* ---------------------------------------------------------

   Main page

--------------------------------------------------------- */

export default function OwnerCafeProfilePage() {

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [saved, setSaved] = useState(false);

  const [waiterCode, setWaiterCode] = useState('');

  const [codeDraft, setCodeDraft] = useState('');

  const [codeMessage, setCodeMessage] = useState('');

  const [codeBusy, setCodeBusy] = useState(false);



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

    getWaiterCode()
      .then(({ code }) => {
        setWaiterCode(code);
        setCodeDraft(code);
      })
      .catch(() => setCodeMessage('Could not load the waiter café code.'));

  }, []);

  const saveWaiterCode = async () => {
    setCodeBusy(true);
    setCodeMessage('');
    try {
      const result = await updateWaiterCode(codeDraft);
      setWaiterCode(result.code);
      setCodeDraft(result.code);
      setCodeMessage('Café code saved. Existing signed-in devices remain active.');
    } catch {
      setCodeMessage('Use 3–32 letters, numbers, or hyphens. The code must be unique.');
    } finally {
      setCodeBusy(false);
    }
  };

  const regenerateCode = async () => {
    setCodeBusy(true);
    setCodeMessage('');
    try {
      const result = await regenerateWaiterCode();
      setWaiterCode(result.code);
      setCodeDraft(result.code);
      setCodeMessage('New café code generated. The previous code can no longer set up new devices.');
    } catch {
      setCodeMessage('Could not regenerate the café code. Please try again.');
    } finally {
      setCodeBusy(false);
    }
  };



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

            <section className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">
              <div className="p-5 border-b border-border flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-ink text-sm">Waiter app café code</h2>
                  <p className="text-ink-soft text-xs mt-1">Give this code to floor staff before they sign in to SwadLink Waiter.</p>
                </div>
                <span className="rounded-full bg-forest-light px-2.5 py-1 text-xs font-semibold text-forest">Owner controlled</span>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <Label>Café code</Label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      aria-label="Waiter café code"
                      value={codeDraft}
                      onChange={(event) => setCodeDraft(event.target.value)}
                      placeholder="e.g. mountain-brew"
                      minLength={3}
                      maxLength={32}
                      className="h-11 flex-1 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-paper text-ink font-mono text-sm transition-colors"
                    />
                    <button
                      type="button"
                      disabled={codeBusy || !codeDraft.trim()}
                      onClick={saveWaiterCode}
                      className="h-11 rounded-xl bg-saffron px-4 text-sm font-semibold text-white hover:bg-saffron-dark disabled:opacity-50"
                    >
                      Save code
                    </button>
                    <button
                      type="button"
                      disabled={codeBusy}
                      onClick={regenerateCode}
                      className="h-11 rounded-xl border border-border px-4 text-sm font-semibold text-ink hover:bg-paper-dark disabled:opacity-50 inline-flex items-center justify-center gap-2"
                    >
                      <RefreshCw size={15} className={codeBusy ? 'animate-spin' : ''} /> Regenerate
                    </button>
                    <button
                      type="button"
                      disabled={!waiterCode}
                      onClick={async () => {
                        await navigator.clipboard?.writeText(waiterCode);
                        setCodeMessage('Café code copied.');
                      }}
                      className="h-11 rounded-xl border border-border px-4 text-sm font-semibold text-ink hover:bg-paper-dark disabled:opacity-50 inline-flex items-center justify-center gap-2"
                    >
                      <Copy size={15} /> Copy
                    </button>
                  </div>
                  <p className="text-xs text-ink-soft mt-2">3–32 letters, numbers, or hyphens. Codes are unique across SwadLink.</p>
                  {codeMessage && <p role="status" className="text-sm text-ink-soft mt-2">{codeMessage}</p>}
                </div>

                <div className="rounded-2xl border border-border bg-paper-dark p-5 print:border-2 print:border-black">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft">Staff onboarding card</p>
                  <h3 className="font-fraunces text-xl font-bold text-ink mt-2">{form.name || 'Your café'}</h3>
                  <p className="text-sm text-ink-soft mt-1">Open SwadLink Waiter and enter this café code:</p>
                  <p className="font-mono text-2xl font-bold tracking-wider text-forest mt-3">{waiterCode || 'Loading...'}</p>
                  <p className="text-xs text-ink-soft mt-2">Staff then sign in using their Staff ID and password.</p>
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="text-sm font-semibold text-saffron hover:text-saffron-dark"
                >
                  Download / print onboarding card
                </button>
              </div>
            </section>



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

                  helperText="Shown as the large customer menu hero image. Wide photos work best."

                  minHeightClass="min-h-40"

                />



                <ImageUploadField

                  label="Cafe logo"

                  value={form.logo_url || null}

                  onChange={(url) => setForm({ ...form, logo_url: url || undefined })}

                  previewAlt={form.name ? `${form.name} logo` : 'Cafe logo'}

                  helperText="Shown as the small badge on the customer menu hero and in the live preview. Square images work best."

                  minHeightClass="min-h-28"

                  imageClassName="object-contain p-3 bg-white"

                />

              </div>

            </section>



            <section className="bg-paper rounded-2xl border border-border shadow-card p-5 flex items-start gap-4">
              <div className="w-11 h-11 rounded-2xl bg-saffron-light flex items-center justify-center shrink-0">
                <ArrowRight size={18} className="text-saffron" />
              </div>
              <div className="min-w-0">
                <h2 className="font-semibold text-ink text-sm">Customer View</h2>
                <p className="text-ink-soft text-xs mt-1 leading-relaxed">Move menu styling, copy, and visibility changes to the dedicated customer view editor. It includes a live preview and keeps this cafe profile focused on public identity.</p>
                <a href="/owner/customer-view" className="inline-flex mt-3 items-center gap-1.5 text-sm font-semibold text-saffron hover:text-saffron-dark">Open customer view <ArrowRight size={14} /></a>
              </div>
            </section>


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




