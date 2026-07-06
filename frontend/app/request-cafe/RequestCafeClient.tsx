'use client';

/* eslint-disable @next/next/no-img-element */

import { FormEvent, MouseEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CheckCircle2, Coffee, Crosshair, Loader2, MapPin, Minus, Navigation, Plus, Search, Zap } from 'lucide-react';
import { submitCafeRequest } from '@/lib/services/cafeRequestService';

type ErrorShape = { response?: { status?: number; data?: { error?: { message?: string }; detail?: { message?: string } } } };
type LatLng = { lat: number; lng: number };
type Tile = { key: string; left: number; top: number; url: string };
type SearchResult = { lat: number; lng: number; label: string };
type PlanTier = 'trial' | 'starter' | 'growth' | 'business';

const PLAN_META: Record<PlanTier, { label: string; title: string; description: string }> = {
  trial: { label: 'Free trial', title: 'Get a free trial', description: 'Try the full system with a temporary trial plan.' },
  starter: { label: 'Starter', title: 'Starter plan request', description: 'For simple menu, QR ordering, staff, and billing setups.' },
  growth: { label: 'Growth', title: 'Growth plan request', description: 'For active dine-in operations with staff workflows.' },
  business: { label: 'Business', title: 'Business plan request', description: 'For cafes that need inventory, loyalty, and custom theme control.' },
};

const VALID_PLANS: PlanTier[] = ['starter', 'growth', 'business', 'trial'];

const TILE_SIZE = 256;
const MAP_WIDTH = 512;
const MAP_HEIGHT = 288;
const DEFAULT_CENTER: LatLng = { lat: 27.7172, lng: 85.324 };

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function latLngToPixel({ lat, lng }: LatLng, zoom: number) {
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const scale = TILE_SIZE * 2 ** zoom;
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale,
  };
}

