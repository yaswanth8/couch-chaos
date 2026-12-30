import type { RoomState } from '../shared/protocol.ts';
import type { Rng } from '../shared/rng.ts';

/** What a simulated player does in one phase. `after` is milliseconds from the start of the phase. */
export interface BotMove { a: unknown; after: number }
/** Called once per phase per player. `tv` is what the player can see on the TV. */
export type Bot = (me: RoomState, tv: RoomState, rng: Rng) => BotMove[];
