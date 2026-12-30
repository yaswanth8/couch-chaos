import type { Bot } from '../bot.ts';
import { TRIP_MS, type BackseatView } from './server.ts';

/**
 * A driver with nobody to listen to. Plans are made once per trip, so each press guesses the step it will land on.
 * Every driver tries every step and the first one takes it, so a missing driver never stops the car.
 */
export const backseatDriverBot: Bot = (me, _tv, rng) => {
  const v = me.view as BackseatView;
  if (v.phase !== 'drive' || !v.mine.length) return [];
  const out = [];
  for (let i = 0; 600 + i * 1000 < TRIP_MS; i++) {
    const d = v.mine[Math.floor(rng() * v.mine.length)];
    out.push({ a: { k: 'go', d, step: v.step + i }, after: 400 + i * 1000 + rng() * 800 });
  }
  return out;
};
