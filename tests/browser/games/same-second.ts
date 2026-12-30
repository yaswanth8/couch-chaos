import { moment } from '../../../src/games/same-second/scene.ts';
import type { Drive } from '../run.ts';

/** Two full rounds, then a look at each new scene and its reveal. */
export default async function sameSecond(d: Drive) {
  const { round, scene } = d.view;
  const full = round <= 2;
  if (d.phase === 'setup') {
    if (d.first) await d.shot('setup', [0]);
    await d.fits(`setup ${round}`);
    d.skip();
  } else if (d.phase === 'go') {
    const start = Date.now() - 350;
    const at = (ms: number) => d.sleep(Math.max(0, start + ms - Date.now()));
    await at(full ? scene.hide * 0.8 : 1500);
    await d.shot(`go${round}-${scene.kind}`, d.first ? [0] : []);
    await d.fits(`go ${round}`);
    if (full) {
      await at(scene.hide + 700);
      await d.shot(`shut${round}`, []);
      const m = moment(scene) ?? 6000;
      await at(m - 600);
    }
    // Round 2 lands together. The others spread out.
    await d.each(async (p, i) => {
      await d.sleep(round === 2 ? 0 : i * 170 + (i === 6 ? 900 : 0));
      if (round === 3 && i === 1) return;
      await p.dblclick('.ss-button', { timeout: 500 }).catch(() => {});
      if (d.first && i === 0) await d.shot('tapped', [0]);
    });
    if (round === 3) d.skip();
  } else {
    if (round <= 3) { await d.sleep(3500); await d.shot(`reveal${round}`, [0, 1]); await d.fits(`reveal ${round}`); }
    d.skip();
  }
}
