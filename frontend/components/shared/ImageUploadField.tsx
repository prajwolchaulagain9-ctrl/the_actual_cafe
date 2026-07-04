'use client';

import Image from 'next/image';
import { DragEvent, useRef, useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { getUploadSignature, uploadToCloudinary } from '@/lib/services/menuService';

type ImageUploadFieldProps = {
  label: string;
  value?: string | null;
  onChange: (url: string | null) => void;
  previewAlt?: string;
  helperText?: string;
  minHeightClass?: string;
  imageClassName?: string;
};

export default function ImageUploadField({
  label,
  value,
  onChange,
  previewAlt = 'Uploaded image',
  helperText,
  minHeightClass = 'min-h-32',
  imageClassName = 'object-cover',
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.');
      return;
    }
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

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void upload(file);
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
      {helperText && <p className="text-xs text-ink-soft">{helperText}</p>}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        disabled={uploading}
        className={`relative w-full ${minHeightClass} rounded-lg border border-dashed overflow-hidden flex items-center justify-center text-sm font-semibold transition-colors ${dragging ? 'border-saffron bg-saffron-light text-saffron' : 'border-border bg-paper-dark text-ink-soft'}`}
      >
        {value ? (
          <Image src={value} alt={previewAlt} fill sizes="(min-width: 768px) 360px, 100vw" className={imageClassName} />
        ) : uploading ? (
          <span className="flex items-center gap-2"><Loader2 size={18} className="animate-spin" /> Uploading...</span>
        ) : (
          <span className="flex flex-col items-center gap-1.5 text-center px-4"><Upload size={18} /> Click to upload or drag image here</span>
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
