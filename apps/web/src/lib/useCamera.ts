import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PRESET,
  PRESETS,
  buildConstraints,
  cameraSupport,
  describeCameraError,
  pickMimeType,
} from './camera';
import { ReplayBuffer } from './replayBuffer';
import type { RecorderLike, Segment } from './replayBuffer';

export interface CameraInfo {
  width: number;
  height: number;
  fps: number;
}

/** Everything the camera needs: start/stop, device and quality choice, and the replay buffer. */
export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState('');
  const [presetId, setPresetId] = useState(DEFAULT_PRESET);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<CameraInfo | null>(null);
  const [canRecord, setCanRecord] = useState(false);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number } | null>(null);
  const [zoom, setZoomValue] = useState(1);

  const streamRef = useRef<MediaStream | null>(null);
  const bufferRef = useRef<ReplayBuffer | null>(null);

  const stop = useCallback(() => {
    bufferRef.current?.stop();
    bufferRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    setInfo(null);
    setCanRecord(false);
    setZoomRange(null);
  }, []);

  const start = useCallback(
    async (opts?: { deviceId?: string; presetId?: string }) => {
      const support = cameraSupport();
      if (support === 'insecure') {
        setError('The camera only works on a secure page. Open the https:// address of this app.');
        return;
      }
      if (support === 'unsupported') {
        setError('This browser does not support camera access.');
        return;
      }

      const wantId = opts?.deviceId ?? deviceId;
      const wantPreset = PRESETS.find((p) => p.id === (opts?.presetId ?? presetId)) ?? PRESETS[1];
      if (opts?.presetId) setPresetId(opts.presetId);

      setBusy(true);
      setError(null);
      stop();
      try {
        let s: MediaStream;
        try {
          s = await navigator.mediaDevices.getUserMedia(buildConstraints(wantId || undefined, wantPreset));
        } catch (e) {
          if (e && typeof e === 'object' && 'name' in e && (e as { name: string }).name === 'OverconstrainedError') {
            s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw e;
          }
        }
        streamRef.current = s;
        const track = s.getVideoTracks()[0];
        track.addEventListener('ended', () => stop()); // camera unplugged or taken by another app
        const settings = track.getSettings();
        const caps = (track.getCapabilities?.() ?? {}) as { zoom?: { min: number; max: number } };
        setZoomRange(caps.zoom ? { min: caps.zoom.min, max: caps.zoom.max } : null);
        setZoomValue(1);
        setInfo({
          width: settings.width ?? 0,
          height: settings.height ?? 0,
          fps: Math.round(settings.frameRate ?? 0),
        });
        if (settings.deviceId) setDeviceId(settings.deviceId);
        setStream(s);

        // device names are only visible after the permission was given
        const all = await navigator.mediaDevices.enumerateDevices();
        setDevices(all.filter((d) => d.kind === 'videoinput'));

        if (typeof MediaRecorder !== 'undefined') {
          const mime = pickMimeType();
          const buffer = new ReplayBuffer({
            createRecorder: () =>
              new MediaRecorder(s, {
                ...(mime ? { mimeType: mime } : {}),
                videoBitsPerSecond: 5_000_000,
              }) as unknown as RecorderLike,
          });
          buffer.start();
          bufferRef.current = buffer;
          setCanRecord(true);
        }
      } catch (e) {
        setError(describeCameraError(e));
        stop();
      } finally {
        setBusy(false);
      }
    },
    [deviceId, presetId, stop],
  );
    const setZoom = useCallback(async (z: number) => {
    const t = streamRef.current?.getVideoTracks()[0];
    if (!t) return;
    try {
      await t.applyConstraints({ advanced: [{ zoom: z }] } as unknown as MediaTrackConstraints);
      setZoomValue(z);
    } catch {
      /* this camera does not support zoom */
    }
  }, []);
  useEffect(() => stop, [stop]); // switch the camera off when leaving the screen

  const snapshot = useCallback(async (): Promise<Segment | null> => {
    return bufferRef.current ? bufferRef.current.snapshot() : null;
  }, []);

  return {
    stream,
    devices,
    deviceId,
    presetId,
    busy,
    error,
    info,
    canRecord,
    zoomRange,
    zoom,
    setZoom,
    start,
    stop,
    snapshot,
    clearError: () => setError(null),
  };
}

export type CameraApi = ReturnType<typeof useCamera>;