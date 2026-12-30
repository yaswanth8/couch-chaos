import type { Bot } from '../bot.ts';
import { moment } from './scene.ts';
import type { SameSecondView } from './server.ts';

/** Watches the TV and guesses the moment, a little early or late. */
export const sameSecondBot: Bot = (me, tv, rng) => {
  const v = me.view as SameSecondView;
  const scene = (tv.view as SameSecondView).scene;
  if (v.phase !== 'go' || !v.playing || v.locked || !scene) return [];
  const guess = moment(scene) ?? 6000 + rng() * 2500;
  return [{ a: { k: 'tap' }, after: guess * (0.88 + rng() * 0.24) }];
};
