import type { Drive } from '../run.ts';
import type { BlindBiddersView } from '../../../src/games/blind-bidders/server.ts';

const LOCK = '.bb-bid > .big';

/** Bids on every lot, so the last screen has something to add up, but moves on quickly after the first few. */
export default async (d: Drive) => {
  const v = d.view as BlindBiddersView;
  if (d.phase === 'taste') {
    await d.shot('taste');
    await d.fits('taste');
    await d.each((p) => d.tap(p, '.bb-taste .big'));
  } else if (d.phase === 'bid') {
    if (d.first || v.n === 5) { await d.shot(`bid${v.n}`, [0, 1, 2]); await d.fits(`bid ${v.n}`); }
    await d.each(async (p, i) => {
      const mine = d.viewOf(i) as BlindBiddersView;
      if (!mine?.mine || (i === 6 && v.n % 2)) return;
      // Phone 5 bids far too much, phone 3 always passes, the rest bid a share of what it is worth.
      const want = i === 3 ? 0 : Math.round(mine.mine.worth * (i === 5 ? 1.3 : 0.35 + ((i * 3 + v.n) % 5) / 12));
      if (i === 1) for (let k = 0; k < want; k += 5) await d.tap(p, '.bb-row button:last-child');
      else await p.fill('.bb-control input', String(Math.min(want, Object.values(mine.coins)[i] ?? 0)), { timeout: 500 }).catch(() => {});
      if (v.n === 1 && (i === 0 || i === 5)) await p.screenshot({ path: `${process.argv[2]}/blind-bidders-set-phone${i}.png` });
      await p.dblclick(LOCK, { timeout: 500 }).catch(() => {});
    });
    if (d.first) { await d.sleep(200); await d.shot('locked', [0, 3]); await d.fits('locked'); }
    d.skip();
  } else if (d.phase === 'reveal') {
    if (v.n < 3) { await d.sleep(700); await d.shot(`reveal${v.n}`, [0, 1, 2]); await d.fits(`reveal ${v.n}`); }
    d.skip();
  } else if (d.phase === 'tally') {
    await d.sleep(1000);
    await d.shot('tally', [0, 1, 2]);
    await d.fits('tally');
    d.skip();
  }
};
