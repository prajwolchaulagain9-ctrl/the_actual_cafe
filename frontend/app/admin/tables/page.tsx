'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ChevronUp, Copy, Download, Edit, Loader2, Plus, QrCode, RefreshCw, Users, UserCheck,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { regenerateTableQr } from '@/lib/services/qrService';
import { createTable, listTables, updateTable, assignTableStaff, type Table } from '@/lib/services/tableService';
import { listStaff, type StaffMember } from '@/lib/services/staffService';
import StatusBadge, { type BadgeStatus } from '@/components/shared/StatusBadge';
import LoadError from '@/components/shared/LoadError';
import { ConfirmSheet } from '@/components/shared';

export default function AdminTablesPage() {
  const [tables, setTables] = useState<Table[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', capacity: 4, floor: 'Main' });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<Table | null>(null);
  const [editForm, setEditForm] = useState({ name: '', capacity: 4, floor: 'Main' });
  const [editSaving, setEditSaving] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [confirmRegenTable, setConfirmRegenTable] = useState<Table | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const loadTables = () => {
    listTables().then((data) => { setTables(data); setLoadError(null); }).catch(() => setLoadError('Could not load tables.'));
  };

  useEffect(() => {
    loadTables();
    listStaff().then(setStaffList).catch(() => {});
  }, []);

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

  const openEdit = (table: Table) => {
    setEditTarget(table);
    setEditForm({ name: table.name, capacity: table.capacity, floor: table.floor || 'Main' });
  };

  const saveEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editTarget) return;
    setEditSaving(true);
    try {
      const updated = await updateTable(editTarget.id, {
        name: editForm.name,
        capacity: editForm.capacity,
        floor: editForm.floor || null,
      });
      setTables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setEditTarget(null);
    } finally {
      setEditSaving(false);
    }
  };

  const handleAssignStaff = async (tableId: string, staffId: string | null) => {
    setAssigningId(tableId);
    try {
      const updated = await assignTableStaff(tableId, staffId);
      setTables((prev) => prev.map((t) => (t.id === tableId ? updated : t)));
    } catch {
      // ignore — UI stays as-is
    } finally {
      setAssigningId(null);
    }
  };

  const getQrUrl = (table: Table) =>
    typeof window !== 'undefined'
      ? `${window.location.origin}/qr/${table.qr_token}`
      : `/qr/${table.qr_token}`;

  return (
    <div className="min-h-screen bg-paper pb-20">
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
        <div className="max-w-6xl mx-auto flex items-start justify-between gap-4">
          <div>
            <h1 className="font-fraunces text-2xl font-bold text-ink">Tables &amp; QR Codes</h1>
            <p className="text-ink-soft text-sm mt-1">
              Manage your cafe tables, assign staff, and generate scannable QR codes.
            </p>
          </div>
          <button
            onClick={() => {
              setShowForm((v) => !v);
              setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
            }}
            className="flex items-center gap-2 bg-forest text-white rounded-xl px-4 py-2.5 font-semibold hover:bg-forest-dark transition-colors shadow-sm shrink-0"
          >
            {showForm ? <ChevronUp size={17} /> : <Plus size={17} />}
            {showForm ? 'Cancel' : 'Add Table'}
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-6">
        <div
          ref={formRef}
          className={`overflow-hidden transition-all duration-300 ${showForm ? 'max-h-[600px] opacity-100 mb-6' : 'max-h-0 opacity-0 mb-0'}`}
        >
          <div className="bg-paper rounded-2xl border border-border shadow-card p-5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-4">New Table</p>
            <form onSubmit={submit}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink-soft font-jakarta">Table Name</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Table 1, Window Seat"
                    className="h-11 px-3 rounded-xl border border-border outline-none focus:border-forest bg-paper text-ink text-sm transition-colors"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink-soft font-jakarta">Capacity</label>
                  <input
                    type="number" min={1} max={50} value={form.capacity}
                    onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                    className="h-11 px-3 rounded-xl border border-border outline-none focus:border-forest bg-paper text-ink text-sm transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink-soft font-jakarta">Floor / Zone</label>
                  <input
                    value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })}
                    placeholder="e.g. Main, Rooftop, Ground"
                    className="h-11 px-3 rounded-xl border border-border outline-none focus:border-forest bg-paper text-ink text-sm transition-colors"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={saving}
                  className="flex items-center gap-2 bg-forest text-white rounded-xl px-5 py-2.5 font-semibold hover:bg-forest-dark transition-colors disabled:opacity-60">
                  {saving ? <Loader2 size={17} className="animate-spin" /> : <Plus size={17} />}
                  {saving ? 'Creating…' : 'Create Table'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {loadError && <LoadError message={loadError} onRetry={loadTables} />}

        {tables.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-2xl bg-forest-light flex items-center justify-center mb-4 shadow-card">
              <QrCode size={30} className="text-forest" />
            </div>
            <h2 className="font-fraunces text-xl font-bold text-ink mb-1">No tables configured yet</h2>
            <p className="text-ink-soft text-sm mb-6 max-w-xs">
              Add your first table to generate a scannable QR code for your guests.
            </p>
            <button onClick={() => setShowForm(true)}
              className="flex items-center gap-2 bg-forest text-white rounded-xl px-5 py-2.5 font-semibold hover:bg-forest-dark transition-colors">
              <Plus size={17} /> Add Your First Table
            </button>
          </div>
        )}

        {tables.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {tables.map((table) => {
              const qrUrl = getQrUrl(table);
              const isCopied = copiedId === table.id;
              const isRegenerating = regeneratingId === table.id;
              const isAssigning = assigningId === table.id;

              return (
                <div key={table.id}
                  className="bg-paper rounded-2xl border border-border shadow-card p-5 flex flex-col hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <h2 className="font-fraunces text-xl font-bold text-ink leading-tight truncate">{table.name}</h2>
                      <div className="flex items-center flex-wrap gap-1.5 mt-2">
                        {table.floor && (
                          <span className="bg-paper-dark text-ink-soft text-xs rounded-full px-2 py-0.5 font-medium">{table.floor}</span>
                        )}
                        <span className="bg-paper-dark text-ink-soft text-xs rounded-full px-2 py-0.5 font-medium flex items-center gap-1">
                          <Users size={11} />{table.capacity} seats
                        </span>
                        <StatusBadge status={table.status as BadgeStatus} size="sm" />
                      </div>
                    </div>
                  </div>

                  {/* Staff assignment */}
                  <div className="mb-3">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 block mb-1.5">
                      <UserCheck size={10} className="inline mr-1" />Assigned Staff
                    </label>
                    <div className="relative">
                      <select
                        value={table.assigned_staff_id ?? ''}
                        onChange={(e) => handleAssignStaff(table.id, e.target.value || null)}
                        disabled={isAssigning}
                        className="w-full h-10 px-3 pr-8 rounded-xl border border-border bg-paper-dark text-ink text-sm font-medium outline-none focus:border-forest disabled:opacity-60 appearance-none transition-colors"
                      >
                        <option value="">— Unassigned —</option>
                        {staffList.filter((s) => s.is_active).map((s) => (
                          <option key={s.id} value={s.id}>{s.name || s.staff_id || s.id.slice(0, 8)}</option>
                        ))}
                      </select>
                      {isAssigning && (
                        <Loader2 size={14} className="animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft" />
                      )}
                    </div>
                  </div>

                  <div className="flex justify-center mt-2 mb-3">
                    <div className="rounded-xl border border-border p-3 bg-paper inline-block">
                      <QRCodeCanvas id={`qr-canvas-${table.id}`} value={qrUrl} size={156} level="Q" includeMargin={false} />
                    </div>
                  </div>

                  <div className="rounded-xl bg-paper-dark border border-border px-3 py-2 text-[11px] text-ink-soft break-all text-center leading-relaxed mb-4">
                    {qrUrl}
                  </div>

                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <button onClick={() => copyQr(table)}
                      className="flex items-center justify-center gap-1.5 h-10 rounded-xl border border-border text-ink-soft text-sm font-semibold hover:bg-paper-dark transition-colors">
                      <Copy size={15} />{isCopied ? 'Copied!' : 'Copy URL'}
                    </button>
                    <button onClick={() => downloadQr(table)}
                      className="flex items-center justify-center gap-1.5 h-10 rounded-xl border border-turmeric text-turmeric text-sm font-semibold hover:bg-turmeric/10 transition-colors">
                      <Download size={15} />Download
                    </button>
                    <button onClick={() => setConfirmRegenTable(table)} disabled={isRegenerating}
                      className="flex items-center justify-center gap-1.5 h-10 rounded-xl border border-forest text-forest text-sm font-semibold hover:bg-forest/10 transition-colors disabled:opacity-60">
                      <RefreshCw size={15} className={isRegenerating ? 'animate-spin' : ''} />
                      {isRegenerating ? 'Regenerating…' : 'Regenerate'}
                    </button>
                    <button onClick={() => openEdit(table)}
                      className="flex items-center justify-center gap-1.5 h-10 rounded-xl border border-saffron text-saffron text-sm font-semibold hover:bg-saffron/10 transition-colors">
                      <Edit size={15} />Edit
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {editTarget && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-2xl border border-border shadow-2xl p-6">
            <h2 className="font-fraunces text-lg font-bold text-ink mb-4">Edit {editTarget.name}</h2>
            <form onSubmit={saveEdit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-ink-soft">Table Name</label>
                <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="h-11 px-3 rounded-xl border border-border outline-none focus:border-forest bg-paper text-ink text-sm" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-ink-soft">Capacity</label>
                <input type="number" min={1} max={50} value={editForm.capacity}
                  onChange={(e) => setEditForm({ ...editForm, capacity: Number(e.target.value) })}
                  className="h-11 px-3 rounded-xl border border-border outline-none focus:border-forest bg-paper text-ink text-sm" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-ink-soft">Floor / Zone</label>
                <input value={editForm.floor} onChange={(e) => setEditForm({ ...editForm, floor: e.target.value })}
                  placeholder="e.g. Main, Rooftop, Ground"
                  className="h-11 px-3 rounded-xl border border-border outline-none focus:border-forest bg-paper text-ink text-sm" />
              </div>
              <div className="flex gap-3 mt-2">
                <button type="button" onClick={() => setEditTarget(null)}
                  className="flex-1 h-11 rounded-xl border border-border text-ink font-semibold text-sm hover:bg-paper-dark transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={editSaving}
                  className="flex-1 h-11 rounded-xl bg-forest text-white font-semibold text-sm hover:bg-forest-dark transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
                  {editSaving ? <Loader2 size={16} className="animate-spin" /> : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmSheet
        isOpen={!!confirmRegenTable}
        onClose={() => setConfirmRegenTable(null)}
        title="Regenerate QR Code?"
        description={`This will invalidate the current QR code for "${confirmRegenTable?.name ?? ''}". Existing printed codes will stop working.`}
        dangerActionLabel="Regenerate"
        onConfirm={() => {
          if (confirmRegenTable) regenerate(confirmRegenTable);
        }}
      />
    </div>
  );
}
