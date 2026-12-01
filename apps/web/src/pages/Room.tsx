/**
 * /room         → laptop view (generate code, show QR, receive video)
 * /room/:code   → phone view (enter or auto-fill code, send camera)
 */

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { useCamera } from '../lib/useCamera';
import { useRoom } from '../lib/useRoom';
import { SITE_URL } from '../lib/site';

function QRCanvas({ url }: { url: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) void QRCode.toCanvas(ref.current, url, { width: 220 });
  }, [url]);
  return <canvas ref={ref} className="rounded-2xl border-2 border-ink" />;
}

// ── Laptop view ─────────────────────────────────────────────────────────────
function AnswererView() {
  const room = useRoom();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    void room.startAsAnswerer();
    return () => room.close();
  }, []);                                        // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (videoRef.current && room.remoteStream) {
      videoRef.current.srcObject = room.remoteStream;
    }
  }, [room.remoteStream]);

  const joinUrl = room.code
    ? `${SITE_URL}/room/${room.code}`
    : null;

  return (
    <div className="mx-auto max-w-lg grid gap-6 pt-6">
      <h1 className="text-4xl font-extrabold">Live view</h1>

      {room.state === 'waiting' && room.code && joinUrl && (
        <section className="card grid gap-4 items-center text-center">
          <p className="font-bold text-muted">Scan this on your phone (same Wi-Fi or mobile data)</p>
          <div className="flex justify-center">
            <QRCanvas url={joinUrl} />
          </div>
          <p className="text-2xl font-extrabold tracking-widest">{room.code}</p>
          <p className="text-sm text-muted">or open <span className="font-bold">{joinUrl}</span></p>
        </section>
      )}

      {room.state === 'connecting' && (
        <p className="text-muted font-bold">Connecting…</p>
      )}

      {room.state === 'connected' && (
        <section className="grid gap-3">
          <p className="text-sm font-extrabold text-accent uppercase">● Live</p>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full aspect-video rounded-2xl border-2 border-ink bg-black object-contain"
          />
        </section>
      )}

      {room.error && (
        <p role="alert" className="rounded-xl bg-hot p-3 font-bold text-white">{room.error}</p>
      )}

      {room.state !== 'idle' && (
        <button className="btn" onClick={room.close}>Stop</button>
      )}
    </div>
  );
}

// ── Phone view ───────────────────────────────────────────────────────────────
function CallerView({ paramCode }: { paramCode?: string }) {
  const room = useRoom();
  const cam = useCamera();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [code, setCode] = useState(paramCode ?? '');
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (videoRef.current && cam.stream) videoRef.current.srcObject = cam.stream;
  }, [cam.stream]);

  // auto-join when code comes from URL
  useEffect(() => {
    if (paramCode && paramCode.length === 6 && cam.stream) {
      void room.joinAsCaller(paramCode.toUpperCase(), cam.stream);
    }
  }, [paramCode, cam.stream]); // eslint-disable-line react-hooks/exhaustive-deps

  const startCamera = async () => {
    await cam.start();
  };

  const join = async () => {
    if (!cam.stream) { await cam.start(); return; }
    setJoining(true);
    await room.joinAsCaller(code.toUpperCase(), cam.stream);
    setJoining(false);
  };

  return (
    <div className="mx-auto max-w-md grid gap-4 pt-6">
      <h1 className="text-4xl font-extrabold">Tripod camera</h1>

      {!cam.stream ? (
        <button className="btn btn-accent h-16 text-xl" onClick={startCamera} disabled={cam.busy}>
          {cam.busy ? 'Starting…' : 'Start camera'}
        </button>
      ) : (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full aspect-video rounded-2xl border-2 border-ink bg-black object-contain"
        />
      )}

      {cam.stream && room.state !== 'connected' && (
        <section className="card grid gap-3">
          <p className="font-bold">Enter the room code shown on the laptop:</p>
          <input
            className="field text-center text-2xl font-extrabold tracking-widest uppercase"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABC123"
          />
          <button
            className="btn btn-accent"
            onClick={join}
            disabled={code.length !== 6 || joining}
          >
            {joining ? 'Connecting…' : 'Connect to laptop'}
          </button>
        </section>
      )}

      {room.state === 'connected' && (
        <p className="rounded-xl bg-accent px-4 py-3 font-extrabold text-black">
          ● Streaming to laptop
        </p>
      )}

      {room.error && (
        <p role="alert" className="rounded-xl bg-hot p-3 font-bold text-white">{room.error}</p>
      )}

      {cam.stream && (
        <button className="btn" onClick={() => { cam.stop(); room.close(); }}>Stop</button>
      )}
    </div>
  );
}

// ── Router ───────────────────────────────────────────────────────────────────
export default function RoomPage() {
  const { code } = useParams<{ code?: string }>();
  // If URL has a code, this is the phone side; otherwise laptop side
  return code ? <CallerView paramCode={code} /> : <AnswererView />;
}