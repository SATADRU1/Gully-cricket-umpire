import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import SavedMatchView from '../components/SavedMatchView';
import { useSession } from '../lib/auth';
import { removeMatch, setSharing } from '../lib/cloud';
import { db } from '../lib/db';
import type { SavedMatch } from '../lib/db';
import { describeMatch } from '../lib/match';
import { useStore } from '../lib/store';
import { SITE_URL } from '../lib/site';
import { buildShareText } from '../lib/shareText';

const linkFor = (code: string) => `${SITE_URL}/m/${code}`;

async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    window.prompt('Copy this link:', text); // clipboard needs https, so fall back
  }
}

export default function History() {
  const matches = useLiveQuery(() => db.matches.orderBy('playedAt').reverse().toArray(), []);
  const live = useStore((s) => s.match);
  const { session, enabled } = useSession();
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const liveView = live ? describeMatch(live) : null;

  const share = async (m: SavedMatch) => {
    setNote(null);
    try {
      const code = m.shareCode ?? (await setSharing(m, true));
      if (code) {
        await copy(linkFor(code));
        setNote('Link copied. Anyone with it can view this match.');
      }
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not share.');
    }
  };

  const unshare = async (m: SavedMatch) => {
    setNote(null);
    try {
      await setSharing(m, false);
      setNote('Sharing turned off. The old link no longer works.');
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not stop sharing.');
    }
  };
  const shareToGroup = async (m: SavedMatch) => {
    setNote(null);
        const text = buildShareText(m, m.shareCode ? linkFor(m.shareCode) : undefined);
    if (navigator.share) {
      try {
        await navigator.share({ title: `${m.teams[0]} vs ${m.teams[1]}`, text });
      } catch {
        /* the user closed the share sheet */
      }
      return;
    }
    // laptop or http: open WhatsApp with the text ready
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const remove = async (m: SavedMatch) => {
    if (!confirm(`Delete ${m.teams[0]} vs ${m.teams[1]}? This cannot be undone.`)) return;
    setNote(null);
    try {
      await removeMatch(m);
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not delete.');
    }
  };

  return (
    <div className="mx-auto max-w-2xl pt-6">
      <h1 className="text-5xl font-extrabold leading-none">History</h1>
      <p className="mt-3 text-muted">Every finished match. Tap one to see the scorecards.</p>

      <details className="card mt-4">
        <summary className="cursor-pointer font-extrabold">Where is my data stored?</summary>
        <div className="mt-3 grid gap-2 text-sm">
          <p>
            <b>The match you are playing now</b> is kept in this browser (localStorage). It is not in
            History until you press <b>Save match</b>.
          </p>
          <p>
            <b>Saved matches</b> are kept in this browser too (IndexedDB), so they work offline.
            Another browser, a private window, or a different web address has its own separate copy.
          </p>
          <p>
            <b>Signed in?</b> Every saved match is also copied to your cloud account, so you can see
            it on any device. Look for “☁ Saved in cloud” on each match.
          </p>
        </div>
      </details>

      {liveView && live && (
        <section className="card mt-4 bg-accent text-black">
          <p className="text-sm font-extrabold uppercase">In progress, not saved yet</p>
          <p className="text-xl font-extrabold">
            {live.setup.teams[0].name} vs {live.setup.teams[1].name}
          </p>
          <p className="font-bold">
            {liveView.config.battingTeam.name} {liveView.state.runs}/{liveView.state.wickets} (
            {liveView.state.overs} ov) · innings {liveView.inningsIndex + 1}
          </p>
          <Link to="/match" className="btn btn-ink mt-3 px-4 py-2">
            Resume match
          </Link>
        </section>
      )}

      {note && (
        <p role="status" className="mt-4 rounded-xl bg-accent p-3 font-bold text-black">
          {note}
        </p>
      )}

      {matches === undefined && <p className="mt-8 text-muted">Loading…</p>}

      {matches?.length === 0 && (
        <div className="card mt-8 text-center">
          <p className="text-2xl font-extrabold">No saved matches yet</p>
          <p className="mt-1 text-muted">Finish a match and press “Save match”.</p>
          <Link to="/new" className="btn btn-accent mt-4">
            Start a match
          </Link>
        </div>
      )}

      <div className="mt-6 grid gap-4">
        {matches?.map((m) => (
          <section key={m.id} className="card">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xl font-extrabold">
                {m.teams[0]} vs {m.teams[1]}
              </p>
              <p className="text-sm font-bold text-muted">
                {m.syncedAt ? '☁ Saved in cloud' : 'On this device only'}
              </p>
            </div>
            <p className="font-bold">{m.resultSummary}</p>
            <p className="text-sm text-muted">{new Date(m.playedAt).toLocaleString()}</p>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                className="btn px-3 py-1 text-sm"
                onClick={() => setOpenId(openId === m.id ? null : m.id)}
              >
                {openId === m.id ? 'Hide scorecard' : 'Scorecard'}
              </button>
              <button className="btn px-3 py-1 text-sm" onClick={() => shareToGroup(m)}>
                Share to group
              </button>
              {enabled && session && (
                <>
                  <button className="btn px-3 py-1 text-sm" onClick={() => share(m)}>
                    {m.shareCode ? 'Copy link' : 'Share'}
                  </button>
                  {m.shareCode && (
                    <button className="btn px-3 py-1 text-sm" onClick={() => unshare(m)}>
                      Stop sharing
                    </button>
                  )}
                </>
              )}
              <button className="btn px-3 py-1 text-sm" onClick={() => remove(m)}>
                Delete
              </button>
            </div>

            {openId === m.id && (
              <div className="mt-4">
                <SavedMatchView summary={m.resultSummary} innings={m.innings} />
              </div>
            )}
          </section>
        ))}
      </div>

      {enabled && !session && (
        <p className="mt-8 text-center text-muted">
          <Link to="/account" className="font-bold underline">
            Sign in
          </Link>{' '}
          to back up your matches and share them.
        </p>
      )}
    </div>
  );
}