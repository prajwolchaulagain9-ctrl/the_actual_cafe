'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Phone, UserRound } from 'lucide-react';
import { getMe, updateMyProfile } from '@/lib/services/authService';
import { useAuthStore } from '@/store/authStore';

export default function CompleteCustomerProfilePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuthStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const next = searchParams?.get('next') || '/customer/menu';

  useEffect(() => {
    let cancelled = false;
    getMe()
      .then((user) => {
        if (cancelled) return;
        if (user.role !== 'customer') {
          router.replace('/qr-gate');
          return;
        }
        if (user.phone) {
          router.replace(next);
          return;
        }
        if (user.name) setName(user.name);
        setUser({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role.toUpperCase() as 'CUSTOMER',
          cafe_id: user.cafe_id,
        });
      })
      .catch(() => router.replace('/auth/login'))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [next, router, setUser]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (phone && !/^(97|98)\d{8}$/.test(phone)) {
      setError('Enter a valid Nepali mobile number.');
      return;
    }
    if (!name.trim() && !phone) {
      setError('Please enter at least your name or phone number.');
      return;
    }
    setSaving(true);
    try {
      const user = await updateMyProfile({
        name: name.trim() || undefined,
        phone: phone || undefined,
      });
      setUser({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role.toUpperCase() as 'CUSTOMER',
        cafe_id: user.cafe_id,
      });
      router.replace(next);
    } catch {
      setError('Could not save your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-paper flex items-center justify-center px-4">
        <Loader2 size={26} className="animate-spin text-saffron" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-paper flex items-center justify-center px-4 font-jakarta">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-paper border border-border rounded-2xl shadow-card p-6">
        <div className="w-12 h-12 rounded-xl bg-saffron-light text-saffron flex items-center justify-center mb-4">
          <UserRound size={22} />
        </div>
        <h1 className="font-fraunces text-2xl font-bold text-ink">Complete Profile</h1>
        <p className="mt-1 text-sm text-ink-soft">Add your details so this cafe can recognize your visits and rewards.</p>

        <label className="mt-5 block text-xs font-bold uppercase tracking-widest text-ink-soft" htmlFor="customer-name">
          Full Name
        </label>
        <div className="mt-2 relative">
          <UserRound size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            id="customer-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            placeholder="Your name"
            className="w-full h-12 rounded-xl border border-border bg-paper pl-10 pr-3 text-ink outline-none focus:border-saffron"
          />
        </div>

        <label className="mt-5 block text-xs font-bold uppercase tracking-widest text-ink-soft" htmlFor="customer-phone">
          Phone Number
        </label>
        <div className="mt-2 relative">
          <Phone size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            id="customer-phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
            inputMode="numeric"
            autoComplete="tel"
            placeholder="98XXXXXXXX"
            className="w-full h-12 rounded-xl border border-border bg-paper pl-10 pr-3 text-ink outline-none focus:border-saffron"
          />
        </div>
        {error && <p className="mt-3 text-sm text-crimson">{error}</p>}
        {!error && phone.length > 0 && phone.length < 10 && (
          <p className="mt-2 text-xs text-ink-soft">{10 - phone.length} more digits needed</p>
        )}
        {!error && phone.length === 10 && /^(97|98)\d{8}$/.test(phone) && (
          <p className="mt-2 text-xs text-forest">Valid Nepal mobile number</p>
        )}
        {!error && phone.length === 10 && !/^(97|98)\d{8}$/.test(phone) && (
          <p className="mt-2 text-xs text-crimson">Must start with 97 or 98</p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="mt-5 w-full h-12 rounded-xl bg-saffron text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-70"
        >
          {saving && <Loader2 size={17} className="animate-spin" />}
          Save and Continue
        </button>

        <button
          type="button"
          onClick={() => router.replace(next)}
          className="mt-3 w-full text-center text-sm font-medium text-ink-soft hover:text-saffron transition-colors"
        >
          Skip for now
        </button>
      </form>
    </main>
  );
}
