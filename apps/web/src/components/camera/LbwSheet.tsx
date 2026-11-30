import Sheet from '../Sheet';

interface Props {
  open: boolean;
  onClose: () => void;
  cameraOn: boolean;
  canRecord: boolean;
  onOpenReplay: () => void;
}

function Row({ ok, label, note }: { ok: boolean; label: string; note?: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border-2 border-ink p-3">
      <span
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-ink font-extrabold ${
          ok ? 'bg-accent text-black' : 'bg-paper text-muted'
        }`}
      >
        {ok ? '✓' : '–'}
      </span>
      <div>
        <p className="font-bold">{label}</p>
        {note && <p className="text-sm text-muted">{note}</p>}
      </div>
    </div>
  );
}

/** LBW needs calibration and ball tracking (Phase 5). For now this shows what is ready. */
export default function LbwSheet({ open, onClose, cameraOn, canRecord, onOpenReplay }: Props) {
  return (
    <Sheet open={open} title="LBW check" onClose={onClose}>
      <p className="mb-4 text-muted">
        The automatic line check arrives in Phase 5. Here is what it needs, and what is ready now.
      </p>
      <div className="grid gap-2">
        <Row ok={cameraOn} label="Camera is on" note="Behind the bowler's stumps, looking down the pitch." />
        <Row ok={cameraOn && canRecord} label="Replay is recording" />
        <Row ok={false} label="Stumps marked on screen" note="Phase 5: tap the stump bases and tops once per pitch." />
        <Row ok={false} label="Ball tracking" note="Phase 5: follows the ball, finds the bounce, draws the path." />
      </div>
      <p className="mt-4 text-sm text-muted">
        Until then: open the DRS replay, step through frame by frame, and make the call yourself.
      </p>
      <button
        className="btn btn-accent mt-4 w-full"
        onClick={() => {
          onClose();
          onOpenReplay();
        }}
      >
        Open DRS replay
      </button>
    </Sheet>
  );
}