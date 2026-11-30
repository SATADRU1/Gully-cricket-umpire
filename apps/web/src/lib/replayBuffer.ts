/**
 * Keeps the last few seconds of video so the umpire can replay a moment (DRS).
 *
 * How: two recorders run at the same time, started half a segment apart. Each one
 * records `segmentMs` of video and is then replaced. When the umpire asks for a
 * replay we finish the recorders and hand back the OLDEST one, which always holds
 * between segmentMs/2 and segmentMs of video (6 to 12 seconds by default).
 * Overlapping them means the replay is never cut off by a recorder restarting.
 */

export interface RecorderLike {
  start(): void;
  stop(): void;
  ondataavailable: ((e: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  onerror: (() => void) | null;
}

export interface Segment {
  blob: Blob;
  startedAt: number;
  endedAt: number;
}

interface Active {
  rec: RecorderLike;
  chunks: Blob[];
  startedAt: number;
  stopping?: Promise<Segment | null>;
}

export interface ReplayBufferOptions {
  createRecorder: () => RecorderLike;
  segmentMs?: number;
  now?: () => number;
}

export class ReplayBuffer {
  private active: Active[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private busy = false;
  private readonly create: () => RecorderLike;
  private readonly segmentMs: number;
  private readonly stepMs: number;
  private readonly now: () => number;

  constructor(opts: ReplayBufferOptions) {
    this.create = opts.createRecorder;
    this.segmentMs = opts.segmentMs ?? 12000;
    this.stepMs = Math.floor(this.segmentMs / 2);
    this.now = opts.now ?? Date.now;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.begin();
    this.startTimer();
  }

  stop(): void {
    this.running = false;
    this.clearTimer();
    for (const a of [...this.active]) void this.finish(a);
  }

  /** Finish recording now and return the longest piece. Recording carries on afterwards. */
  async snapshot(): Promise<Segment | null> {
    if (!this.running) return null;
    this.busy = true;
    this.clearTimer();
    try {
      const done = await Promise.all([...this.active].map((a) => this.finish(a)));
      const good = done.filter((s): s is Segment => s !== null);
      good.sort((x, y) => x.startedAt - y.startedAt);
      return good[0] ?? null;
    } finally {
      this.busy = false;
      if (this.running) {
        this.begin();
        this.startTimer();
      }
    }
  }

  private startTimer(): void {
    this.clearTimer();
    this.timer = setInterval(() => this.tick(), this.stepMs);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private tick(): void {
    if (!this.running || this.busy) return;
    const t = this.now();
    for (const a of [...this.active]) {
      if (t - a.startedAt >= this.segmentMs - 50) void this.finish(a); // retire the old one
    }
    this.begin();
  }

  private begin(): void {
    try {
      const rec = this.create();
      const a: Active = { rec, chunks: [], startedAt: this.now() };
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) a.chunks.push(e.data);
      };
      rec.start();
      this.active.push(a);
    } catch {
      // the browser refused to record (stream ended, unsupported format). Replay just stays unavailable.
    }
  }

  private finish(a: Active): Promise<Segment | null> {
    if (a.stopping) return a.stopping;
    this.active = this.active.filter((x) => x !== a);
    a.stopping = new Promise<Segment | null>((resolve) => {
      a.rec.onstop = () => {
        const blob = new Blob(a.chunks, { type: a.chunks[0]?.type ?? '' });
        resolve(blob.size > 0 ? { blob, startedAt: a.startedAt, endedAt: this.now() } : null);
      };
      a.rec.onerror = () => resolve(null);
      try {
        a.rec.stop();
      } catch {
        resolve(null);
      }
    });
    return a.stopping;
  }
}