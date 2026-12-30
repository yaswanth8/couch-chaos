import type { Bot } from '../bot.ts';
import type { BlindBiddersView } from './server.ts';

/** Bids a share of what the lot is worth to them, never more than they have. */
export const blindBiddersBot: Bot = (me, _tv, rng) => {
  const v = me.view as BlindBiddersView;
  const after = 1500 + rng() * 9000;
  if (v.phase === 'taste') return [{ a: { k: 'ok' }, after }];
  const coins = v.coins[me.you!];
  if (v.phase !== 'bid' || !v.mine || !coins || v.done.includes(me.you!)) return [];
  const n = v.mine.worth < 45 && rng() < 0.6 ? 0 : Math.round(v.mine.worth * (0.35 + rng() * 0.4));
  return [{ a: { k: 'bid', lot: v.n, n: Math.min(coins, n) }, after }];
};
