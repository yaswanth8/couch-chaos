import type { Bot, BotMove } from '../bot.ts';
import { pickOne } from '../../shared/rng.ts';
import type { StraightFaceView } from './server.ts';

export const straightFaceBot: Bot = (me, _tv, rng) => {
  const v = me.view as StraightFaceView;
  const moves: BotMove[] = [];
  if (v.dial && !v.dial.locked) moves.push({ a: { k: 'lock', n: pickOne(rng, v.dial.options) }, after: 1500 + rng() * 4000 });
  if (v.phase === 'call' && v.claim?.canCall) {
    moves.push({ a: { k: 'call', v: pickOne(rng, ['low', 'true', 'high']) }, after: 2000 + rng() * 5000 });
  }
  return moves;
};
