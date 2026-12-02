import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { LiveMessage } from '../lib/live';
import { roomChannel } from '../lib/room';

function Batter({ b, star }: { b: LiveMessage['striker']; star?: boolean }) {
  if (!b) return null;
  return (
    <div className="flex items-baseline justify-between">
      <p className={`text-xl ${star ? 'font-extrabold' : 'font-semibold'}`}>
        {b.name}
        {star ? ' *' : ''}
      </p>
      <p className="text-xl font-bold">
        {b.runs} <span className="text-sm font-medium text-muted">({b.balls})</span>
      </p>
    </div>
  );
}

export default function Watch() {
  const { code = '' } = useParams<{ code: string }>();
  const [data, setData] = useState<LiveMessage | null>(null);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ch: ReturnType<typeof roomChannel> | null = null;
    try {
      ch = roomChannel(code.toUpperCase());
      ch.on('broadcast', { event: 'live' }, ({ payload }) => setData(payload as LiveMessage));
      ch.subscribe((s) => {
        if (s === 'SUBSCRIBED') {
          void ch?.send({ type: 'broadcast', event: 'hello', payload: {} }); // ask for the score now
        }
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not connect.');
    }
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(t);
      if (ch) void ch.unsubscribe();
    };
  }, [code]);

  const stale = data !== null && now - data.at > 15000;

  return (
    <div className="mx-auto grid max-w-md gap-4 pt-6">
      <h1 className="text-4xl font-extrabold">Live score</h1>

      {error && (
        <p role="alert" className="rounded-xl bg-hot p-3 font-bold text-white">
          {error}
        </p>
      )}

      {!data && !error && <p className="text-muted">Waiting for the scorer… ({code.toUpperCase()})</p>}

      {data && (
        <>
          {stale && (
            <p className="rounded-xl bg-hot p-3 font-bold text-white">
              No update for a while. The scorer may be offline.
            </p>
          )}

          <section className="card">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold uppercase tracking-wide text-muted">
                  {data.team} · innings {data.innings}
                </p>
                <p className="text-7xl font-extrabold leading-none">
                  {data.runs}
                  <span className="text-4xl text-muted">/{data.wickets}</span>
                </p>
                <p className="mt-2 font-bold">
                  {data.overs} / {data.oversTotal} ov · RR {data.runRate}
                </p>
              </div>
              {data.freeHit && (
                <span className="rounded-full bg-hot px-3 py-1 text-sm font-extrabold text-white">FREE HIT</span>
              )}
            </div>
            {data.need && (
              <p className="mt-3 rounded-xl bg-accent px-3 py-2 font-bold text-black">
                Need {data.need.runs} off {data.need.balls} balls
                {data.need.rrr && ` · RRR ${data.need.rrr}`}
              </p>
            )}
          </section>

          <section className="card grid gap-1">
            <Batter b={data.striker} star />
            <Batter b={data.nonStriker} />
            {data.bowler && (
              <p className="mt-2 border-t-2 border-ink pt-2 font-semibold">
                <span className="text-muted">Bowling:</span> {data.bowler.name}{' '}
                <span className="text-sm text-muted">{data.bowler.figures}</span>
              </p>
            )}
          </section>

          <section>
            <p className="mb-2 text-sm font-extrabold uppercase tracking-wide text-muted">This over</p>
            <div className="flex min-h-10 flex-wrap gap-2">
              {data.thisOver.length === 0 && <span className="text-muted">New over</span>}
              {data.thisOver.map((l, i) => (
                <span key={i} className="rounded-full border-2 border-ink px-3 py-1 font-extrabold">
                  {l}
                </span>
              ))}
            </div>
            {data.lastOver.length > 0 && (
              <p className="mt-2 text-sm text-muted">Last over: {data.lastOver.join(' ')}</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}