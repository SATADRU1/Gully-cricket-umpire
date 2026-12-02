import { useEffect } from 'react';
import type { RefObject } from 'react';
import jsQR from 'jsqr';

/** Finds a 6-character room code in a scanned link or plain text. */
export function parseRoomCode(text: string): string | null {
  const m = text.match(/\/room\/([A-Z0-9]{6})/i) ?? text.match(/^([A-Z0-9]{6})$/i);
  return m ? m[1].toUpperCase() : null;
}

/** Looks at the live video 4 times a second and reports a room code when it sees a QR. */
export function useQrScan(
  video: RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  onCode: (code: string) => void,
) {
  useEffect(() => {
    if (!enabled) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const id = setInterval(() => {
      const v = video.current;
      if (!v || v.readyState < 2 || !v.videoWidth) return;
      const w = 640;
      const h = Math.round((v.videoHeight / v.videoWidth) * w);
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(v, 0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      const res = jsQR(img.data, w, h);
      if (res) {
        const c = parseRoomCode(res.data);
        if (c) onCode(c);
      }
    }, 250);

    return () => clearInterval(id);
  }, [enabled, video, onCode]);
}