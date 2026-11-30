import { useCallback, useState } from 'react';

export interface Pt {
  x: number; // 0..1 across the video
  y: number; // 0..1 down the video
}

const KEY = 'gully.pitch';

/** Maps the unit square (u across the pitch, v along it) onto the 4 tapped corners. */
export function squareToQuad(q: Pt[]): (u: number, v: number) => Pt {
  const [p0, p1, p2, p3] = q;
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  let a: number, b: number, d: number, e: number, g = 0, h = 0;
  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) {
    a = p1.x - p0.x; b = p3.x - p0.x; d = p1.y - p0.y; e = p3.y - p0.y;
  } else {
    const den = dx1 * dy2 - dx2 * dy1;
    g = (dx3 * dy2 - dx2 * dy3) / den;
    h = (dx1 * dy3 - dx3 * dy1) / den;
    a = p1.x - p0.x + g * p1.x; b = p3.x - p0.x + h * p3.x;
    d = p1.y - p0.y + g * p1.y; e = p3.y - p0.y + h * p3.y;
  }
  return (u, v) => {
    const w = g * u + h * v + 1;
    return { x: (a * u + b * v + p0.x) / w, y: (d * u + e * v + p0.y) / w };
  };
}

function load(): Pt[] {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? (JSON.parse(raw) as Pt[]) : [];
    return Array.isArray(arr) && arr.length === 4 ? arr : [];
  } catch {
    return [];
  }
}

export function usePitch() {
  const [points, setPoints] = useState<Pt[]>(load);
  const [marking, setMarking] = useState(false);

  const startMarking = useCallback(() => {
    setPoints([]);
    setMarking(true);
  }, []);

  const addPoint = useCallback((p: Pt) => {
    setPoints((prev) => {
      const next = [...prev, p].slice(0, 4);
      if (next.length === 4) {
        setMarking(false);
        try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
      }
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setPoints([]);
    setMarking(false);
    try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
  }, []);

  return { points, marking, startMarking, addPoint, clear };
}