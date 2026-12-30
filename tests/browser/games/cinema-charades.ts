import type { Drive } from '../run.ts';
import { films } from '../../../src/games/cinema-charades/content.ts';

let turn = 0;

/** Opens the box and types, the way a person does. */
const type = async (p: any, text: string) => {
  await p.tap('.cc-entry input', { timeout: 1500 }).catch(() => {});
  await p.fill('.cc-entry input', text, { timeout: 1500 }).catch(() => {});
};

export default async function play(d: Drive) {
  if (d.phase === 'up') {
    turn++;
    if (turn > 4) return d.skip();
    if (d.first) { await d.sleep(500); await d.shot('up', [0, 1, 2]); await d.fits('cinema up'); }
    return;
  }
  const ids = d.phones.map((_, i) => i);
  const actor = ids.find((i) => !d.viewOf(i)?.me) ?? 0;
  if (d.phase === 'act') {
    if (turn > 4) return d.skip();
    const film = d.viewOf(actor).film;
    const right = `.cc-found li:first-child button`;
    const guessers = ids.filter((i) => i !== actor);
    if (turn === 1) {
      await d.sleep(900);
      await d.shot('act-start', [actor, guessers[0]]);
      // Every title must fit the actor's card.
      const wide = await d.phones[actor].evaluate((all: string[]) => {
        const h = document.querySelector('.cc-slip h1') as HTMLElement, was = [h.textContent, h.style.cssText];
        const bad = all.filter((t) => { h.textContent = t; h.style.setProperty('--longest', String(Math.max(...t.split(' ').map((w) => w.length)))); return h.scrollWidth > h.clientWidth + 1; });
        h.textContent = was[0]; h.style.cssText = was[1]!;
        return bad;
      }, films.map((f) => f.title));
      if (wide.length) throw new Error(`Too wide on the actor's phone: ${wide}`);
      await d.each(async (p, i) => { if (i !== actor) await type(p, ['ma', 'nuvu', 'dil', 'baahu', 'geeta', 'ka', 'chu'][i % 7]); });
      await d.fits('cinema typing');
      await d.shot('typing', guessers.filter((i) => i % 3 === 0 || i === 1));
      // The keyboard covers about 270 of 640 pixels. Four films must stay in reach above it.
      for (const i of guessers.filter((x) => x % 3 === 0)) {
        const low = await d.phones[i].evaluate(() => [...document.querySelectorAll('.cc-found button')].slice(0, 4).map((e) => e.getBoundingClientRect()).filter((r) => r.bottom > 370 || r.height < 44).length);
        if (low) throw new Error(`${low} of the first four films are under the keyboard`);
      }
      const other = films.find((f) => f.id !== film.id)!;
      await type(d.phones[guessers[0]], other.title);
      await d.phones[guessers[0]].dblclick(right).catch(() => {});
      await d.sleep(300);
      await d.shot('wrong', [guessers[0]]);
    }
    // Everyone but the last gets it. The others leave the turn to be cut short.
    for (const i of guessers.slice(0, turn === 2 ? undefined : -2)) {
      await type(d.phones[i], film.title);
      if (turn === 1 && i === guessers[0]) await d.sleep(3000);
      await d.tap(d.phones[i], right);
    }
    if (turn === 1) { await d.sleep(500); await d.shot('got', [actor, guessers[0]]); await d.fits('cinema got'); }
    if (turn !== 2) d.skip();
    return;
  }
  await d.sleep(turn <= 3 ? 900 : 0);
  if (turn <= 3) { await d.shot(`reveal${turn}`, [0, 1]); await d.fits('cinema reveal'); }
  if (turn === 1) {
    // And the screen on the TV. The longest one stays up for a picture.
    const bad = await d.tv.evaluate((all: [string, string][]) => {
      const h = document.querySelector('.cc-title h1') as HTMLElement, p = document.querySelector('.cc-title .cc-script') as HTMLElement;
      const box = document.querySelector('.cc-screen')!.getBoundingClientRect();
      return all.filter(([t, x]) => {
        h.textContent = t; h.className = t.length > 22 ? 'cc-long' : ''; p.textContent = x;
        const r = document.querySelector('.cc-title')!.getBoundingClientRect();
        return h.scrollWidth > h.clientWidth + 1 || r.top < box.top + 20 || r.bottom > box.bottom - 10 || r.width > box.width - 60;
      }).map(([t]) => t);
    }, [...films].sort((a, b) => a.title.length - b.title.length).map((f) => [f.title, f.script]));
    if (bad.length) throw new Error(`Doesn't fit the TV screen: ${bad}`);
    await d.shot('longest', []);
  }
  d.skip();
}
