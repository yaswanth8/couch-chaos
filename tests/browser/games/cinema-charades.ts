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
  d.skip();
}
