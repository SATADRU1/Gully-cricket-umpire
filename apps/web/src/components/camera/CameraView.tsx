import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

interface Props {
  stream: MediaStream | null;
  children?: ReactNode; // the scoreboard overlay drawn on top of the video
}

export default function CameraView({ stream, children }: Props) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border-2 border-ink bg-black">
      <video ref={ref} autoPlay playsInline muted className="h-full w-full object-contain" />
      {!stream && (
        <div className="absolute inset-0 flex items-center justify-center text-white/70">
          Camera is off
        </div>
      )}
      {stream && <div className="pointer-events-none absolute inset-0">{children}</div>}
    </div>
  );
}