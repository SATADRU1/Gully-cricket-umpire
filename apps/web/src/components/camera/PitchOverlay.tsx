import { squareToQuad } from '../../lib/pitch';
import type { Pt } from '../../lib/pitch';

// how far outside the pitch the wide lines sit (0 = pitch edge, 0.5 = half a pitch-width out)
const WIDE_OUT = 0.15;
// popping crease: about 4 ft of a 66 ft pitch, measured from the bowler-end corners
const NOBALL_V = 0.06;

const HINTS = [
  '1/4 Tap bowler-end LEFT stump base',
  '2/4 Tap bowler-end RIGHT stump base',
  '3/4 Tap batter-end RIGHT stump base',
  '4/4 Tap batter-end LEFT stump base',
];

interface Props {
  points: Pt[];
  marking: boolean;
  onPoint: (p: Pt) => void;
}

export default function PitchOverlay({ points, marking, onPoint }: Props) {
  const ready = points.length === 4;
  const map = ready ? squareToQuad(points) : null;
  const path = (coords: [number, number][]) =>
    map ? coords.map(([u, v], i) => { const p = map(u, v); return `${i ? 'L' : 'M'}${p.x} ${p.y}`; }).join(' ') : '';

  return (
    <div
      className={`absolute inset-0 ${marking ? 'pointer-events-auto cursor-crosshair' : ''}`}
      onPointerDown={(e) => {
        if (!marking) return;
        const r = e.currentTarget.getBoundingClientRect();
        onPoint({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
      }}
    >
      {map && (
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none">
          <path d={path([[0, 0], [1, 0], [1, 1], [0, 1]]) + 'Z'} fill="rgba(34,197,94,0.30)" stroke="#22c55e" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          <path d={path([[0.5, 0], [0.5, 1]])} stroke="#bbf7d0" strokeWidth="2" strokeDasharray="6 6" fill="none" vectorEffect="non-scaling-stroke" />
          <path d={path([[-WIDE_OUT, 0], [-WIDE_OUT, 1]])} stroke="#facc15" strokeWidth="2" strokeDasharray="8 6" fill="none" vectorEffect="non-scaling-stroke" />
          <path d={path([[1 + WIDE_OUT, 0], [1 + WIDE_OUT, 1]])} stroke="#facc15" strokeWidth="2" strokeDasharray="8 6" fill="none" vectorEffect="non-scaling-stroke" />
          <path d={path([[-WIDE_OUT, NOBALL_V], [1 + WIDE_OUT, NOBALL_V]])} stroke="#ef4444" strokeWidth="3" fill="none" vectorEffect="non-scaling-stroke" />
        </svg>
      )}

      {points.map((p, i) => (
        <span
          key={i}
          className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-green-500"
          style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
        />
      ))}

      {marking && (
        <p className="absolute inset-x-2 bottom-2 rounded-lg bg-black/80 px-3 py-2 text-center text-sm font-bold text-white">
          {HINTS[points.length]}
        </p>
      )}
    </div>
  );
}