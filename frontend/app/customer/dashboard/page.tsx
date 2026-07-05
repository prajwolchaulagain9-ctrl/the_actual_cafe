'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { LogOut, Flame, UtensilsCrossed, ChevronRight, Navigation, MapPin, Gift } from 'lucide-react';
import { getPublicMenu, type CafePublic } from '@/lib/services/cafeService';
import { getMe } from '@/lib/services/authService';
import { getMyLoyalty, type LoyaltySummary } from '@/lib/services/loyaltyService';
import { logout as logoutRequest } from '@/lib/services/authService';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';
import { useRouter } from 'next/navigation';
import { getMyStreak, type StreakData } from '@/lib/services/streakService';
import { getScanSession } from '@/lib/qrSession';
import api from '@/lib/api';
import { listMyOrders, type OrderResponse } from '@/lib/services/orderService';

function PtsBadge({ balance }: { balance: number }) {
  return (
    <div className="flex items-center gap-1.5 bg-saffron-light rounded-xl px-3 py-2">
      <Gift size={14} className="text-saffron" />
      <span className="font-bold text-sm text-saffron">{balance.toLocaleString()} pts</span>
    </div>
  );
}

function StreakBadge({ streak }: { streak: number }) {
  return (
    <div className="flex items-center gap-1.5 bg-turmeric-light rounded-xl px-3 py-2">
      <Flame size={14} className="text-turmeric" />
      <span className="font-bold text-sm text-ink">{streak}-day streak</span>
    </div>
  );
}

