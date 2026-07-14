'use client';
import { useEffect, useState } from 'react';
import { Loader2, MessageCircle, X } from 'lucide-react';
import api from '@/lib/api';

interface Template {
  id: string;
  label: string;
  text: string;
}

interface WhatsAppInfo {
  phone: string | null;
  customer_name?: string | null;
  templates: Template[];
}

type Props = {
  onClose: () => void;
  title?: string;
} & (
  { orderId: string; customerId?: never } |
  { customerId: string; orderId?: never }
);

export default function WhatsAppMessagePanel(props: Props) {
  const [info, setInfo] = useState<WhatsAppInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>('thank_you');
  const [customText, setCustomText] = useState('');

  const endpoint = 'orderId' in props
    ? `/orders/${props.orderId}/whatsapp-info`
    : `/customers/${props.customerId}/whatsapp-info`;

  useEffect(() => {
    setLoading(true);
    setSelectedId('thank_you');
    setCustomText('');

    api.get(endpoint)
      .then((r) => {
        setInfo(r.data);
        if (r.data.templates?.length) setSelectedId(r.data.templates[0].id);
      })
      .catch(() => setInfo(null))
      .finally(() => setLoading(false));
  }, [endpoint]);

  const selected = info?.templates.find((t) => t.id === selectedId);
  const messageText = selectedId === 'custom' ? customText : (selected?.text ?? '');
  const title = props.title ?? 'WhatsApp Message';

  const openWhatsApp = () => {
    if (!info?.phone || !messageText.trim()) return;
    const digits = info.phone.replace(/\D/g, '');
    const formatted = digits.startsWith('977') ? digits : `977${digits}`;
    const url = `https://wa.me/${formatted}?text=${encodeURIComponent(messageText.trim())}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={props.onClose}>
      <div
        className="w-full sm:max-w-md bg-paper rounded-t-3xl sm:rounded-2xl border border-border shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 bg-[#25D366] rounded-xl flex items-center justify-center shrink-0">
              <MessageCircle size={16} className="text-white" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-ink text-sm truncate">{title}</p>
              {info?.customer_name ? (
                <p className="text-xs text-ink-soft truncate">{info.customer_name}</p>
              ) : info?.phone ? (
                <p className="text-xs text-ink-soft">+977 {info.phone}</p>
              ) : null}
            </div>
          </div>
          <button onClick={props.onClose} className="p-2 rounded-xl hover:bg-paper-dark text-ink-soft transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {loading ? (
            <div className="py-10 flex items-center justify-center">
              <Loader2 size={20} className="animate-spin text-ink-soft" />
            </div>
          ) : !info ? (
            <p className="text-sm text-ink-soft text-center py-6">Could not load customer info.</p>
          ) : !info.phone ? (
            <p className="text-sm text-ink-soft text-center py-6">No phone number on file for this customer.</p>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                {info.templates.map((t) => (
                  <label
                    key={t.id}
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                      selectedId === t.id
                        ? 'border-[#25D366] bg-[#25D366]/5'
                        : 'border-border hover:border-border-strong hover:bg-paper-dark'
                    }`}
                  >
                    <input
                      type="radio"
                      name="wa-template"
                      value={t.id}
                      checked={selectedId === t.id}
                      onChange={() => setSelectedId(t.id)}
                      className="mt-0.5 accent-[#25D366] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{t.label}</p>
                      {t.id !== 'custom' && (
                        <p className="text-xs text-ink-soft mt-0.5 line-clamp-2">{t.text}</p>
                      )}
                    </div>
                  </label>
                ))}
              </div>

              {selectedId === 'custom' && (
                <textarea
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="Type your custom message here…"
                  rows={3}
                  className="w-full rounded-xl border border-border p-3 text-sm outline-none focus:border-[#25D366] resize-none bg-paper"
                />
              )}

              {messageText && selectedId !== 'custom' && (
                <div className="bg-paper-dark rounded-xl p-3 text-xs text-ink-soft leading-relaxed border border-border whitespace-pre-wrap">
                  {messageText}
                </div>
              )}

              <button
                onClick={openWhatsApp}
                disabled={!messageText.trim()}
                className="w-full h-12 rounded-xl bg-[#25D366] text-white font-bold flex items-center justify-center gap-2 hover:bg-[#1ebe5d] disabled:opacity-50 transition-colors"
              >
                <MessageCircle size={18} />
                Open WhatsApp
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}