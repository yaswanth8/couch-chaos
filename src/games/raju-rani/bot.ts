import type { Bot, BotMove } from '../bot.ts';
import { pickOne } from '../../shared/rng.ts';
import type { RajuRaniView } from './server.ts';

export const rajuRaniBot: Bot = (me, _tv, rng) => {
  const v = me.view as RajuRaniView;
  const moves: BotMove[] = [];
  if (v.phase === 'claim' && v.me?.dealt) {
    const opened = 800 + rng() * 4000;
    moves.push({ a: { k: 'open' }, after: opened });
    if (v.row.find((x) => x.id === me.you)?.suspect) {
      const at = opened + 1000 + rng() * 6000;
      moves.push({ a: { k: 'claim', role: pickOne(rng, v.pot) }, after: at });
      if (rng() < 0.3) moves.push({ a: { k: 'claim', role: pickOne(rng, v.pot) }, after: at + 1500 });
    }
  }
  if (v.phase === 'accuse' && v.me?.options.length) {
    moves.push({ a: { k: 'pick', p: pickOne(rng, v.me.options) }, after: 5000 + rng() * 20000 });
  }
  return moves;
};
