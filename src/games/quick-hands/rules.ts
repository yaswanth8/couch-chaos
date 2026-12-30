import type { Wave } from './deal.ts';

export const RULES: Record<Wave, { name: string; rule: string }> = {
  match: { name: 'Match it', rule: 'Slap the tile that matches the card: same shape, same color.' },
  read: { name: 'Read it', rule: 'The card is words now. Do what they say and ignore the ink they’re written in.' },
  nothing: { name: 'Nothing alike', rule: 'Slap the one tile with a different shape and a different color from the card.' },
};
