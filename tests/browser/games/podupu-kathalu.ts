import type { Drive } from '../run.ts';

/** Three riddles are played properly. The rest are skipped, to keep the run short. */
export default async function play(d: Drive) {
  const v = d.view;
  if (v.n > 3) {
    // The longest riddles are where text gets cut off, so every one is still measured.
    if (d.phase === 'first') await d.fits(`riddle ${v.n}`);
    return d.skip();
  }
  const label = `${v.n}-${d.phase}`;
  if (d.phase === 'reveal') {
    await d.sleep(700);
    await d.shot(label, [0, 1, 2]);
    await d.fits(label);
    return d.skip();
  }
  await d.sleep(500);
  const now = { first: [0, 3], second: [1, 4], third: [2, 5, 6, 7] }[d.phase as 'first' | 'second' | 'third'];
  await d.each(async (p, i) => {
    const cut = await p.evaluate(() => {
      const m = document.querySelector('.pk-ask')!;
      return m.scrollHeight > m.clientHeight + 2 || document.querySelector('main')!.scrollHeight > innerHeight;
    }).catch(() => false);
    if (cut) throw new Error(`the riddle is cut off on phone ${i}, ${label}`);
  });
  await d.each((p, i) => (now.includes(i) ? d.tap(p, `.pk-options button:nth-child(${1 + ((i + v.n) % 6)})`) : Promise.resolve()));
  await d.sleep(300);
  await d.shot(label, [0, 2]);
  await d.fits(label);
  if (d.phase !== 'third') d.skip();
}
