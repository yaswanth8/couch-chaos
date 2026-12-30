import type { Bot } from '../bot.ts';
import { isMatch } from './deal.ts';
import type { QuickHandsView } from './server.ts';

export const quickHandsBot: Bot = (me, tv, rng) => {
  const v = me.view as QuickHandsView;
  const card = (tv.view as QuickHandsView).card;
  if (v.phase !== 'flash' || !v.hand || v.tapped !== null || !card) return [];
  const i = v.hand.findIndex((t) => isMatch(v.kind, card, t));
  const after = 450 + rng() * 1200;
  if (i >= 0) return rng() < 0.9 ? [{ a: { k: 'tap', i }, after }] : [];
  return rng() < 0.12 ? [{ a: { k: 'tap', i: Math.floor(rng() * 4) }, after }] : [];
};
