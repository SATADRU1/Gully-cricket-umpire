// Change this import to match the file the grep above found
import { supabase } from './supabase';

export type RoomRole = 'caller' | 'answerer';

export interface SignalMessage {
  type: 'offer' | 'answer' | 'ice' | 'score';
  from: RoomRole;
  payload: unknown;
}

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no look-alike characters

export function generateRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => CHARS[b % CHARS.length]).join('');
}

export function roomChannel(code: string) {
  if (!supabase) {
    throw new Error('Live view needs Supabase. Add the Supabase keys to .env.local and restart the dev server.');
  }
  return supabase.channel('room:' + code, {
    config: { broadcast: { self: false } },
  });
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  // For different networks, add a TURN server here (e.g. a free Metered/Open Relay account):
  // { urls: 'turn:YOUR_HOST:443', username: '...', credential: '...' },
];

export function createPeer(): RTCPeerConnection {
  return new RTCPeerConnection({ iceServers: ICE_SERVERS });
}