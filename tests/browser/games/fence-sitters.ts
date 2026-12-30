import type { Drive } from '../run.ts';

let guessed = 0, revealed = 0;
export default async (d: Drive) => {
  const { phase, view: v } = d;
  if (v.round > 4) return d.skip();
  if (phase === 'side') {
    if (d.first) await d.fits('side');
    // Round 1 a normal split, round 2 one person alone, round 3 someone never picks, round 4 nobody but one.
    await d.each((p, i) => {
      if (v.round === 4 && i) return Promise.resolve();
      if (v.round === 3 && (i === 2 || i === 5)) return Promise.resolve();
      const left = v.round === 2 ? i !== 1 : i % 5 < 3 && i !== 0;
      return p.dblclick(`.fs-side:${left ? 'first' : 'last'}-of-type`, { timeout: 1500 }).catch(() => {});
    });
    await d.sleep(300);
    if (v.round < 4) await d.shot(`side${v.round}`, [0, 1]);
    if (v.round > 2) d.skip();
  } else if (phase === 'guess') {
    guessed++;
    if (guessed === 1) { await d.shot('guess-before', [0]); await d.fits('guess'); }
    await d.each((p, i) => d.tap(p, `.fs-numbers button:nth-child(${1 + ((i * 2 + v.round) % (v.of))})`));
    await d.sleep(250);
    await d.shot(`guess${v.round}`, [0, 2]);
    if (v.round > 2) d.skip();
  } else if (phase === 'hop') {
    if (d.first) { await d.sleep(500); await d.shot('hop', [0]); }
    else { await d.sleep(400); }
  } else {
    revealed++;
    await d.sleep(600);
    await d.shot(`reveal${v.round}`, [0, 1]);
    if (revealed < 3) await d.fits('reveal');
    d.skip();
  }
};
