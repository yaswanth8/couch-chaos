import { riddles } from '../../../src/games/podupu-kathalu/content.ts';
import { size } from '../../../src/games/podupu-kathalu/telugu.tsx';
import type { Drive } from '../run.ts';

const texts = riddles.map((r) => ({ te: r.te, tl: r.tl, en: r.en, size: size(r.te), clues: r.clues, id: r.id }));

/** Swaps every riddle into a copy of this screen, with its longest clues, and lists the ones that don't fit. */
const tooLong = (page: any) => page.evaluate((all: typeof texts) => {
  const real = document.querySelector('main')!;
  const copy = real.cloneNode(true) as HTMLElement;
  real.style.display = 'none';
  real.after(copy);
  const bad = all.flatMap((r) => {
    copy.querySelector('.pk-te')!.className = `pk-te ${r.size}`;
    copy.querySelector('.pk-te')!.innerHTML = r.te.split(/(?<=[,.]) /).map((x) => `<span>${x}</span>`).join(' ');
    copy.querySelector('.pk-tl')!.textContent = r.tl;
    copy.querySelector('.pk-en')!.textContent = r.en;
    const tv = [...copy.querySelectorAll('.pk-clues span')];
    tv.forEach((e, i) => { e.textContent = r.clues[i]; });
    if (!tv.length) copy.querySelector('.pk-clue')!.innerHTML = `<b>Clue 3</b> ${[...r.clues].sort((a, b) => b.length - a.length)[0]}`;
    const box = copy.querySelector('.pk-ask')!, range = document.createRange();
    range.selectNodeContents(box);
    const over = Math.round(Math.max(range.getBoundingClientRect().height - box.clientHeight,
      tv.length ? copy.querySelector('.pk-clues')!.scrollHeight - copy.querySelector('.pk-clues')!.clientHeight : 0));
    return over > 0 ? [`${r.id} by ${over}`] : [];
  });
  copy.remove();
  real.style.display = '';
  return bad;
}, texts);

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
  await d.each((p, i) => (now.includes(i) ? d.tap(p, `.pk-options button:nth-child(${1 + ((i + v.n) % 6)})`) : Promise.resolve()));
  await d.sleep(300);
  await d.shot(label, [0, 2]);
  await d.fits(label);
  if (label === '1-third') {
    const bad = await Promise.all([d.tv, ...d.phones.slice(0, 3)].map(tooLong));
    if (bad.some((b) => b.length)) throw new Error(`These riddles don't fit (TV, then three phones): ${JSON.stringify(bad)}`);
  }
  if (d.phase !== 'third') d.skip();
}
