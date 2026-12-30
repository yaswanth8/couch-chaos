import type { GameModule } from '../server/game.ts';
import { straightFace } from './straight-face/server.ts';
import { lowInk } from './low-ink/server.ts';
import { quickHands } from './quick-hands/server.ts';
import { nightShift } from './night-shift/server.ts';

export const games: GameModule[] = [
  straightFace,
  lowInk,
  quickHands,
  nightShift,
];
