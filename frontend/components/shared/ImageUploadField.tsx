'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { getUploadSignature, uploadToCloudinary } from '@/lib/services/menuService';

type ImageUploadFieldProps = {
  label: string;
  value?: string | null;
  onChange: (url: string | null) => void;
  previewAlt?: string;
};

export default function ImageUploadField({ label, value, onChange, previewAlt = 'Uploaded image' }: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const signature = await getUploadSignature();
      const result = await uploadToCloudinary(file, signature);
      onChange(result.secure_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
          event.target.value = '';
        }}
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-ink">{label}</span>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="min-h-9 px-3 rounded-lg border border-border text-xs font-semibold text-crimson flex items-center gap-1">
            <X size={14} /> Remove
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="relative w-full min-h-32 rounded-lg border border-dashed border-border bg-paper-dark overflow-hidden flex items-center justify-center text-sm font-semibold text-ink-soft"
      >
        {value ? (
          <Image src={value} alt={previewAlt} fill sizes="(min-width: 768px) 360px, 100vw" className="object-cover" />
        ) : uploading ? (
          <span className="flex items-center gap-2"><Loader2 size={18} className="animate-spin" /> Uploading...</span>
        ) : (
          <span className="flex items-center gap-2"><Upload size={18} /> Upload image</span>
        )}
        {value && uploading && (
          <span className="absolute inset-0 bg-overlay/40 text-white flex items-center justify-center gap-2">
            <Loader2 size={18} className="animate-spin" /> Uploading...
          </span>
        )}
      </button>
      {error && <p className="text-xs text-crimson">{error}</p>}
    </div>
  );
}
