import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { createPeer, generateRoomCode, roomChannel } from './room';
import type { RoomRole, SignalMessage } from './room';

export type RoomState = 'idle' | 'waiting' | 'connecting' | 'connected' | 'error';

export function useRoom() {
  const [state, setState] = useState<RoomState>('idle');
  const [code, setCode] = useState<string | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  const peerRef = useRef<RTCPeerConnection | null>(null);
  const chRef = useRef<RealtimeChannel | null>(null);
  const roleRef = useRef<RoomRole | null>(null);
  const scoreCb = useRef<((p: unknown) => void) | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const remoteSet = useRef(false);

  const close = useCallback(() => {
    peerRef.current?.close();
    peerRef.current = null;
    if (chRef.current) void chRef.current.unsubscribe();
    chRef.current = null;
    pendingIce.current = [];
    remoteSet.current = false;
    setRemoteStream(null);
    setState('idle');
    setCode(null);
    setError(null);
  }, []);

  useEffect(() => () => close(), [close]);

  const send = (msg: SignalMessage) => {
    void chRef.current?.send({ type: 'broadcast', event: 'signal', payload: msg });
  };

  const addIce = async (pc: RTCPeerConnection, c: RTCIceCandidateInit) => {
    if (!remoteSet.current) {
      pendingIce.current.push(c); // too early, keep it until the remote description is set
      return;
    }
    try { await pc.addIceCandidate(c); } catch { /* stale candidate */ }
  };

  const setRemote = async (pc: RTCPeerConnection, d: RTCSessionDescriptionInit) => {
    await pc.setRemoteDescription(d);
    remoteSet.current = true;
    for (const c of pendingIce.current) await addIce(pc, c);
    pendingIce.current = [];
  };

  const watch = (pc: RTCPeerConnection) => {
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setState('connected');
      if (pc.connectionState === 'failed') {
        setError('Connection failed. Same Wi-Fi works best; different networks need a TURN server.');
        setState('error');
      }
    };
  };

  // LAPTOP
  const startAsAnswerer = useCallback(async () => {
    close();
    const c = generateRoomCode();
    roleRef.current = 'answerer';
    const pc = createPeer();
    peerRef.current = pc;
    const ch = roomChannel(c);
    chRef.current = ch;
    watch(pc);

    pc.onicecandidate = (e) => {
      if (e.candidate) send({ type: 'ice', from: 'answerer', payload: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => setRemoteStream(e.streams[0] ?? null);

    ch.on('broadcast', { event: 'signal' }, async ({ payload }) => {
      const msg = payload as SignalMessage;
      if (msg.from === 'answerer') return;
      if (msg.type === 'offer') {
        setState('connecting');
        await setRemote(pc, msg.payload as RTCSessionDescriptionInit);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        send({ type: 'answer', from: 'answerer', payload: answer });
      } else if (msg.type === 'ice') {
        await addIce(pc, msg.payload as RTCIceCandidateInit);
      } else if (msg.type === 'score') {
        scoreCb.current?.(msg.payload);
      }
    });

    await new Promise<void>((resolve) => ch.subscribe((s) => s === 'SUBSCRIBED' && resolve()));
    setCode(c); // show the code only once the room is really open
    setState('waiting');
  }, [close]);

  // PHONE
  const joinAsCaller = useCallback(async (c: string, stream: MediaStream) => {
    close();
    setCode(c);
    setState('connecting');
    roleRef.current = 'caller';
    const pc = createPeer();
    peerRef.current = pc;
    const ch = roomChannel(c);
    chRef.current = ch;
    watch(pc);
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));

    pc.onicecandidate = (e) => {
      if (e.candidate) send({ type: 'ice', from: 'caller', payload: e.candidate.toJSON() });
    };

    ch.on('broadcast', { event: 'signal' }, async ({ payload }) => {
      const msg = payload as SignalMessage;
      if (msg.from === 'caller') return;
      if (msg.type === 'answer') await setRemote(pc, msg.payload as RTCSessionDescriptionInit);
      else if (msg.type === 'ice') await addIce(pc, msg.payload as RTCIceCandidateInit);
    });

    await new Promise<void>((resolve) => ch.subscribe((s) => s === 'SUBSCRIBED' && resolve()));
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    send({ type: 'offer', from: 'caller', payload: offer });
  }, [close]);

  const sendScore = useCallback((payload: unknown) => {
    if (roleRef.current) send({ type: 'score', from: roleRef.current, payload });
  }, []);

  const onScore = useCallback((cb: (p: unknown) => void) => { scoreCb.current = cb; }, []);

  return { state, code, remoteStream, error, startAsAnswerer, joinAsCaller, sendScore, onScore, close };
}