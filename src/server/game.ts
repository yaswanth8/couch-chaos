import type { Rng } from '../shared/rng.ts';
import type { History } from './store.ts';

/** What the room gives a game. Games never touch sockets, timers or the clock. */
export interface GameContext {
  rng: Rng;
  history: History;
  /** Everyone dealt into this game, in seat order, including people who are away. */
  players(): string[];
  /** Connected, or gone for less than the grace period. */
  present(id: string): boolean;
  /** Connected right now, with no grace. For anything held down, such as a button. */
  connected(id: string): boolean;
  /**
   * Start a phase. Actions made for an earlier phase are dropped from now on.
   * onEnd runs once, at the deadline or when endPhase is called.
   */
  phase(name: string, ms: number, onEnd: () => void): void;
  phaseName(): string;
  /** End the current phase within ms. Never makes it longer. */
  hurry(ms: number): void;
  /** Add points. A player's game total never goes below zero. Returns the change made. */
  score(id: string, points: number): number;
  end(): void;
}

export interface Game {
  start(): void;
  /**
   * One action from a dealt-in player. `a` is untrusted JSON.
   * `ms` is the tap time since the phase began, corrected for network delay.
   * Return false to reject. Must tolerate the same action arriving again.
   */
  action(id: string, a: any, ms: number): boolean;
  /** What this player, or the TV when null, may see. Never include a secret. */
  view(id: string | null): unknown;
  /** Someone joined during the game, or came back after missing the start. */
  onJoin(id: string): void;
  /** Someone was removed. They are already out of players(). */
  onLeave(id: string): void;
  /** Someone's presence changed. Check if the phase can end early. */
  onPresence(): void;
}

export interface GameModule {
  id: string;
  name: string;
  tagline: string;
  /** Two or three short lines, shown before the game. */
  howTo: string[];
  minutes: number;
  create(ctx: GameContext): Game;
}
