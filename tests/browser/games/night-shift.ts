import type { Drive } from '../run.ts';
import { answers, type Scene } from '../../../src/games/night-shift/deal.ts';
import type { NightShiftView } from '../../../src/games/night-shift/server.ts';

let before: Scene | null = null;

/** What really changed, worked out from the TV as a person would. */
function spotted(a: Scene, b: Scene): string[] {
  const key = (s: Scene, k: string) => JSON.stringify(s.things.filter((t) => t.kind === k).map((t) => [t.slot, t.colour, t.turned]));
  return [...new Set([...a.things, ...b.things].map((t) => t.kind))].filter((k) => key(a, k) !== key(b, k));
}

/** Round 1, 2 and 7 in full. The rest are skipped, except for a picture of each reveal. */
export default async function play(d: Drive) {
  const v = d.view as NightShiftView;
  const full = v.round <= 2 || v.round === 7;
  if (d.phase === 'look') {
    before = v.scene;
    await d.sleep(full ? 500 : 0);
    if (full) { await d.shot(`look${v.round}`, d.first ? [0] : []); await d.fits(`look ${v.round}`); }
    d.skip();
  } else if (d.phase === 'dark') {
    if (d.first) { await d.sleep(700); await d.shot('dark', [0]); await d.fits('dark'); }
    if (!full) d.skip();
  } else if (d.phase === 'find') {
    if (!full) { d.skip(); return; }
    await d.sleep(400);
    await d.shot(`find${v.round}`, [0, 1]);
    await d.fits(`find ${v.round}`);
    const right = spotted(before!, v.scene!);
    await d.each(async (p, i) => {
      if (i === 3 && v.round === 1) return;
      const sel = i % 3 === 2 ? `.ns-choice:nth-child(${1 + (i % 6)})` : `.ns-choice[data-kind="${right[i % right.length]}"]`;
      await d.sleep(120 * i);
      if (i === 1) await p.dblclick(sel, { timeout: 1500 }).catch(() => {});
      else await d.tap(p, sel);
    });
    if (v.round === 1) { await d.shot('picked', [0]); await d.fits('picked'); d.skip(); }
  } else {
    if (v.reveal!.changes.length && answers(v.reveal!.changes).length === 0) throw new Error('nothing changed');
    await d.sleep(300);
    await d.shot(`reveal${v.round}`, full ? [0, 2, 6] : []);
    await d.fits(`reveal ${v.round}`);
    d.skip();
  }
}
