import type { Bot, BotMove } from '../bot.ts';
import type { LowInkView } from './server.ts';

export const lowInkBot: Bot = (me, _tv, rng) => {
  const v = me.view as LowInkView;
  if (v.phase === 'draw' && v.draw && !v.draw.done) {
    const moves: BotMove[] = [];
    let after = 800;
    const strokes = 1 + Math.floor(rng() * 4);
    for (let s = v.draw.strokes.length, end = s + strokes; s < end; s++) {
      const cx = 250 + rng() * 500, cy = 250 + rng() * 500, r = 60 + rng() * 160, turn = 2 + rng() * 5;
      for (let from = 0; from < 40; from += 10) {
        const p: number[] = [];
        for (let i = from; i < from + 10; i += 2) {
          p.push(Math.round(cx + r * Math.cos((i / 40) * turn)), Math.round(cy + r * Math.sin((i / 40) * turn)));
        }
        moves.push({ a: { k: 'ink', s, from, p }, after: (after += 150) });
      }
      after += 400;
    }
    moves.push({ a: { k: 'done' }, after: after + 1000 });
    return moves;
  }
  if (v.phase === 'guess' && v.show?.canGuess) return [{ a: { k: 'guess', i: Math.floor(rng() * 6) }, after: 2500 + rng() * 5000 }];
  return [];
};
