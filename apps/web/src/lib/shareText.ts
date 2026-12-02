import { APP_NAME } from './site';

interface Shareable {
  teams: [string, string];
  resultSummary: string;
}

const PARTY = [
  (w: string) => `🎉 Celebration time for ${w}! Party on! 🥳`,
  (w: string) => `🏆 ${w} take the win. Treats are on the losers! 🍕`,
  (w: string) => `🔥 ${w} owned the gully today. Who's buying the chai? ☕`,
  (w: string) => `👏 Well played, ${w}! The party is on you now. 🎊`,
];

/** The winner is the text before " won by" in the result summary. */
export function winnerOf(summary: string): string | null {
  const m = /^(.+?) won by /i.exec(summary.trim());
  return m ? m[1].trim() : null;
}

export function buildShareText(m: Shareable, link?: string): string {
  const winner = winnerOf(m.resultSummary);
  const party = winner
    ? PARTY[winner.length % PARTY.length](winner)
    : '🤝 What a match! Nobody wanted to leave the ground.';

  return [
    `🏏 ${m.teams[0]} vs ${m.teams[1]}`,
    `📊 ${m.resultSummary}`,
    '',
    party,
    '',
    `Scored live with ${APP_NAME}, the DRS-in-your-hand cricket app.`,
    ...(link ? [link] : []),
  ].join('\n');
}