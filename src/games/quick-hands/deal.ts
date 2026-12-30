import { pickOne, shuffle, type Rng } from '../../shared/rng.ts';

export const SHAPES = ['star', 'heart', 'moon', 'block', 'drop', 'bolt'] as const;
export const COLORS = ['red', 'blue', 'yellow', 'green', 'white'] as const;
export type Shape = (typeof SHAPES)[number];
export type Color = (typeof COLORS)[number];
export interface Tile { s: Shape; c: Color }
export type Wave = 'match' | 'read' | 'nothing';
export interface Card extends Tile { /** Colour the words are printed in, for the reading wave. */ ink: Color }

const all: Tile[] = SHAPES.flatMap((s) => COLORS.map((c) => ({ s, c })));
export const same = (a: Tile, b: Tile) => a.s === b.s && a.c === b.c;

export function isMatch(wave: Wave, card: Card, tile: Tile): boolean {
  return wave === 'nothing' ? tile.s !== card.s && tile.c !== card.c : same(tile, card);
}

export function dealCard(rng: Rng): Card {
  const c = pickOne(rng, COLORS);
  return { s: pickOne(rng, SHAPES), c, ink: pickOne(rng, COLORS.filter((x) => x !== c)) };
}

/** Four different tiles with exactly one match, or none. */
export function dealHand(rng: Rng, wave: Wave, card: Card, holds: boolean): Tile[] {
  const matches = all.filter((t) => isMatch(wave, card, t));
  const misses = shuffle(rng, all.filter((t) => !isMatch(wave, card, t)));
  if (wave !== 'nothing') {
    // Near misses make you look twice.
    const near = misses.filter((t) => t.s === card.s || t.c === card.c || (wave === 'read' && t.c === card.ink));
    misses.unshift(...near.slice(0, 2));
  }
  const hand: Tile[] = holds ? [pickOne(rng, matches)] : [];
  for (const t of misses) {
    if (hand.length === 4) break;
    if (!hand.some((h) => same(h, t))) hand.push(t);
  }
  return shuffle(rng, hand);
}

/** Pick who holds a match. Whoever has held least goes first, so turns stay even. */
export function pickHolders(rng: Rng, players: string[], held: Map<string, number>): string[] {
  const count = Math.min(players.length, Math.max(2, Math.round(players.length / 2)));
  return shuffle(rng, players).sort((a, b) => (held.get(a) ?? 0) - (held.get(b) ?? 0)).slice(0, count);
}
