import { useEffect, useRef, useState } from 'react';
import type { Segment } from '../../lib/replayBuffer';
import Sheet from '../Sheet';
import { Segmented } from '../ui';

const SPEEDS = [
  { value: 1, label: '1×' },
  { value: 0.5, label: '0.5×' },
  { value: 0.25, label: '0.25×' },
];

/**
 * Recordings made by MediaRecorder have no duration, which breaks seeking.
 * Jumping to a huge time makes the browser work the real duration out.
 */
async function fixDuration(v: HTMLVideoElement): Promise<void> {
  if (Number.isFinite(v.duration)) return;
  await new Promise<void>((resolve) => {
    const finish = () => {
      v.removeEventListener('timeupdate', finish);
      v.currentTime = 0;
      resolve();
    };
    v.addEventListener('timeupdate', finish);
    window.setTimeout(finish, 1500); // never hang if the event does not come
    v.currentTime = 1e101;
  });
}

function ReplayPlayer({ segment, fps }: { segment: Segment; fps: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [speed, setSpeed] = useState(0.5);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const u = URL.createObjectURL(segment.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [segment]);

  useEffect(() => {
    if (ref.current) ref.current.playbackRate = speed;
  }, [speed]);

  const onLoaded = async () => {
    const v = ref.current;
    if (!v) return;
    await fixDuration(v);
    const d = Number.isFinite(v.duration) ? v.duration : 0;
    setDuration(d);
    v.playbackRate = speed;
    v.currentTime = Math.max(0, d - 8); // start with the last 8 seconds
    void v.play().catch(() => undefined);
  };

  const step = (frames: number) => {
    const v = ref.current;
    if (!v) return;
    v.pause();
    v.currentTime = Math.min(Math.max(0, v.currentTime + frames / fps), duration);
  };

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  };

  return (
    <div className="grid gap-3">
      <video
        ref={ref}
        src={url ?? undefined}
        playsInline
        muted
        className="aspect-video w-full rounded-xl bg-black object-contain"
        onLoadedMetadata={onLoaded}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />

      <input
        type="range"
        min={0}
        max={duration || 1}
        step={0.01}
        value={Math.min(time, duration || 1)}
        aria-label="Scrub through the replay"
        className="w-full accent-black dark:accent-white"
        onChange={(e) => {
          const v = ref.current;
          if (v) v.currentTime = Number(e.target.value);
        }}
      />
      <p className="text-sm font-semibold text-muted">
        {time.toFixed(2)}s / {duration.toFixed(1)}s · frame step = 1/{fps} s
      </p>

      <div className="grid grid-cols-3 gap-2">
        <button className="btn" onClick={() => step(-1)} aria-label="Back one frame">
          ◀ Frame
        </button>
        <button className="btn btn-accent" onClick={toggle}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button className="btn" onClick={() => step(1)} aria-label="Forward one frame">
          Frame ▶
        </button>
      </div>

      <Segmented options={SPEEDS} value={speed} onChange={setSpeed} />
    </div>
  );
}

interface Props {
  open: boolean;
  onClose: () => void;
  segment: Segment | null;
  fps: number;
}

export default function ReplaySheet({ open, onClose, segment, fps }: Props) {
  return (
    <Sheet open={open} title="DRS replay" onClose={onClose} wide>
      {segment ? (
        <ReplayPlayer segment={segment} fps={fps > 0 ? fps : 30} />
      ) : (
        <p className="text-muted">No video recorded yet.</p>
      )}
    </Sheet>
  );
}