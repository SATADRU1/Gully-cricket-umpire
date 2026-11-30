import type { ReactNode } from 'react';
import { PRESETS } from '../../lib/camera';
import type { CameraApi } from '../../lib/useCamera';
import CameraView from './CameraView';

interface Props {
  cam: CameraApi;
  children?: ReactNode; // overlay shown on the video
}

export default function CameraPanel({ cam, children }: Props) {
  const on = cam.stream !== null;
  return (
    <section className="grid gap-3">
      <CameraView stream={cam.stream}>{children}</CameraView>

      {cam.error && (
        <p role="alert" className="rounded-xl bg-hot p-3 font-bold text-white">
          {cam.error}
        </p>
      )}

      {on && cam.info && (
        <p className="text-sm font-semibold text-muted">
          {cam.info.width}×{cam.info.height} @ {cam.info.fps} fps ·{' '}
          {cam.canRecord ? '● Recording for replay' : 'Replay not supported in this browser'}
        </p>
      )}

      {cam.devices.length > 1 && (
        <select
          className="field"
          value={cam.deviceId}
          aria-label="Choose camera"
          onChange={(e) => cam.start({ deviceId: e.target.value })}
        >
          {cam.devices.map((d, i) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label || `Camera ${i + 1}`}
            </option>
          ))}
        </select>
      )}

      {on && cam.zoomRange && cam.zoomRange.max > cam.zoomRange.min && (
        <label className="grid gap-1 text-sm font-semibold text-muted">
          Zoom {cam.zoom.toFixed(1)}× (drag left for a wider view)
          <input
            type="range"
            min={cam.zoomRange.min}
            max={cam.zoomRange.max}
            step={0.1}
            value={cam.zoom}
            onChange={(e) => void cam.setZoom(Number(e.target.value))}
            className="w-full accent-black dark:accent-white"
          />
        </label>
      )}

      <select
        className="field"
        value={cam.presetId}
        aria-label="Video quality"
        onChange={(e) => (on ? cam.start({ presetId: e.target.value }) : undefined)}
        disabled={!on}
      >
        {PRESETS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>

      {on ? (
        <button className="btn" onClick={cam.stop}>
          Stop camera
        </button>
      ) : (
        <button className="btn btn-accent" onClick={() => cam.start()} disabled={cam.busy}>
          {cam.busy ? 'Starting…' : 'Start camera'}
        </button>
      )}
    </section>
  );
}