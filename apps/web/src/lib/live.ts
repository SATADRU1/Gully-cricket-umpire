import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { MatchView } from './match';
import { generateRoomCode, roomChannel } from './room';

export interface LiveBatter {
  name: string;
  runs: number;
  balls: number;
}

export interface LiveSnapshot {
  team: string;
  innings: number;
  runs: number;
  wickets: number;
  overs: string;
  oversTotal: number;
  runRate: string;
  freeHit: boolean;
  need: { runs: number; balls: number; rrr: string | null } | null;
  striker: LiveBatter | null;
  nonStriker: LiveBatter | null;
  bowler: { name: string; figures: string } | null;
  thisOver: string[];
  lastOver: string[];
}

export type LiveMessage = LiveSnapshot & { at: number };

/** Turns the scoring state into the small summary that viewers receive. */
export function buildSnapshot(view: MatchView): LiveSnapshot {
  const { state, config, record, inningsIndex } = view;
  const bpo = config.rules.ballsPerOver;
  const bowlerName = record.bowlerByOver[state.completedOvers.length] ?? null;

  const batter = (name: string | null): LiveBatter | null => {
    if (!name) return null;
    const b = state.batters.find((x) => x.name === name);
    return { name, runs: b?.runs ?? 0, balls: b?.balls ?? 0 };
  };

  const fig = state.bowlers.find((b) => b.name === bowlerName);
  const last = state.completedOvers[state.completedOvers.length - 1];

  return {
    team: config.battingTeam.name,
    innings: inningsIndex + 1,
    runs: state.runs,
    wickets: state.wickets,
    overs: String(state.overs),
    oversTotal: config.rules.oversPerInnings,
    runRate: state.runRate.toFixed(2),
    freeHit: Boolean(state.freeHit),
    need:
      state.target !== undefined
        ? {
            runs: state.runsNeeded ?? 0,
            balls: state.ballsLeft ?? 0,
            rrr: state.requiredRate !== undefined ? state.requiredRate.toFixed(2) : null,
          }
        : null,
    striker: batter(state.striker),
    nonStriker: batter(state.nonStriker),
    bowler: bowlerName
      ? {
          name: bowlerName,
          figures: fig
            ? `${Math.floor(fig.legalBalls / bpo)}.${fig.legalBalls % bpo}-${fig.runs}-${fig.wickets}`
            : '0.0-0-0',
        }
      : null,
    thisOver: state.currentOver.map((b) => b.label),
    lastOver: last ? last.map((b) => b.label) : [],
  };
}

/** Scorer side: opens a live channel and keeps it updated. */
export function useLiveBroadcast(snapshot: LiveSnapshot) {
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chRef = useRef<RealtimeChannel | null>(null);
  const latest = useRef(snapshot);
  latest.current = snapshot;

  const push = useCallback(() => {
    void chRef.current?.send({
      type: 'broadcast',
      event: 'live',
      payload: { ...latest.current, at: Date.now() },
    });
  }, []);

  const stop = useCallback(() => {
    if (chRef.current) void chRef.current.unsubscribe();
    chRef.current = null;
    setCode(null);
  }, []);

  const start = useCallback(async () => {
    stop();
    setError(null);
    try {
      const c = generateRoomCode();
      const ch = roomChannel(c);
      ch.on('broadcast', { event: 'hello' }, () => push()); // a viewer just joined
      await new Promise<void>((resolve, reject) => {
        ch.subscribe((s) => {
          if (s === 'SUBSCRIBED') resolve();
          if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') reject(new Error('Could not open the live channel.'));
        });
      });
      chRef.current = ch;
      setCode(c);
      push();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start live sharing.');
    }
  }, [stop, push]);

  const json = JSON.stringify(snapshot);
  useEffect(() => {
    if (code) push(); // something changed in the match
  }, [json, code, push]);

  useEffect(() => {
    if (!code) return;
    const id = setInterval(push, 5000); // heartbeat, so late viewers catch up
    return () => clearInterval(id);
  }, [code, push]);

  // keep the screen awake while sharing, or updates stop when the phone sleeps
  const lock = useRef<WakeLockSentinel | null>(null);
  useEffect(() => {
    if (!code || !('wakeLock' in navigator)) return;
    const ask = async () => {
      try {
        lock.current = await navigator.wakeLock.request('screen');
      } catch {
        // not allowed right now
      }
    };
    void ask();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void ask();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void lock.current?.release();
      lock.current = null;
    };
  }, [code]);

  useEffect(() => stop, [stop]); // stop sharing when leaving the screen

  return { code, error, start, stop };
}