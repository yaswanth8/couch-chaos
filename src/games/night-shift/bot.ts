import type { Bot } from '../bot.ts';
import { pickOne } from '../../shared/rng.ts';
import type { NightShiftView } from './server.ts';

/** Bots have no memory of the first room, so they guess. */
export const nightShiftBot: Bot = (me, _tv, rng) => {
  const v = me.view as NightShiftView;
  if (v.phase !== 'find' || !v.choices || v.mine) return [];
  return [{ a: { k: 'pick', round: v.round, kind: pickOne(rng, v.choices) }, after: 1500 + rng() * 7000 }];
};
