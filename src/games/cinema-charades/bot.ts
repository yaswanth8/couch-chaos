import type { Bot } from '../bot.ts';
import { shuffle } from '../../shared/rng.ts';
import { films, wordCount } from './content.ts';
import type { CinemaCharadesView } from './server.ts';

/** Can't see the acting, so it tries films that fit the clues on the TV. */
export const cinemaCharadesBot: Bot = (me, _tv, rng) => {
  const v = me.view as CinemaCharadesView;
  if (v.phase !== 'act' || !v.me) return [];
  const fits = films.filter((f) => f.lang === v.lang && wordCount(f.title) === v.words && !v.me!.tried.includes(f.id));
  const first = 3000 + rng() * 6000;
  return shuffle(rng, fits).slice(0, 12).map((f, i) => ({ a: { k: 'guess', film: f.id }, after: first + i * 4500 + rng() * 800 }));
};
