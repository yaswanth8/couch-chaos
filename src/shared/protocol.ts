export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
export const NAME_LIMIT = 12;

export type Stage = 'lobby' | 'intro' | 'game' | 'results';

export interface PublicPlayer {
  id: string;
  name: string;
  /** Seat number 0 to 7. Decides colour and pattern. */
  seat: number;
  on: boolean;
  host: boolean;
  /** Points in the current or last game. */
  points: number;
  /** Party points across the night. */
  party: number;
  /** False when they are waiting to be dealt in. */
  playing: boolean;
}

export interface GameInfo {
  id: string;
  name: string;
  tagline: string;
  howTo: string[];
  minutes: number;
  plays: number;
}

export interface ResultRow { id: string; points: number; place: number; party: number }

export interface JoinInfo { url: string; qr: string; addresses: { url: string; label: string }[] }

export interface RoomState {
  stage: Stage;
  /** Increases on every phase change. Actions name the phase they were made for. */
  phase: number;
  phaseName: string;
  /** Server time when the phase ends, or null when it has no timer. */
  deadline: number | null;
  duration: number | null;
  paused: null | 'host' | 'empty';
  /** Milliseconds left, while paused. */
  remaining: number | null;
  you: string | null;
  players: PublicPlayer[];
  games: GameInfo[];
  gameId: string | null;
  ready: string[];
  results: ResultRow[] | null;
  join: JoinInfo | null;
  notice: string | null;
  // Each game defines its own view type and casts to it.
  view: any;
}

export type Command =
  | { c: 'start'; game: string }
  | { c: 'ready' }
  | { c: 'skip' }
  | { c: 'pause' }
  | { c: 'resume' }
  | { c: 'lobby' }
  | { c: 'kick'; player: string }
  | { c: 'address'; url: string };

export type RefuseReason = 'full' | 'name-taken' | 'bad-name' | 'unknown' | 'kicked';

export type ClientMessage =
  | { t: 'hello'; role: 'tv' }
  | { t: 'hello'; role: 'phone'; token?: string; name?: string }
  | { t: 'act'; id: string; phase: number; at: number; a: unknown }
  | { t: 'cmd'; id: string; cmd: Command }
  | { t: 'ping'; c: number }
  | { t: 'away' };

export type ServerMessage =
  | { t: 'welcome'; token: string | null; you: string | null; now: number }
  | { t: 'state'; s: RoomState }
  | { t: 'ack'; id: string; ok: boolean }
  | { t: 'pong'; c: number; now: number }
  | { t: 'refused'; reason: RefuseReason }
  | { t: 'replaced' };
