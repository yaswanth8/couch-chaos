import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { questions } from './content.ts';

export type Side = 'left' | 'right';
export interface FenceSittersView {
  /** side: pick your own. guess: predict the left side. hop: cushions jump down. reveal: points. */
  phase: 'side' | 'guess' | 'hop' | 'reveal';
  text: string;
  left: string;
  right: string;
  round: number;
  rounds: number;
  /** Who has acted in this phase. */
  done: string[];
  /** Your own side and guess. Nobody else sees them before the cushions jump. */
  mine: Side | null;
  guess: number | null;
  /** The guesses that are still possible for you. If you picked left, it can't be none. */
  options: number[];
  /** How many people picked a side. Predictions are out of this. */
  of: number;
  /** Fewer than two people picked, so there is nothing to predict. */
  few: boolean;
  /** Null until the cushions jump. */
  sides: Record<string, Side> | null;
  guesses: Record<string, number> | null;
  gained: Record<string, number> | null;
  /** The only person on a side. Up to two people, when there are only two. */
  alone: string[];
}

export const ROUNDS = 8;
export const EXACT = 100;
export const CLOSE = 40;
export const ALONE = 50;
const SIDE_MS = 20_000;
const GUESS_MS = 20_000;
/** Matches the length of the jump on the TV. */
const HOP_MS = 3_200;
const REVEAL_MS = 8_500;
const FEW_MS = 4_000;
/** A moment to change your mind after the last person is in. */
const SETTLE_MS = 1_200;

export const fenceSitters: GameModule = {
  id: 'fence-sitters',
  name: 'Fence Sitters',
  tagline: 'Pick a side. Then guess how the room split.',
  howTo: [
    'A question comes up with two sides. Pick yours in secret.',
    'Then guess how many people picked the left side. Spot on is 100, one off is 40.',
    'If you’re the only one on your side, that’s 50 more.',
  ],
  minutes: 5,
  create: (ctx) => new FenceSitters(ctx),
};

class FenceSitters implements Game {
  private round = 0;
  private question = { text: '', left: '', right: '' };
  private sides = new Map<string, Side>();
  private guesses = new Map<string, number>();
  private gained: Record<string, number> | null = null;

  constructor(private ctx: GameContext) {}

  start() { this.next(); }

  private next() {
    if (this.round === ROUNDS) return this.ctx.end();
    this.round++;
    const [q] = this.ctx.history.pick('fence-sitters', questions, 1, this.ctx.rng);
    const [left, right] = this.ctx.rng() < 0.5 ? [q.a, q.b] : [q.b, q.a];
    this.question = { text: q.text, left, right };
    this.sides.clear();
    this.guesses.clear();
    this.gained = null;
    this.ctx.phase('side', SIDE_MS, () => (this.few() ? this.reveal() : this.ctx.phase('guess', GUESS_MS, () => this.hop())));
  }

  private hop() {
    if (this.few()) this.reveal();
    else this.ctx.phase('hop', HOP_MS, () => this.reveal());
  }

  private reveal() {
    this.gained = {};
    const few = this.few();
    if (!few) {
      const left = this.count('left');
      const alone = this.alone();
      for (const id of this.ctx.players()) {
        const guess = this.guesses.get(id);
        const off = guess === undefined ? Infinity : Math.abs(guess - left);
        const points = (off === 0 ? EXACT : off === 1 ? CLOSE : 0) + (alone.includes(id) ? ALONE : 0);
        if (guess !== undefined || this.sides.has(id)) this.gained[id] = this.ctx.score(id, points);
      }
    }
    this.ctx.phase('reveal', few ? FEW_MS : REVEAL_MS, () => this.next());
  }

  private few() { return this.sides.size < 2; }
  private count(side: Side) { return [...this.sides.values()].filter((v) => v === side).length; }

  /** With only two people picking, a split would make both of them "alone", so it takes three. */
  private alone(): string[] {
    if (this.sides.size < 3) return [];
    return [...this.sides].filter(([, v]) => this.count(v) === 1).map(([id]) => id);
  }

  private options(id: string | null): number[] {
    const mine = id && this.sides.get(id);
    const all = Array.from({ length: this.sides.size + 1 }, (_, n) => n);
    return all.filter((n) => !(mine === 'left' && n === 0) && !(mine === 'right' && n === this.sides.size));
  }

  // Both answers can be changed until the phase ends. The last one counts, so a double tap does nothing.
  action(id: string, a: any): boolean {
    const phase = this.ctx.phaseName();
    if (a?.k === 'side' && phase === 'side' && (a.v === 'left' || a.v === 'right')) this.sides.set(id, a.v);
    else if (a?.k === 'guess' && phase === 'guess' && this.options(id).includes(a.n)) this.guesses.set(id, a.n);
    else return false;
    this.onPresence();
    return true;
  }

  onPresence() {
    const phase = this.ctx.phaseName();
    const done = phase === 'side' ? this.sides : phase === 'guess' ? this.guesses : null;
    if (done?.size && this.ctx.players().every((p) => done.has(p) || !this.ctx.present(p))) this.ctx.hurry(SETTLE_MS);
  }

  onJoin() { /* Whoever sits down can pick or predict straight away. */ }

  onLeave(id: string) {
    this.sides.delete(id);
    this.guesses.delete(id);
    // The total just shrank. Anyone whose guess can no longer happen gets to guess again.
    if (this.ctx.phaseName() === 'guess') {
      for (const [p, n] of this.guesses) if (!this.options(p).includes(n)) this.guesses.delete(p);
    }
  }

  view(id: string | null): FenceSittersView {
    const phase = this.ctx.phaseName() as FenceSittersView['phase'];
    const open = phase === 'hop' || phase === 'reveal';
    return {
      phase, ...this.question, round: this.round, rounds: ROUNDS,
      done: phase === 'side' ? [...this.sides.keys()] : phase === 'guess' ? [...this.guesses.keys()] : [],
      mine: (id && this.sides.get(id)) || null,
      guess: (id ? this.guesses.get(id) : undefined) ?? null,
      options: id && phase === 'guess' ? this.options(id) : [],
      of: this.sides.size,
      few: phase !== 'side' && this.few(),
      sides: open ? Object.fromEntries(this.sides) : null,
      guesses: open ? Object.fromEntries(this.guesses) : null,
      gained: phase === 'reveal' ? this.gained : null,
      alone: phase === 'reveal' ? this.alone() : [],
    };
  }
}
