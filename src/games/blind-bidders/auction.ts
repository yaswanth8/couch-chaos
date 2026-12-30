import { pickOne, type Rng } from '../../shared/rng.ts';
import type { Trait } from './traits.ts';
import { TRAITS } from './traits.ts';

export const PURSE = 100;
export const LOTS = 10;

/** Points per trait, dealt in a private order. The approved rule is 5 × value, so these are values 2, 3, 5, 7, 10 and 13, already times five. */
export const WORTHS = [10, 15, 25, 35, 50, 65];

export type Taste = Record<Trait, number>;
export const worthOf = (taste: Taste, traits: readonly Trait[]) => traits.reduce((sum, t) => sum + taste[t], 0);

const orders = (list: number[]): number[][] =>
  list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest]));
const TASTES: Taste[] = orders(WORTHS).map((o) => Object.fromEntries(TRAITS.map((t, i) => [t, o[i]])) as Taste);

/**
 * Every taste under which this game's lots add up to the same total, so nobody is dealt a bad hand.
 * The total is the one that the most tastes share.
 */
export function fairTastes(lots: readonly { traits: readonly Trait[] }[]): Taste[] {
  const byTotal = new Map<number, Taste[]>();
  for (const taste of TASTES) {
    const total = lots.reduce((sum, l) => sum + worthOf(taste, l.traits), 0);
    byTotal.set(total, [...(byTotal.get(total) ?? []), taste]);
  }
  return [...byTotal.values()].sort((a, b) => b.length - a.length)[0];
}

/** A taste nobody else has, where possible. */
export function dealTaste(rng: Rng, fair: readonly Taste[], taken: readonly Taste[]): Taste {
  const free = fair.filter((t) => !taken.includes(t));
  return pickOne(rng, free.length ? free : fair);
}

export interface Bid { id: string; n: number; ms: number }

/** Highest first. A tie goes to more coins left, then to the earlier bid. */
export const rankBids = (bids: readonly Bid[], coins: (id: string) => number) =>
  [...bids].sort((a, b) => b.n - a.n || coins(b.id) - coins(a.id) || a.ms - b.ms);
