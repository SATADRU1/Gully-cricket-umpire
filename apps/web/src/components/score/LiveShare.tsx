import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { APP_NAME, SITE_URL } from '../../lib/site';

interface Props {
  code: string;
  onStop: () => void;
}

export default function LiveShare({ code, onStop }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const url = `${SITE_URL}/watch/${code}`;

  useEffect(() => {
    if (canvas.current) void QRCode.toCanvas(canvas.current, url, { width: 160 });
  }, [url]);

  const share = async () => {
    const text = `🔴 LIVE cricket on ${APP_NAME}! Watch every ball here: ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
      } catch {
        // the share sheet was closed
      }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <section className="card grid gap-3 text-center">
      <p className="text-sm font-extrabold uppercase text-accent">● Live score is on</p>
      <div className="flex justify-center">
        <canvas ref={canvas} className="rounded-xl border-2 border-ink" />
      </div>
      <p className="text-2xl font-extrabold tracking-widest">{code}</p>
      <p className="break-all text-sm text-muted">{url}</p>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn btn-accent" onClick={share}>
          Share link
        </button>
        <button className="btn" onClick={onStop}>
          Stop sharing
        </button>
      </div>
    </section>
  );
}