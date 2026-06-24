'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Coffee, Loader2 } from 'lucide-react';
import { submitCafeRequest } from '@/lib/services/cafeRequestService';

type ErrorShape = { response?: { status?: number; data?: { error?: { message?: string }; detail?: { message?: string } } } };

export default function RequestCafePage() {
  const [form, setForm] = useState({ cafe_name: '', owner_name: '', owner_email: '', owner_phone: '', whatsapp_number: '', location: '', notes: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await submitCafeRequest({
        cafe_name: form.cafe_name.trim(),
        owner_name: form.owner_name.trim(),
        owner_email: form.owner_email.trim(),
        owner_phone: form.owner_phone.trim() || undefined,
        whatsapp_number: form.whatsapp_number.trim() || undefined,
        location: form.location.trim() || undefined,
        notes: form.notes.trim() || undefined,
      });
      setSubmitted(true);
    } catch (err) {
      const typed = err as ErrorShape;
      if (typed.response?.status === 409) {
        setError('A request from this email is already being reviewed.');
      } else {
        setError(typed.response?.data?.error?.message || typed.response?.data?.detail?.message || 'Could not submit the request. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-paper px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-ink mb-6">
          <Coffee size={18} /> SwadSync
        </Link>

        {submitted ? (
          <section className="bg-white border border-border rounded-lg p-6 shadow-sm">
            <div className="h-12 w-12 rounded-full bg-green-50 text-green-700 flex items-center justify-center mb-4">
              <CheckCircle2 size={26} />
            </div>
            <h1 className="text-2xl font-bold text-ink">Request received</h1>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Thank you, {form.owner_name}. We received your request for {form.cafe_name}. Our team will review your details and reach you at {form.owner_email} shortly.
            </p>
            <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-saffron px-4 text-white font-semibold">
              Back to home
            </Link>
          </section>
        ) : (
          <section className="bg-white border border-border rounded-lg p-6 shadow-sm">
            <h1 className="text-2xl font-bold text-ink">Request a Cafe Account</h1>
            <p className="mt-2 text-sm text-ink-soft">Tell us about your cafe. We review every request before activating a paid workspace.</p>

            {error && (
              <div className="mt-5 rounded-lg border border-crimson/20 bg-crimson-light px-3 py-2 text-sm text-crimson flex gap-2">
                <AlertCircle size={18} className="shrink-0 mt-0.5" /> {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
              <input required value={form.cafe_name} onChange={(e) => update('cafe_name', e.target.value)} placeholder="Cafe name" className="h-12 rounded-lg border border-border px-3 outline-none focus:border-saffron" />
              <input required value={form.owner_name} onChange={(e) => update('owner_name', e.target.value)} placeholder="Your name" className="h-12 rounded-lg border border-border px-3 outline-none focus:border-saffron" />
              <input required type="email" value={form.owner_email} onChange={(e) => update('owner_email', e.target.value)} placeholder="Email address" className="h-12 rounded-lg border border-border px-3 outline-none focus:border-saffron" />
              <input value={form.owner_phone} onChange={(e) => update('owner_phone', e.target.value)} placeholder="Nepal mobile number, optional" className="h-12 rounded-lg border border-border px-3 outline-none focus:border-saffron" />
              <input value={form.whatsapp_number} onChange={(e) => update('whatsapp_number', e.target.value)} placeholder="WhatsApp number, optional" className="h-12 rounded-lg border border-border px-3 outline-none focus:border-saffron" />
              <input value={form.location} onChange={(e) => update('location', e.target.value)} placeholder="Cafe location, optional" className="h-12 rounded-lg border border-border px-3 outline-none focus:border-saffron" />
              <textarea value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Where is it, how many tables, and what kind of cafe is it?" rows={5} className="rounded-lg border border-border px-3 py-3 outline-none focus:border-saffron resize-none" />
              <button disabled={submitting} className="min-h-12 rounded-lg bg-saffron text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-70">
                {submitting ? <Loader2 size={20} className="animate-spin" /> : 'Submit request'}
              </button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
