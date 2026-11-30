export interface QualityPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  fps: number;
}

export const PRESETS: QualityPreset[] = [
  { id: '720p30', label: '720p · 30 fps', width: 1280, height: 720, fps: 30 },
  { id: '1080p30', label: '1080p · 30 fps', width: 1920, height: 1080, fps: 30 },
  { id: '720p60', label: '720p · 60 fps', width: 1280, height: 720, fps: 60 },
  { id: '1080p60', label: '1080p · 60 fps', width: 1920, height: 1080, fps: 60 },
];
export const DEFAULT_PRESET = '1080p30';

export type CameraSupport = 'ok' | 'insecure' | 'unsupported';

/** Phones only allow the camera on https pages (or localhost). */
export function cameraSupport(): CameraSupport {
  // on a non-https page the browser removes navigator.mediaDevices, even though the types say it exists
  const md = typeof navigator !== 'undefined'
    ? (navigator as { mediaDevices?: MediaDevices }).mediaDevices
    : undefined;
  if (md && typeof md.getUserMedia === 'function') return 'ok';
  if (typeof window !== 'undefined' && !window.isSecureContext) return 'insecure';
  return 'unsupported';
}

/** Asks for the quality we want. The browser may give less, so we read back the real values. */
export function buildConstraints(
  deviceId: string | undefined,
  preset: QualityPreset,
): MediaStreamConstraints {
  return {
    audio: false, // no sound: smaller files and better privacy
    video: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
      width: { ideal: preset.width },
      height: { ideal: preset.height },
      frameRate: { ideal: preset.fps },
    },
  };
}

export function describeCameraError(e: unknown): string {
  const name =
    e && typeof e === 'object' && 'name' in e ? String((e as { name: unknown }).name) : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission was blocked. Allow the camera for this site in your browser settings, then try again.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera was found on this device.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'The camera is busy. Close other apps or tabs that use it, then try again.';
    case 'OverconstrainedError':
      return 'This camera cannot do that quality. Pick a lower one.';
    default:
      return e instanceof Error && e.message ? e.message : 'Could not start the camera.';
  }
}

/** First video format this browser can record. h264 is usually hardware-accelerated on phones. */
export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'video/webm;codecs=h264',
    'video/webm;codecs=vp8',
    'video/webm;codecs=vp9',
    'video/webm',
    'video/mp4',
  ];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t));
}