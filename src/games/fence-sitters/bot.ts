import type { Bot } from '../bot.ts';
import { pickOne } from '../../shared/rng.ts';
import type { FenceSittersView } from './server.ts';

export const fenceSittersBot: Bot = (me, _tv, rng) => {
  const v = me.view as FenceSittersView;
  if (v.phase === 'side') return [{ a: { k: 'side', v: pickOne(rng, ['left', 'right']) }, after: 2500 + rng() * 6000 }];
  if (v.phase === 'guess') return [{ a: { k: 'guess', n: pickOne(rng, v.options) }, after: 2500 + rng() * 6000 }];
  return [];
};
