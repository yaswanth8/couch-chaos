import type { Bot, BotMove } from '../bot.ts';
import { wordMs } from './rules.ts';
import type { KabaddiView } from './server.ts';

export const kabaddiBot: Bot = (me, _tv, rng) => {
  const v = me.view as KabaddiView;
  if (v.role === 'raider') {
    if (v.phase === 'ready') return [{ a: { k: 'press' }, after: 400 + rng() * 1200 }];
    if (v.phase !== 'raid') return [];
    // Now and then a thumb slips straight off, as people do before they know the game.
    const hold = !v.again && rng() < 0.1 ? 200 : 2500 + rng() * 6500;
    const moves: BotMove[] = [];
    for (let t = 500; t < hold; t += 500) moves.push({ a: { k: 'still' }, after: t });
    return [...moves, { a: { k: 'release' }, after: hold }];
  }
  if (v.phase !== 'raid' || rng() < 0.15) return [];
  // Most defenders go with a word of the chant that everyone can hear.
  const word = 4 + (v.raid * 3) % 6;
  const after = rng() < 0.6 ? word * wordMs(v.breath) + 150 + rng() * 400 : 2800 + rng() * 6500;
  return [{ a: { k: 'tackle' }, after }];
};
