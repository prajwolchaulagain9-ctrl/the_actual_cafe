'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Camera, Coffee, Loader2, QrCode } from 'lucide-react';
import api from '@/lib/api';
import { storeScanSession } from '@/lib/qrSession';

type ScanState = 'idle' | 'requesting' | 'scanning' | 'processing' | 'error';

export default function QrGatePage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const [state, setState] = useState<ScanState>('idle');
  const [error, setError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const processFrame = useCallback(async (jsqr: typeof import('jsqr').default) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(() => processFrame(jsqr));
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(video, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsqr(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });
    if (code?.data) {
      stopCamera();
      setState('processing');
      await resolveQr(code.data);
      return;
    }
    rafRef.current = requestAnimationFrame(() => processFrame(jsqr));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopCamera]);

  const startCamera = useCallback(async () => {
    setState('requesting');
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setState('scanning');
      const jsqr = (await import('jsqr')).default;
      rafRef.current = requestAnimationFrame(() => processFrame(jsqr));
    } catch {
      setState('error');
      setError('Camera permission denied. Please allow camera access and try again.');
    }
  }, [processFrame]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  async function resolveQr(scannedData: string) {
    try {
      // Extract qr_token from URL patterns: /qr/{token} or ?qr={token}
      let token: string | null = null;
      const qrPathMatch = scannedData.match(/\/qr\/([A-Fa-f0-9]{32})/);
      const qrParamMatch = scannedData.match(/[?&]qr=([A-Fa-f0-9]{32})/);
      if (qrPathMatch) token = qrPathMatch[1];
      else if (qrParamMatch) token = qrParamMatch[1];
      else if (/^[A-Fa-f0-9]{32}$/.test(scannedData.trim())) token = scannedData.trim();

      if (!token) {
        setState('error');
        setError('This QR code is not a valid Himalayan Java House table code. Please scan a table QR.');
        return;
      }

      const res = await api.get(`/qr/${token}`);
      const { table, qr_token, customer_url } = res.data;
      storeScanSession(table.id, qr_token);

      // Record scan event (fire-and-forget — non-blocking)
      api.post('/scans/record', { qr_token: token, table_id: table.id }).catch(() => null);

      // Navigate to the menu (customer_url already has ?qr= param)
      router.replace(customer_url);
    } catch {
      setState('error');
      setError('Could not verify this QR code. Please try again or ask staff for help.');
    }
  }

  return (
    <div className="fixed inset-0 bg-ink flex flex-col items-center justify-center overflow-hidden">
      {/* Camera viewfinder */}
      <video ref={videoRef} className={`absolute inset-0 w-full h-full object-cover ${state === 'scanning' ? 'opacity-100' : 'opacity-0'}`} playsInline muted />
      <canvas ref={canvasRef} className="hidden" />

      {/* Dark overlay when not scanning */}
      {state !== 'scanning' && <div className="absolute inset-0 bg-[#1A0E07]" />}

      {/* Scanning frame overlay */}
      {state === 'scanning' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="absolute inset-0 bg-black/40" />
          <div className="relative w-64 h-64 sm:w-72 sm:h-72">
            <div className="absolute inset-0 rounded-2xl border-0" />
            {/* Corner brackets */}
            {[
              'top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl',
              'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl',
              'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl',
              'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl',
            ].map((cls) => (
              <div key={cls} className={`absolute w-10 h-10 border-saffron ${cls}`} />
            ))}
            {/* Scan line */}
            <div className="absolute left-1 right-1 h-0.5 bg-saffron shadow-[0_0_8px_2px_rgba(146,64,14,0.7)] animate-[scan-line_2s_ease-in-out_infinite]" style={{ animation: 'scanLine 2s ease-in-out infinite', top: '50%' }} />
          </div>
        </div>
      )}

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-sm w-full">
        {(state === 'idle' || state === 'error') && (
          <>
            <div className="w-20 h-20 rounded-2xl bg-saffron flex items-center justify-center mb-6 shadow-xl">
              <Coffee size={40} className="text-white" />
            </div>
            <h1 className="font-fraunces text-4xl font-bold text-white mb-2">Scan the QR code</h1>
            <p className="text-white/60 text-base mb-8">Point your camera at the table QR code to browse the menu and place orders.</p>

            {error && (
              <div className="w-full mb-6 flex items-start gap-3 bg-crimson/20 border border-crimson/40 rounded-xl px-4 py-3 text-left">
                <AlertCircle size={18} className="text-crimson shrink-0 mt-0.5" />
                <p className="text-sm text-crimson-light">{error}</p>
              </div>
            )}

            <button
              onClick={startCamera}
              className="w-full min-h-14 rounded-2xl bg-saffron text-white font-bold text-lg flex items-center justify-center gap-3 hover:bg-saffron-dark transition-colors shadow-xl"
            >
              <Camera size={24} /> Scan QR Code
            </button>
          </>
        )}

        {state === 'requesting' && (
          <div className="flex flex-col items-center gap-4 text-white">
            <Loader2 size={48} className="animate-spin text-saffron" />
            <p className="text-lg font-semibold">Requesting camera…</p>
          </div>
        )}

        {state === 'scanning' && (
          <div className="mt-72 sm:mt-80 text-center">
            <div className="flex items-center gap-2 text-white/70 text-sm font-medium">
              <QrCode size={16} className="text-saffron" />
              Point your camera at the table QR code
            </div>
          </div>
        )}

        {state === 'processing' && (
          <div className="flex flex-col items-center gap-4 text-white">
            <Loader2 size={48} className="animate-spin text-saffron" />
            <p className="text-lg font-semibold">Opening table menu…</p>
          </div>
        )}
      </div>

      <style jsx>{`
        @keyframes scanLine {
          0%, 100% { top: 10%; }
          50% { top: 90%; }
        }
      `}</style>
    </div>
  );
}
