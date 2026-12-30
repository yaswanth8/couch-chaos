import type { Bot } from '../bot.ts';
import { pickOne } from '../../shared/rng.ts';
import type { PodupuKathaluView } from './server.ts';

/** Some answer at once, some wait for more clues. */
export const podupuKathaluBot: Bot = (me, _tv, rng) => {
  const v = me.view as PodupuKathaluView;
  if (v.phase === 'reveal' || v.mine !== null || (v.phase !== 'third' && rng() < 0.4)) return [];
  return [{ a: { k: 'pick', n: v.n, i: pickOne(rng, [0, 1, 2, 3, 4, 5]) }, after: 2500 + rng() * 9000 }];
};
