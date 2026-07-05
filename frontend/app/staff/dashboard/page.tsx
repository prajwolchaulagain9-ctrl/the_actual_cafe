'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChefHat, ClipboardList, LayoutGrid, ArrowRight, Loader2, NotebookPen, Clock3, RefreshCw } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { createHandoffNote, getShiftSummary, type StaffShiftSummary } from '@/lib/services/staffService';
import { Toast, type ToastType } from '@/components/shared';

const actions = [
  {
    title: 'POS',
    description: 'Create counter orders and send tickets to the kitchen.',
    href: '/staff/pos',
    icon: LayoutGrid,
  },
  {
    title: 'Kitchen',
    description: 'Track pending and preparing orders from the kitchen display.',
    href: '/staff/kitchen',
    icon: ChefHat,
  },
  {
    title: 'Orders',
    description: 'Review recent orders, tables, totals, and served status.',
    href: '/staff/orders',
    icon: ClipboardList,
  },
];

function money(value: string | number) {
  return Number(value || 0);
}

export default function StaffDashboardPage() {
  const role = useAuthStore((state) => state.user?.role);
  const canUseService = !role || ['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'STAFF', 'WAITER'].includes(role);
  const canUseKitchen = !role || ['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'STAFF', 'KITCHEN_STAFF'].includes(role);
  const visibleActions = actions.filter((action) => {
    if (action.href === '/staff/kitchen') return canUseKitchen;
    return canUseService;
  });

  const [summary, setSummary] = useState<StaffShiftSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await getShiftSummary();
      setSummary(data);
    } catch {
      setToast({ msg: 'Could not load shift summary.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const saveNote = async () => {
    if (!note.trim() || savingNote) return;
    setSavingNote(true);
    try {
      const data = await createHandoffNote(note.trim());
      setSummary(data);
      setNote('');
      setToast({ msg: 'Handoff note saved.', type: 'success' });
    } catch {
      setToast({ msg: 'Could not save handoff note.', type: 'error' });
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 max-w-7xl mx-auto pb-24 font-jakarta">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold text-saffron uppercase tracking-widest">Service workspace</p>
        <h1 className="text-2xl md:text-4xl font-bold text-ink font-fraunces leading-tight">Welcome back</h1>
        <p className="text-sm text-ink-soft mt-1 max-w-xl">Open the operational view you need for orders, kitchen flow, or counter service.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-5">
        {visibleActions.map((action) => (
          <Link key={action.href} href={action.href} className="bg-paper border border-border rounded-2xl p-4 md:p-6 shadow-card hover:shadow-lg active:scale-[0.98] transition-all cursor-pointer flex flex-col min-h-[140px] md:min-h-0">
            <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-saffron-light flex items-center justify-center">
              <action.icon size={22} className="text-saffron md:hidden" />
              <action.icon size={26} className="text-saffron hidden md:block" />
            </div>
            <h2 className="text-base md:text-xl font-bold text-ink mt-3 md:mt-4">{action.title}</h2>
            <p className="text-xs md:text-sm text-ink-soft mt-1 flex-1 leading-relaxed">{action.description}</p>
            <div className="flex justify-end mt-3 md:mt-5"><ArrowRight size={18} className="text-saffron" /></div>
          </Link>
        ))}
      </div>

      <div className="bg-paper border border-border rounded-2xl p-5 shadow-card">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-ink flex items-center gap-2"><Clock3 size={18} className="text-saffron" /> Shift Summary</h2>
            <p className="text-sm text-ink-soft mt-1">Live handoff context for the current shift.</p>
          </div>
          <button onClick={() => void load()} className="h-9 px-3 rounded-xl border border-border text-sm font-semibold text-ink flex items-center gap-1.5 hover:bg-paper-dark">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center"><Loader2 size={22} className="animate-spin text-saffron" /></div>
        ) : summary && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-5">
              {[
                ['Orders', summary.today_orders],
                ['Completed', summary.completed_orders],
                ['Pending', summary.pending_orders],
                ['Ready', summary.ready_orders],
                ['Preparing', summary.preparing_orders],
                ['Revenue', `Rs ${money(summary.today_revenue).toLocaleString()}`],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-2xl bg-paper-dark p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">{label}</p>
                  <p className="font-fraunces text-xl font-bold text-ink">{value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-border p-4">
                <p className="font-semibold text-ink mb-3">Recent shift orders</p>
                <div className="space-y-2">
                  {summary.latest_orders.length ? summary.latest_orders.map((order) => (
                    <div key={order.id} className="rounded-xl bg-paper-dark px-3 py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink">#{order.id.slice(0, 8).toUpperCase()}</p>
                        <p className="text-xs text-ink-soft mt-1">{new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {order.item_count} items</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-ink">Rs {money(order.grand_total).toLocaleString()}</p>
                        <p className="text-xs capitalize text-ink-soft">{order.status}</p>
                      </div>
                    </div>
                  )) : <p className="text-sm text-ink-soft">No shift orders yet.</p>}
                </div>
              </div>

              <div className="rounded-2xl border border-border p-4">
                <div className="flex items-center gap-2 mb-3"><NotebookPen size={16} className="text-forest" /><p className="font-semibold text-ink">Handoff notes</p></div>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} className="w-full min-h-28 rounded-xl border border-border p-3 text-sm outline-none focus:border-saffron" placeholder="Leave a note for the next shift: shortages, customer follow-ups, delayed orders..." />
                <button onClick={saveNote} disabled={savingNote || note.trim().length < 3} className="mt-3 h-10 px-4 rounded-xl bg-forest text-white text-sm font-semibold disabled:opacity-60">
                  {savingNote ? 'Saving...' : 'Save handoff note'}
                </button>
                <div className="mt-4 space-y-2">
                  {summary.notes.length ? summary.notes.map((entry, index) => (
                    <div key={`${entry.created_at}-${index}`} className="rounded-xl bg-paper-dark px-3 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold text-ink">{entry.actor_name || 'Staff'}{entry.actor_role ? ` · ${entry.actor_role}` : ''}</p>
                        <p className="text-xs text-ink-soft">{new Date(entry.created_at).toLocaleString()}</p>
                      </div>
                      <p className="text-sm text-ink-soft mt-2">{entry.note}</p>
                    </div>
                  )) : <p className="text-sm text-ink-soft">No handoff notes yet.</p>}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