function pixelToLatLng(x: number, y: number, zoom: number): LatLng {
  const scale = TILE_SIZE * 2 ** zoom;
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

function formatCoords(point: LatLng) {
  return `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`;
}

function buildTiles(center: LatLng, zoom: number): Tile[] {
  const centerPixel = latLngToPixel(center, zoom);
  const startX = Math.floor((centerPixel.x - MAP_WIDTH / 2) / TILE_SIZE);
  const endX = Math.floor((centerPixel.x + MAP_WIDTH / 2) / TILE_SIZE);
  const startY = Math.floor((centerPixel.y - MAP_HEIGHT / 2) / TILE_SIZE);
  const endY = Math.floor((centerPixel.y + MAP_HEIGHT / 2) / TILE_SIZE);
  const maxTile = 2 ** zoom;
  const tiles: Tile[] = [];

  for (let x = startX; x <= endX; x += 1) {
    for (let y = startY; y <= endY; y += 1) {
      if (y < 0 || y >= maxTile) continue;
      const wrappedX = ((x % maxTile) + maxTile) % maxTile;
      tiles.push({
        key: `${zoom}-${x}-${y}`,
        left: x * TILE_SIZE - centerPixel.x + MAP_WIDTH / 2,
        top: y * TILE_SIZE - centerPixel.y + MAP_HEIGHT / 2,
        url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${y}.png`,
      });
    }
  }

  return tiles;
}

type RequestCafeClientProps = { requestedPlan: string };

export default function RequestCafeClient({ requestedPlan }: RequestCafeClientProps) {
  const [form, setForm] = useState({ cafe_name: '', owner_name: '', owner_email: '', owner_phone: '', whatsapp_number: '', notes: '', table_count: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [mapCenter, setMapCenter] = useState<LatLng>(DEFAULT_CENTER);
  const [selectedLocation, setSelectedLocation] = useState<LatLng | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [zoom, setZoom] = useState(13);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const router = useRouter();
  const normalizedPlan = requestedPlan.toLowerCase() as PlanTier;
  const selectedPlan = VALID_PLANS.includes(normalizedPlan) ? normalizedPlan : null;
  const planMeta = selectedPlan ? PLAN_META[selectedPlan] : null;

  useEffect(() => {
    if (!selectedPlan) {
      router.replace('/pricing');
    }
  }, [selectedPlan, router]);

  const tiles = useMemo(() => buildTiles(mapCenter, zoom), [mapCenter, zoom]);
  const markerOffset = selectedLocation ? latLngToPixel(selectedLocation, zoom) : null;
  const centerPixel = useMemo(() => latLngToPixel(mapCenter, zoom), [mapCenter, zoom]);

  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 3) {
      setSearchResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const url = new URL('https://nominatim.openstreetmap.org/search');
        url.searchParams.set('format', 'jsonv2');
        url.searchParams.set('q', query);
        url.searchParams.set('limit', '5');
        url.searchParams.set('addressdetails', '1');
        url.searchParams.set('countrycodes', 'np');

        const response = await fetch(url.toString(), {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) return;
        const data = (await response.json()) as Array<{ lat: string; lon: string; display_name: string }>;
        setSearchResults(
          data.map((item) => ({
            lat: Number(item.lat),
            lng: Number(item.lon),
            label: item.display_name,
          })),
        );
      } catch {
        if (!controller.signal.aborted) setSearchResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const moveMap = (dx: number, dy: number) => {
    const current = latLngToPixel(mapCenter, zoom);
    setMapCenter(pixelToLatLng(current.x + dx, current.y + dy, zoom));
  };

  const selectLocation = (point: LatLng, label?: string) => {
    setSelectedLocation(point);
    setSelectedLabel(label ?? null);
    setMapCenter(point);
    setZoom((value) => Math.max(value, 15));
    setSearchResults([]);
    setSearchQuery('');
  };

  const handleMapClick = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = centerPixel.x + (event.clientX - rect.left) - rect.width / 2;
    const y = centerPixel.y + (event.clientY - rect.top) - rect.height / 2;
    selectLocation(pixelToLatLng(x, y, zoom));
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Location access is not supported in this browser.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        selectLocation(point, 'Current location');
        setLocating(false);
      },
      () => {
        setError('Could not access your current location. Search and select it on the map instead.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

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
        location: selectedLocation ? formatCoords(selectedLocation) : undefined,
        notes: form.notes.trim() || undefined,
        table_count: form.table_count ? Number(form.table_count) : undefined,
        requested_plan_tier: selectedPlan ?? 'trial',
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

  const markerStyle = markerOffset
    ? {
        left: markerOffset.x - centerPixel.x + MAP_WIDTH / 2,
        top: markerOffset.y - centerPixel.y + MAP_HEIGHT / 2,
      }
    : null;

  if (!selectedPlan || !planMeta) return null;

  return (
    <main className="min-h-screen bg-paper px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-ink mb-6">
          <Coffee size={18} /> Swad Link
        </Link>

        {submitted ? (
          <section className="bg-paper border border-border rounded-lg p-6 shadow-sm">
            <div className="h-12 w-12 rounded-full bg-forest-light text-forest flex items-center justify-center mb-4">
              <CheckCircle2 size={26} />
            </div>
            <h1 className="text-2xl font-bold text-ink">Request received!</h1>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Thank you, <strong className="text-ink">{form.owner_name}</strong>. We received your request for <strong className="text-ink">{form.cafe_name}</strong>. Our team will review your details and reach you at <strong className="text-ink">{form.owner_email}</strong> within 24 hours.
            </p>
            <div className="mt-4 rounded-xl border border-saffron/30 bg-saffron/5 px-4 py-3 flex items-start gap-3">
              <Zap size={16} className="shrink-0 mt-0.5 text-saffron" />
              <p className="text-sm text-ink-soft">
                Once approved, your cafe will be activated on the <strong className="text-ink">{planMeta.label}</strong> plan you requested.
              </p>
            </div>
            <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-saffron px-4 text-white font-semibold">
              Back to home
            </Link>
          </section>
        ) : (
          <section className="bg-paper border border-border rounded-lg p-6 shadow-sm">
            <div className="mb-4 rounded-xl border border-saffron/30 bg-saffron/5 px-4 py-3 flex items-start gap-3">
              <Zap size={16} className="shrink-0 mt-0.5 text-saffron" />
              <p className="text-sm text-ink-soft">
                <strong className="text-ink">{planMeta.label}</strong> selected. We&apos;ll receive the request exactly as {selectedPlan}.
              </p>
            </div>
            <div className="inline-flex rounded-full border border-border bg-paper-dark px-3 py-1 text-xs font-semibold text-ink-soft">{planMeta.label}</div>
            <h1 className="mt-3 text-2xl font-bold text-ink">{planMeta.title}</h1>
            <p className="mt-1 text-sm text-ink-soft">{planMeta.description}</p>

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
              <div>
                <label htmlFor="table_count" className="block text-sm font-semibold text-ink mb-1">
                  Number of tables <span className="text-crimson">*</span>
                </label>
                <p className="text-xs text-ink-soft mb-2">Tables will be created with QR codes ready to scan when your cafe is registered.</p>
                <input
                  id="table_count"
                  required
                  type="number"
                  min={1}
                  max={100}
                  value={form.table_count}
                  onChange={(e) => update('table_count', e.target.value)}
                  placeholder="e.g. 10"
                  className="h-12 w-full rounded-lg border border-border px-3 outline-none focus:border-saffron"
                />
              </div>

              <div className="grid gap-2">
                <div className="relative">
                  <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search cafe, area, or landmark" className="h-12 w-full rounded-lg border border-border pl-10 pr-3 outline-none focus:border-saffron" />
                  <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
                </div>
                {(searching || searchResults.length > 0) && (
                  <div className="rounded-lg border border-border bg-paper shadow-sm overflow-hidden">
                    {searching && <div className="px-3 py-2 text-sm text-ink-soft">Searching...</div>}
                    {searchResults.map((result) => (
                      <button
                        key={`${result.lat}-${result.lng}`}
                        type="button"
                        onClick={() => selectLocation({ lat: result.lat, lng: result.lng }, result.label)}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-paper border-t border-border first:border-t-0"
                      >
                        <div className="font-medium text-ink">{result.label}</div>
                        <div className="text-xs text-ink-soft">{formatCoords(result)}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-border overflow-hidden bg-paper">
                <div className="flex items-center justify-between gap-3 border-b border-border bg-paper px-3 py-2">
                  <div className="min-w-0 text-sm text-ink-soft">
                    {selectedLocation ? (
                      <div className="flex flex-col">
                        <span className="font-semibold text-ink">{selectedLabel ?? 'Selected location'}</span>
                        <span>{formatCoords(selectedLocation)}</span>
                      </div>
                    ) : (
                      'Select cafe location'
                    )}
                  </div>
                  <button type="button" onClick={useCurrentLocation} disabled={locating} className="min-h-9 shrink-0 rounded-lg border border-border bg-paper px-3 text-xs font-semibold text-ink inline-flex items-center gap-2 disabled:opacity-60">
                    {locating ? <Loader2 size={15} className="animate-spin" /> : <Navigation size={15} />} Current
                  </button>
                </div>

                <div className="relative mx-auto h-72 max-w-full select-none overflow-hidden bg-paper-dark" style={{ width: MAP_WIDTH }}>
                  <button type="button" aria-label="Select cafe location on map" onClick={handleMapClick} className="absolute inset-0 z-10 cursor-crosshair">
                    <span className="sr-only">Select cafe location</span>
                  </button>
                  {tiles.map((tile) => (
                    <img key={tile.key} src={tile.url} alt="" draggable={false} className="absolute h-64 w-64 max-w-none" style={{ left: tile.left, top: tile.top }} />
                  ))}
                  {markerStyle && (
                    <div className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full text-crimson drop-shadow" style={markerStyle}>
                      <MapPin size={34} fill="currentColor" />
                    </div>
                  )}
                  <div className="absolute right-3 top-3 z-30 grid gap-2">
                    <button type="button" onClick={() => setZoom((value) => clamp(value + 1, 5, 18))} className="h-9 w-9 rounded-lg bg-paper shadow border border-border flex items-center justify-center text-ink" aria-label="Zoom in">
                      <Plus size={17} />
                    </button>
                    <button type="button" onClick={() => setZoom((value) => clamp(value - 1, 5, 18))} className="h-9 w-9 rounded-lg bg-paper shadow border border-border flex items-center justify-center text-ink" aria-label="Zoom out">
                      <Minus size={17} />
                    </button>
                    <button type="button" onClick={() => selectedLocation && setMapCenter(selectedLocation)} disabled={!selectedLocation} className="h-9 w-9 rounded-lg bg-paper shadow border border-border flex items-center justify-center text-ink disabled:opacity-50" aria-label="Center selected location">
                      <Crosshair size={17} />
                    </button>
                  </div>
                  <div className="absolute bottom-3 left-3 z-30 grid grid-cols-3 gap-1">
                    <span />
                    <button type="button" onClick={() => moveMap(0, -180)} className="h-8 w-8 rounded bg-white/95 border border-border text-ink">
                      <ArrowUp size={15} />
                    </button>
                    <span />
                    <button type="button" onClick={() => moveMap(-180, 0)} className="h-8 w-8 rounded bg-white/95 border border-border text-ink">
                      <ArrowLeft size={15} />
                    </button>
                    <button type="button" onClick={() => setMapCenter(DEFAULT_CENTER)} className="h-8 w-8 rounded bg-white/95 border border-border text-ink text-xs">
                      NP
                    </button>
                    <button type="button" onClick={() => moveMap(180, 0)} className="h-8 w-8 rounded bg-white/95 border border-border text-ink">
                      <ArrowRight size={15} />
                    </button>
                    <span />
                    <button type="button" onClick={() => moveMap(0, 180)} className="h-8 w-8 rounded bg-white/95 border border-border text-ink">
                      <ArrowDown size={15} />
                    </button>
                    <span />
                  </div>
                  <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="absolute bottom-1 right-2 z-30 text-[10px] text-ink-soft bg-white/80 px-1 rounded">
                    OpenStreetMap
                  </a>
                </div>
              </div>

              <textarea value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Anything else we should know? (special requirements, staffing, billing, or rollout notes…)" rows={3} className="rounded-lg border border-border px-3 py-3 outline-none focus:border-saffron resize-none" />
              <button disabled={submitting} className="min-h-12 rounded-lg bg-saffron text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-70">
                {submitting ? <Loader2 size={20} className="animate-spin" /> : `Submit ${planMeta.label.toLowerCase()} request`}
              </button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
