import type { GameModule } from '../server/game.ts';
import { straightFace } from './straight-face/server.ts';
import { lowInk } from './low-ink/server.ts';
import { quickHands } from './quick-hands/server.ts';
import { fenceSitters } from './fence-sitters/server.ts';
import { blindBidders } from './blind-bidders/server.ts';
import { nightShift } from './night-shift/server.ts';
import { sameSecond } from './same-second/server.ts';
import { kabaddi } from './kabaddi/server.ts';
import { rajuRani } from './raju-rani/server.ts';
import { backseatDriver } from './backseat-driver/server.ts';
import { podupuKathalu } from './podupu-kathalu/server.ts';
import { cinemaCharades } from './cinema-charades/server.ts';

export const games: GameModule[] = [
  straightFace,
  lowInk,
  quickHands,
  fenceSitters,
  blindBidders,
  nightShift,
  sameSecond,
  kabaddi,
  rajuRani,
  backseatDriver,
  podupuKathalu,
  cinemaCharades,
];
