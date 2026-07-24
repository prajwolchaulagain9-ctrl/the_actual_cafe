'use client';

import { useEffect, useState } from 'react';
import { Globe, Loader2, RefreshCw } from 'lucide-react';
import { Toast, type ToastType } from '@/components/shared';
import api from '@/lib/api';

const ALL_LOCALES: { code: string; name: string; native: string }[] = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'ne', name: 'Nepali', native: 'नेपाली' },
  { code: 'ja', name: 'Japanese', native: '日本語' },
  { code: 'zh', name: 'Chinese', native: '中文' },
  { code: 'ko', name: 'Korean', native: '한국어' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'th', name: 'Thai', native: 'ไทย' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'de', name: 'German', native: 'Deutsch' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'ar', name: 'Arabic', native: 'العربية' },
  { code: 'ru', name: 'Russian', native: 'Русский' },
];

export default function LanguagesPage() {
  const [enabled, setEnabled] = useState<string[]>(['en', 'ne']);
  const [allowTranslation, setAllowTranslation] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);

  useEffect(() => {
    api.get('/cafe/settings/locales')
      .then((res) => {
        setEnabled(res.data.enabled_locales);
        setAllowTranslation(res.data.allow_translation);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }, []);

  function toggle(code: string) {
    if (code === 'en') return;
    setEnabled((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function save() {
    setSaving(true);
    try {
      const res = await api.patch('/cafe/settings/locales', { enabled_locales: enabled });
      setEnabled(res.data.enabled_locales);
      setToast({ msg: 'Languages updated', type: 'success' });
    } catch {
      setToast({ msg: 'Failed to save', type: 'error' });
    } finally {
      setSaving(false);
    }
  }

  async function triggerBulk() {
    setTriggering(true);
    try {
      const res = await api.post('/cafe/translations/trigger');
      setToast({ msg: res.data.message, type: 'success' });
    } catch {
      setToast({ msg: 'Failed to trigger translations', type: 'error' });
    } finally {
      setTriggering(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-saffron" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink flex items-center gap-2">
            <Globe size={22} className="text-saffron" />
            Menu Languages
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            Choose which languages your menu is available in. Translations are powered by Google Translate.
          </p>
        </div>
        <button
          onClick={triggerBulk}
          disabled={triggering || !allowTranslation}
          className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-ink hover:bg-paper-dark transition-colors disabled:opacity-50"
        >
          {triggering ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          Re-translate all
        </button>
      </div>

      {!allowTranslation && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <h3 className="font-bold">Translations Disabled</h3>
          <p className="text-sm mt-1 text-amber-800">
            Automated menu translation is currently disabled for your cafe. Please contact support to enable this feature. 
            English and Nepali will continue to work normally.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {ALL_LOCALES.map((loc) => {
          const isEnabled = enabled.includes(loc.code);
          const isLocked = loc.code === 'en' || (!allowTranslation && loc.code !== 'en' && loc.code !== 'ne');
          return (
            <button
              key={loc.code}
              onClick={() => toggle(loc.code)}
              disabled={isLocked}
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${
                isEnabled
                  ? 'border-saffron bg-saffron/5 ring-1 ring-saffron/20'
                  : 'border-border hover:border-ink-soft/30'
              } ${isLocked ? 'opacity-50 cursor-not-allowed grayscale' : ''}`}
            >
              <div className={`h-5 w-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
                isEnabled ? 'border-saffron bg-saffron' : 'border-ink-soft/30'
              }`}>
                {isEnabled && (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2.5 6L5 8.5L9.5 3.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-ink">{loc.native}</div>
                <div className="text-xs text-ink-soft">{loc.name}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          onClick={save}
          disabled={saving || !allowTranslation}
          className="flex items-center gap-2 rounded-lg bg-saffron px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-saffron-dark disabled:opacity-50"
        >
          {saving && <Loader2 size={14} className="animate-spin" />}
          Save changes
        </button>
      </div>
    </div>
  );
}