export default function CustomerDashboardPage() {
  const router = useRouter();
  const { logout } = useAuthStore();

  const [cafe, setCafe] = useState<CafePublic | null>(null);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [loyalty, setLoyalty] = useState<LoyaltySummary | null>(null);
  const [streak, setStreak] = useState<StreakData | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const qrSession = getScanSession();

    Promise.all([
      qrSession ? getPublicMenu(qrSession.tableId).then((menu) => menu.cafe).catch(() => null) : Promise.resolve(null),
      getMe()
        .then(async (user) => {
          if (user.role !== 'customer') return null;
          if (qrSession) {
            await api.post('/scans/record', { qr_token: qrSession.qrToken, table_id: qrSession.tableId });
            // Do NOT clear the session — CustomerLayout checks it on every navigation.
          }
          return user.name;
        })
        .catch(() => null),
      getMyLoyalty().catch(() => null),
      getMyStreak().catch(() => null),
      listMyOrders().catch(() => []),
    ])
      .then(([profile, name, loyaltyData, streakData, orders]) => {
        setCafe(profile);
        setCustomerName(name);
        setLoyalty(loyaltyData);
        setStreak(streakData);
        setRecentOrders((orders as OrderResponse[]).slice(0, 3));
      })
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = async () => {
    try { await logoutRequest(); } catch { /* ignore */ }
    finally {
      const role = useAuthStore.getState().user?.role;
      const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
      logout();
      import('@/lib/qrSession').then(({ clearScanSession: cs }) => cs());
      router.push(logoutRouteForRole(role, cafeLoginToken));
    }
  };

  const activeOrders = recentOrders.filter((o) =>
    ['pending', 'confirmed', 'preparing'].includes(o.status)
  );

  return (
    <main className="min-h-screen bg-paper font-jakarta">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-border">
        <div className="max-w-lg mx-auto h-14 px-4 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 bg-saffron rounded-full flex items-center justify-center shrink-0">
              <UtensilsCrossed size={14} className="text-white" />
            </div>
            <span className="font-fraunces font-bold text-base text-ink truncate">
              {cafe?.name || 'Swad Link'}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-ink-soft hover:text-ink transition-colors min-h-11 min-w-11 justify-end"
            aria-label="Log out"
          >
            <LogOut size={18} />
            <span className="text-sm font-medium hidden sm:block">Log out</span>
          </button>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {/* Welcome */}
        <section>
          <h1 className="font-fraunces text-3xl font-bold text-ink leading-tight">
            {loading
              ? 'Welcome back.'
              : customerName
              ? `Hey, ${customerName.split(' ')[0]}.`
              : 'Welcome.'}
          </h1>
          <p className="text-ink-soft text-sm mt-1">
            {cafe?.name ? `At ${cafe.name}` : 'Ready to order?'}
          </p>
        </section>

        {/* Stats row */}
        {!loading && (loyalty || streak) && (
          <section className="flex gap-3 flex-wrap">
            {loyalty && <PtsBadge balance={loyalty.balance} />}
            {streak && streak.current_streak > 0 && <StreakBadge streak={streak.current_streak} />}
          </section>
        )}

        {/* Active order banner */}
        {activeOrders.length > 0 && (
          <section>
            <div className="bg-saffron rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-white/80 text-xs font-semibold uppercase tracking-wide">Active Order</p>
                <p className="text-white font-bold text-base mt-0.5">
                  #{activeOrders[0].id.slice(0, 8).toUpperCase()}
                </p>
                <p className="text-white/80 text-xs capitalize mt-0.5">{activeOrders[0].status}</p>
              </div>
              <Link
                href={`/customer/track/${activeOrders[0].id}`}
                className="flex items-center gap-1.5 bg-white/20 hover:bg-white/30 text-white rounded-xl px-4 py-2.5 text-sm font-bold transition-colors"
              >
                <Navigation size={14} />
                Track
              </Link>
            </div>
          </section>
        )}

        {/* Browse menu CTA */}
        <section>
          <Link
            href="/customer/menu"
            className="flex items-center justify-between bg-ink rounded-2xl p-5 hover:bg-ink/90 transition-colors group"
          >
            <div>
              <p className="text-white/70 text-xs font-semibold uppercase tracking-wide">Today</p>
              <h2 className="font-fraunces text-xl font-bold text-white mt-0.5">Browse Menu</h2>
              <p className="text-white/60 text-sm mt-0.5">Order your favorites</p>
            </div>
            <div className="w-12 h-12 bg-saffron rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <UtensilsCrossed size={22} className="text-white" />
            </div>
          </Link>
        </section>

        {/* Recent orders */}
        {recentOrders.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-base text-ink">Recent Orders</h2>
              <Link href="/customer/orders" className="text-saffron text-sm font-semibold flex items-center gap-0.5">
                See all <ChevronRight size={14} />
              </Link>
            </div>
            <div className="space-y-2">
              {recentOrders.map((order) => {
                const isActive = ['pending', 'confirmed', 'preparing'].includes(order.status);
                return (
                  <div
                    key={order.id}
                    className="bg-paper border border-border rounded-2xl p-4 flex items-center justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-ink">
                        #{order.id.slice(0, 8).toUpperCase()}
                      </p>
                      <p className="text-xs text-ink-soft mt-0.5">
                        {order.items.length} item{order.items.length !== 1 ? 's' : ''} · Rs{' '}
                        {Number(order.grand_total).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-pill ${
                          isActive
                            ? 'bg-saffron-light text-saffron'
                            : order.status === 'served'
                            ? 'bg-forest-light text-forest'
                            : 'bg-paper-dark text-ink-soft'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Cafe info */}
        {cafe && (
          <section className="bg-paper border border-border rounded-2xl overflow-hidden">
            {cafe.image_url && (
              <div className="relative h-32 w-full">
                <Image
                  src={cafe.image_url}
                  alt={cafe.name}
                  fill
                  sizes="100vw"
                  className="object-cover"
                />
              </div>
            )}
            <div className="p-4">
              <h3 className="font-fraunces text-lg font-bold text-ink">{cafe.name}</h3>
              {cafe.description && (
                <p className="text-ink-soft text-sm mt-1 line-clamp-2">{cafe.description}</p>
              )}
              {cafe.address && (
                <p className="flex items-center gap-1.5 text-xs text-ink-soft mt-3">
                  <MapPin size={12} className="text-saffron shrink-0" />
                  {cafe.address}
                </p>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
