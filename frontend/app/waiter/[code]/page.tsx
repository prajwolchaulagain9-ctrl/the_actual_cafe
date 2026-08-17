import Link from 'next/link';
import { db } from '@/lib/db';
import { notFound } from 'next/navigation';

export default async function WaiterInstallPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params; const cafe = await db.cafe.findUnique({ where: { waiter_access_code: code.toLowerCase() }, include: { settings: true } }); if (!cafe || !cafe.is_active) notFound();
  return <main className="min-h-dvh bg-paper-dark flex items-center justify-center p-6"><section className="w-full max-w-md rounded-3xl border border-border bg-paper p-7 shadow-xl"><p className="text-sm font-semibold text-forest">SwadLink Waiter</p><h1 className="mt-2 text-3xl font-bold text-ink">Join {cafe.name}</h1><p className="mt-3 text-ink-soft">Install the waiter app and use this café code during setup.</p><div className="mt-6 rounded-2xl bg-forest-light p-5 text-center"><p className="text-xs uppercase tracking-widest text-forest">Café code</p><p className="mt-2 font-mono text-2xl font-bold text-forest">{cafe.waiter_access_code}</p></div><a className="mt-6 block rounded-xl bg-forest px-5 py-3 text-center font-semibold text-white" href={`swadlinkwaiter://setup?code=${cafe.waiter_access_code}`}>Open SwadLink Waiter</a><Link className="mt-3 block text-center text-sm text-ink-soft underline" href="/">Back to SwadLink</Link></section></main>
}
