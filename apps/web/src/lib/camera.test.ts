import { describe, expect, it } from 'vitest';
import { PRESETS, buildConstraints, describeCameraError } from './camera';

const named = (name: string) => Object.assign(new Error('x'), { name });

describe('buildConstraints', () => {
  const p1080 = PRESETS.find((p) => p.id === '1080p60')!;

  it('asks for the back camera when no device is chosen', () => {
    const c = buildConstraints(undefined, p1080);
    const v = c.video as MediaTrackConstraints;
    expect(v.facingMode).toEqual({ ideal: 'environment' });
    expect(v.deviceId).toBeUndefined();
    expect(v.width).toEqual({ ideal: 1920 });
    expect(v.height).toEqual({ ideal: 1080 });
    expect(v.frameRate).toEqual({ ideal: 60 });
    expect(c.audio).toBe(false);
  });

  it('pins the chosen device', () => {
    const v = buildConstraints('cam-2', p1080).video as MediaTrackConstraints;
    expect(v.deviceId).toEqual({ exact: 'cam-2' });
    expect(v.facingMode).toBeUndefined();
  });
});

describe('describeCameraError', () => {
  it('gives plain-English messages', () => {
    expect(describeCameraError(named('NotAllowedError'))).toMatch(/permission/i);
    expect(describeCameraError(named('NotFoundError'))).toMatch(/no camera/i);
    expect(describeCameraError(named('NotReadableError'))).toMatch(/busy/i);
    expect(describeCameraError(named('OverconstrainedError'))).toMatch(/lower/i);
  });
  it('falls back to the error message', () => {
    expect(describeCameraError(new Error('boom'))).toBe('boom');
    expect(describeCameraError('weird')).toMatch(/could not start/i);
  });
});