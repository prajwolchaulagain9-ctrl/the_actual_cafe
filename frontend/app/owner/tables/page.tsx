'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ChevronUp, Copy, Download, Edit, Loader2, Plus, QrCode,
  RefreshCw, Users, CheckCircle2, MapPin, LayoutGrid,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { regenerateTableQr } from '@/lib/services/qrService';
import { createTable, listTables, type Table } from '@/lib/services/tableService';
import StatusBadge, { type BadgeStatus } from '@/components/shared/StatusBadge';
import FeatureGate from '@/components/shared/FeatureGate';
import LoadError from '@/components/shared/LoadError';

// Group tables by floor/zone
function groupByFloor(tables: Table[]): Record<string, Table[]> {
  return tables.reduce((acc, t) => {
    const zone = t.floor || 'Main';
    (acc[zone] = acc[zone] || []).push(t);
    return acc;
  }, {} as Record<string, Table[]>);
}

function TablesContent() {
  const [tables, setTables] = useState<Table[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', capacity: 4, floor: 'Main' });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [quickSetup, setQuickSetup] = useState<{ count: string } | null>(null);
  const [quickCreating, setQuickCreating] = useState(false);
  const [activeFloor, setActiveFloor] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const loadTables = () => {
    listTables().then((rows) => {
      setTables(rows);
      setLoadError(null);
      if (rows.length === 0) setQuickSetup((prev) => prev ?? { count: '10' });
    }).catch(() => setLoadError('Could not load tables.'));
  };

  useEffect(loadTables, []);

  // Set initial active floor when tables load
  useEffect(() => {
    if (tables.length > 0 && !activeFloor) {
      const floors = Array.from(new Set(tables.map(t => t.floor || 'Main')));
      setActiveFloor(floors[0]);
    }
  }, [tables, activeFloor]);

  const runQuickSetup = async () => {
    if (!quickSetup) return;
    const n = Math.min(100, Math.max(1, Number(quickSetup.count) || 1));
    setQuickCreating(true);
    try {
      for (let i = 1; i <= n; i++) {
        await createTable({ name: `Table ${i}`, capacity: 4, floor: 'Main' });
      }
      setQuickSetup(null);
      loadTables();
    } finally {
      setQuickCreating(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await createTable({ name: form.name, capacity: form.capacity, floor: form.floor });
      setForm({ name: '', capacity: 4, floor: 'Main' });
      setShowForm(false);
      loadTables();
    } finally {
      setSaving(false);
    }
  };

  const copyQr = async (table: Table) => {
    const url = `${window.location.origin}/qr/${table.qr_token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(table.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const downloadQr = (table: Table) => {
    const canvas = document.getElementById(`qr-canvas-${table.id}`) as HTMLCanvasElement;
    if (canvas) {
      const link = document.createElement('a');
      link.download = `table-${table.name.replace(/\s+/g, '-').toLowerCase()}-qr.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    }
  };

  const regenerate = async (table: Table) => {
    setRegeneratingId(table.id);
    try {
      await regenerateTableQr(table.id);
      loadTables();
    } finally {
      setRegeneratingId(null);
    }
  };

  const getQrUrl = (table: Table) =>
    typeof window !== 'undefined'
      ? `${window.location.origin}/qr/${table.qr_token}`
      : `/qr/${table.qr_token}`;

  const grouped = groupByFloor(tables);
  const floors = Object.keys(grouped).sort();
  const displayFloor = activeFloor || floors[0] || 'Main';
  const displayTables = grouped[displayFloor] || [];

  return (
    <div className="min-h-screen bg-paper pb-20">

      {/* Quick-setup banner */}
      {quickSetup && (
        <div className="bg-gradient-to-r from-saffron/10 to-amber-50 border-b border-saffron/20 px-5 md:px-8 py-4">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1 min-w-0">
              <p className="font-bold text-ink flex items-center gap-2"><LayoutGrid size={16} className="text-saffron" /> Quick Setup</p>
              <p className="text-sm text-ink-soft mt-0.5">
                How many tables does your cafe have? QR codes are auto-generated for each.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="number" min={1} max={100}
                value={quickSetup.count}
                onChange={(e) => setQuickSetup({ count: e.target.value })}
                className="h-10 w-20 rounded-xl border border-border px-3 text-sm font-semibold text-ink outline-none focus:border-saffron bg-paper"
                placeholder="10"
              />
              <button
                onClick={runQuickSetup}
                disabled={quickCreating}
                className="h-10 px-4 bg-saffron text-white rounded-xl text-sm font-bold flex items-center gap-2 disabled:opacity-60"
              >
                {quickCreating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                {quickCreating ? 'Creating…' : 'Create Tables'}
              </button>
              <button onClick={() => setQuickSetup(null)}
                className="h-10 w-10 rounded-xl border border-border text-ink-soft hover:text-ink flex items-center justify-center text-lg"
                aria-label="Dismiss">✕</button>
            </div>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
        <div className="max-w-6xl mx-auto flex items-start justify-between gap-4">
          <div>
            <h1 className="font-fraunces text-2xl font-bold text-ink">Tables & QR Codes</h1>
            <p className="text-ink-soft text-sm mt-1">
              {tables.length} table{tables.length !== 1 ? 's' : ''} · {floors.length} zone{floors.length !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            onClick={() => {
              setShowForm((v) => !v);
              setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
            }}
            className="flex items-center gap-2 bg-saffron text-white rounded-xl px-4 py-2.5 font-semibold hover:bg-saffron/90 transition-colors shadow-sm shrink-0"
          >
            {showForm ? <ChevronUp size={17} /> : <Plus size={17} />}
            {showForm ? 'Cancel' : 'Add Table'}
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-6">

        {/* Add Table Form */}
        <div
          ref={formRef}
          className={`overflow-hidden transition-all duration-300 ${showForm ? 'max-h-[600px] opacity-100 mb-6' : 'max-h-0 opacity-0 mb-0'}`}
        >
          <div className="bg-paper rounded-2xl border border-border shadow-sm p-5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-4">New Table</p>
            <form onSubmit={submit}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink-soft">Table Name *</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Table 1, Window Seat"
                    className="h-11 px-3 rounded-xl border border-border outline-none focus:border-saffron bg-paper text-ink text-sm transition-colors"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink-soft">Capacity</label>
                  <input
                    type="number" min={1} max={50}
                    value={form.capacity}
                    onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                    className="h-11 px-3 rounded-xl border border-border outline-none focus:border-saffron bg-paper text-ink text-sm transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink-soft">Floor / Zone</label>
                  <input
                    value={form.floor}
                    onChange={(e) => setForm({ ...form, floor: e.target.value })}
                    placeholder="e.g. Main, Rooftop, Ground"
                    className="h-11 px-3 rounded-xl border border-border outline-none focus:border-saffron bg-paper text-ink text-sm transition-colors"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit" disabled={saving}
                  className="flex items-center gap-2 bg-saffron text-white rounded-xl px-5 py-2.5 font-semibold hover:bg-saffron/90 transition-colors disabled:opacity-60"
                >
                  {saving ? <Loader2 size={17} className="animate-spin" /> : <Plus size={17} />}
                  {saving ? 'Creating…' : 'Create Table'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {loadError && <LoadError message={loadError} onRetry={loadTables} />}

        {/* Empty State */}
        {tables.length === 0 && !quickSetup && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-2xl bg-saffron/10 flex items-center justify-center mb-4">
              <QrCode size={30} className="text-saffron" />
            </div>
            <h2 className="font-fraunces text-xl font-bold text-ink mb-1">No tables configured yet</h2>
            <p className="text-ink-soft text-sm mb-6 max-w-xs">
              Add your first table to generate scannable QR codes for your guests.
            </p>
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 bg-saffron text-white rounded-xl px-5 py-2.5 font-semibold hover:bg-saffron/90 transition-colors"
            >
              <Plus size={17} /> Add Your First Table
            </button>
          </div>
        )}

        {/* Floor / Zone Tab Bar */}
        {floors.length > 0 && (
          <div className="flex gap-2 flex-wrap mb-6">
            {floors.map(floor => (
              <button
                key={floor}
                onClick={() => setActiveFloor(floor)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  displayFloor === floor
                    ? 'bg-saffron text-white shadow-sm'
                    : 'bg-paper border border-border text-ink-soft hover:text-ink hover:bg-paper-dark'
                }`}
              >
                <MapPin size={13} />
                {floor}
                <span className={`ml-1 text-xs font-bold px-1.5 py-0.5 rounded-full ${displayFloor === floor ? 'bg-white/20' : 'bg-paper-dark'}`}>
                  {grouped[floor].length}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Tables Grid */}
        {displayTables.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {displayTables.map((table) => {
              const qrUrl = getQrUrl(table);
              const isCopied = copiedId === table.id;
              const isRegenerating = regeneratingId === table.id;

              return (
                <div
                  key={table.id}
                  className="bg-paper rounded-2xl border border-border shadow-sm p-5 flex flex-col hover:-translate-y-0.5 hover:shadow-md hover:border-saffron/30 transition-all duration-200"
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1 min-w-0">
                      <h2 className="font-fraunces text-xl font-bold text-ink leading-tight truncate">
                        {table.name}
                      </h2>
                      <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
                        {table.floor && (
                          <span className="bg-paper-dark text-ink-soft text-xs rounded-full px-2 py-0.5 font-medium flex items-center gap-1">
                            <MapPin size={10} /> {table.floor}
                          </span>
                        )}
                        <span className="bg-paper-dark text-ink-soft text-xs rounded-full px-2 py-0.5 font-medium flex items-center gap-1">
                          <Users size={10} /> {table.capacity} seats
                        </span>
                        <StatusBadge status={table.status as BadgeStatus} size="sm" />
                      </div>
                    </div>
                  </div>

                  {/* QR Code */}
                  <div className="flex justify-center mb-4">
                    <div className="rounded-2xl border border-border p-3 bg-white inline-block shadow-sm">
                      <QRCodeCanvas
                        id={`qr-canvas-${table.id}`}
                        value={qrUrl}
                        size={148}
                        level="Q"
                        includeMargin={false}
                      />
                    </div>
                  </div>

                  {/* QR URL */}
                  <div className="rounded-xl bg-paper-dark border border-border px-3 py-2 text-[11px] text-ink-soft break-all text-center leading-relaxed mb-4 font-mono">
                    {qrUrl}
                  </div>

                  {/* Action Row */}
                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <button
                      onClick={() => copyQr(table)}
                      className={`flex items-center justify-center gap-1.5 h-10 rounded-xl text-sm font-semibold transition-colors border ${
                        isCopied
                          ? 'border-forest bg-forest/5 text-forest'
                          : 'border-border text-ink-soft hover:bg-paper-dark'
                      }`}
                    >
                      {isCopied ? <CheckCircle2 size={15} /> : <Copy size={15} />}
                      {isCopied ? 'Copied!' : 'Copy URL'}
                    </button>

                    <button
                      onClick={() => downloadQr(table)}
                      className="flex items-center justify-center gap-1.5 h-10 rounded-xl border border-saffron/50 text-saffron text-sm font-semibold hover:bg-saffron/5 transition-colors"
                    >
                      <Download size={15} />
                      Download
                    </button>

                    <button
                      onClick={() => regenerate(table)}
                      disabled={isRegenerating}
                      className="flex items-center justify-center gap-1.5 h-10 rounded-xl border border-border text-ink-soft text-sm font-semibold hover:bg-paper-dark transition-colors disabled:opacity-60"
                    >
                      <RefreshCw size={15} className={isRegenerating ? 'animate-spin' : ''} />
                      {isRegenerating ? 'Regenerating…' : 'Regenerate'}
                    </button>

                    <button className="flex items-center justify-center gap-1.5 h-10 rounded-xl border border-border text-ink-soft text-sm font-semibold hover:bg-paper-dark transition-colors">
                      <Edit size={15} />
                      Edit
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function OwnerTablesPage() {
  return (
    <FeatureGate feature="tables">
      <TablesContent />
    </FeatureGate>
  );
}
