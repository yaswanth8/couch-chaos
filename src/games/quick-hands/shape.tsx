import type { Color, Shape, Tile } from './deal.ts';

const PATHS: Record<Shape, string> = {
  star: 'M50 6L62.5 36.5L95 39L70 60.5L78 93L50 75.5L22 93L30 60.5L5 39L37.5 36.5Z',
  heart: 'M50 90C14 64 6 46 6 32C6 17 17 8 29 8C39 8 46 13 50 22C54 13 61 8 71 8C83 8 94 17 94 32C94 46 86 64 50 90Z',
  moon: 'M66 6A45 45 0 1 0 94 68A37 37 0 0 1 66 6Z',
  block: 'M12 12H88V88H12Z',
  drop: 'M50 5C66 30 82 46 82 63A32 32 0 0 1 18 63C18 46 34 30 50 5Z',
  bolt: 'M60 4L16 56H44L36 96L84 40H54Z',
};
export const HEX: Record<Color, string> = { red: '#ff4a4a', blue: '#4b9dff', yellow: '#ffd93b', green: '#2fce74', white: '#ffffff' };

/** Drawn here, not as emoji, so it looks the same on every phone and on the TV. */
export const Glyph = ({ t }: { t: Tile }) => (
  <svg class="glyph" viewBox="0 0 100 100" role="img" aria-label={`${t.c} ${t.s}`}>
    <path d={PATHS[t.s]} fill={HEX[t.c]} stroke={HEX[t.c]} stroke-width="6" stroke-linejoin="round" />
  </svg>
);
