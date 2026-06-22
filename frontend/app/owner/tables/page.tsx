'use client';

import { useEffect, useState } from 'react';
import { Copy, Loader2, Plus, QrCode, RefreshCw, Download } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { regenerateTableQr } from '@/lib/services/qrService';
import { createTable, listTables, type Table } from '@/lib/services/tableService';

export default function OwnerTablesPage() {
  const [tables, setTables] = useState<Table[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', capacity: 4, floor: 'Main' });

  const loadTables = () => {
    listTables().then(setTables).catch(console.error);
  };

  useEffect(loadTables, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await createTable({ name: form.name, capacity: form.capacity, floor: form.floor });
      setForm({ name: '', capacity: 4, floor: 'Main' });
      loadTables();
    } finally {
      setSaving(false);
    }
  };

  const copyQr = async (table: Table) => {
    const url = `${window.location.origin}/qr/${table.qr_token}`;
    await navigator.clipboard.writeText(url);
  };

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto w-full pb-20">
      <div className="mb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Cafe Tables and QR</h1>
          <p className="text-sm text-ink-soft mt-1">Generate table-aware QR links for your cafe.</p>
        </div>
      </div>

      <form onSubmit={submit} className="bg-white border border-border rounded-lg p-4 mb-5 grid grid-cols-1 md:grid-cols-[1fr_120px_160px_120px] gap-3">
        <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Table name" className="h-11 rounded-lg border border-border px-3 outline-none focus:border-saffron" required />
        <input type="number" min={1} value={form.capacity} onChange={(event) => setForm({ ...form, capacity: Number(event.target.value) })} className="h-11 rounded-lg border border-border px-3 outline-none focus:border-saffron" />
        <input value={form.floor} onChange={(event) => setForm({ ...form, floor: event.target.value })} placeholder="Floor" className="h-11 rounded-lg border border-border px-3 outline-none focus:border-saffron" />
        <button disabled={saving} className="min-h-11 rounded-lg bg-forest text-white font-semibold flex items-center justify-center gap-2">
          {saving ? <Loader2 size={18} className="animate-spin" /> : <><Plus size={17} /> Add</>}
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {tables.map((table) => {
          const qrUrl = typeof window !== 'undefined' ? `${window.location.origin}/qr/${table.qr_token}` : `/qr/${table.qr_token}`;
          return (
            <div key={table.id} className="bg-white border border-border rounded-lg p-5 flex flex-col">
              <div className="flex items-start justify-between">
                <div>
                  <QrCode size={24} className="text-saffron mb-3" />
                  <h2 className="font-fraunces text-xl font-semibold text-ink">{table.name}</h2>
                  <p className="text-sm text-ink-soft">{table.floor || 'Floor'} · {table.capacity} seats · {table.status}</p>
                </div>
              </div>
              
              <div className="mt-5 flex justify-center">
                <div className="p-3 bg-white border border-border rounded-xl shadow-sm inline-block">
                  <QRCodeCanvas 
                    id={`qr-canvas-${table.id}`}
                    value={qrUrl} 
                    size={160} 
                    level="Q" 
                    includeMargin={false}
                  />
                </div>
              </div>
              
              <div className="mt-4 rounded-lg bg-paper-dark p-3 text-xs text-ink-soft break-all text-center">
                {qrUrl}
              </div>
              
              <div className="mt-auto pt-4 grid grid-cols-2 gap-2">
                <button onClick={() => copyQr(table)} className="min-h-11 rounded-lg border border-border font-semibold flex items-center justify-center gap-2 hover:bg-paper transition-colors">
                  <Copy size={16} /> Copy
                </button>
                <button 
                  onClick={() => {
                    const canvas = document.getElementById(`qr-canvas-${table.id}`) as HTMLCanvasElement;
                    if (canvas) {
                      const link = document.createElement('a');
                      link.download = `table-${table.name.replace(/\s+/g, '-').toLowerCase()}-qr.png`;
                      link.href = canvas.toDataURL('image/png');
                      link.click();
                    }
                  }} 
                  className="min-h-11 rounded-lg border border-border font-semibold flex items-center justify-center gap-2 hover:bg-paper transition-colors"
                >
                  <Download size={16} /> Download
                </button>
                <button onClick={() => regenerateTableQr(table.id).then(loadTables)} className="min-h-11 col-span-2 rounded-lg bg-saffron text-white font-semibold flex items-center justify-center gap-2 hover:bg-saffron-dark transition-colors">
                  <RefreshCw size={16} /> Regenerate QR
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
