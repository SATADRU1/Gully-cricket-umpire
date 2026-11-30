import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReplayBuffer } from './replayBuffer';
import type { RecorderLike } from './replayBuffer';

class FakeRecorder implements RecorderLike {
  static all: FakeRecorder[] = [];
  static emptyData = false;
  ondataavailable: RecorderLike['ondataavailable'] = null;
  onstop: RecorderLike['onstop'] = null;
  onerror: RecorderLike['onerror'] = null;
  started = false;
  stopped = false;
  constructor() {
    FakeRecorder.all.push(this);
  }
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
    this.ondataavailable?.({ data: new Blob(FakeRecorder.emptyData ? [] : ['video-bytes']) });
    setTimeout(() => this.onstop?.(), 0);
  }
}

const make = () => new ReplayBuffer({ createRecorder: () => new FakeRecorder() });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  FakeRecorder.all = [];
  FakeRecorder.emptyData = false;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('ReplayBuffer', () => {
  it('runs two overlapping recorders and retires the oldest after 12 seconds', async () => {
    const b = make();
    b.start();
    expect(FakeRecorder.all).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(6000);
    expect(FakeRecorder.all).toHaveLength(2);
    expect(FakeRecorder.all[0].stopped).toBe(false);

    await vi.advanceTimersByTimeAsync(6000); // t = 12s
    expect(FakeRecorder.all).toHaveLength(3);
    expect(FakeRecorder.all[0].stopped).toBe(true); // oldest retired
    expect(FakeRecorder.all[1].stopped).toBe(false);
    b.stop();
  });

  it('snapshot returns the oldest (longest) recording and keeps recording', async () => {
    const b = make();
    b.start();
    await vi.advanceTimersByTimeAsync(7000); // recorder 1 at 7s, recorder 2 at 1s

    const p = b.snapshot();
    await vi.advanceTimersByTimeAsync(1);
    const seg = await p;

    expect(seg).not.toBeNull();
    expect(seg!.startedAt).toBe(0);
    expect(seg!.endedAt).toBeGreaterThanOrEqual(7000);
    expect(seg!.blob.size).toBeGreaterThan(0);

    // both old recorders were stopped, one new one started straight away
    expect(FakeRecorder.all.filter((r) => r.stopped)).toHaveLength(2);
    expect(FakeRecorder.all).toHaveLength(3);

    // and the staggered pair is rebuilt: a second recorder appears 6s later
    await vi.advanceTimersByTimeAsync(6000);
    expect(FakeRecorder.all).toHaveLength(4);
    b.stop();
  });

  it('does not start extra recorders while a snapshot is being taken', async () => {
    const b = make();
    b.start();
    await vi.advanceTimersByTimeAsync(5900);
    const p = b.snapshot();
    await vi.advanceTimersByTimeAsync(1);
    await p;
    expect(FakeRecorder.all).toHaveLength(2); // original + the restart, nothing extra
    b.stop();
  });

  it('returns null when nothing was recorded', async () => {
    FakeRecorder.emptyData = true;
    const b = make();
    b.start();
    await vi.advanceTimersByTimeAsync(1000);
    const p = b.snapshot();
    await vi.advanceTimersByTimeAsync(1);
    expect(await p).toBeNull();
    b.stop();
  });

  it('stop() stops every recorder and snapshot then returns null', async () => {
    const b = make();
    b.start();
    await vi.advanceTimersByTimeAsync(7000);
    b.stop();
    await vi.advanceTimersByTimeAsync(1);
    expect(FakeRecorder.all.every((r) => r.stopped)).toBe(true);
    expect(await b.snapshot()).toBeNull();
  });

  it('survives a browser that refuses to record', () => {
    const b = new ReplayBuffer({
      createRecorder: () => {
        throw new Error('not supported');
      },
    });
    expect(() => b.start()).not.toThrow();
    b.stop();
  });
});