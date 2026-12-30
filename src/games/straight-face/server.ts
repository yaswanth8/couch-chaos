import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { between, shuffle, type Rng } from '../../shared/rng.ts';
import { facts, type Fact } from './content.ts';

export type Call = 'low' | 'true' | 'high';
export interface DialView { text: string; year: boolean; options: number[]; truth: number; locked: boolean }
export interface StraightFaceView {
  phase: 'dial' | 'call' | 'reveal';
  /** Only the person telling this fact receives it. */
  dial: DialView | null;
  locked: string[];
  turn: number;
  turns: number;
  claim: null | {
    teller: string; text: string; year: boolean; number: number;
    called: string[];
    mine: Call | null;
    canCall: boolean;
    /** Only the teller, until the reveal. */
    truth: number | null;
    calls: Record<string, Call> | null;
    gained: Record<string, number> | null;
  };
}

const DIAL_MS = 45_000;
const CALL_MS = 30_000;
const REVEAL_MS = 8_000;

/** Lies either side of the truth, always clearly different and written with similar precision. */
export function dialOptions(fact: Fact, rng: Rng): number[] {
  const n = fact.n;
  const out = new Set<number>();
  if (fact.year) {
    for (const [lo, hi] of [[8, 14], [18, 30], [36, 55], [65, 110]]) {
      out.add(n - Math.round(between(rng, lo, hi)));
      const later = n + Math.round(between(rng, lo, hi));
      if (later <= 2020) out.add(later);
    }
  } else {
    const digits = Math.max(2, String(n).replace(/0+$/, '').length);
    const like = (v: number) => {
      const size = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(v, 1))) + 1 - digits);
      return Math.max(1, Math.round(v / size) * size);
    };
    for (const [lo, hi] of [[0.12, 0.25], [0.32, 0.45], [0.52, 0.63], [0.7, 0.8]]) out.add(like(n * between(rng, lo, hi)));
    for (const [lo, hi] of [[1.25, 1.4], [1.6, 1.9], [2.3, 3], [4, 6]]) out.add(like(n * between(rng, lo, hi)));
    if (n < 6) for (const d of [-2, -1, 1, 2, 3]) if (n + d > 0) out.add(n + d);
  }
  out.delete(n);
  return [...out, n].sort((a, b) => a - b);
}

export const straightFace: GameModule = {
  id: 'straight-face',
  name: 'Straight Face',
  tagline: 'Tell the room a number. Keep a straight face.',
  howTo: [
    'You get a true fact with a number in it. Tell the room the real number, or a lie.',
    'When it’s your turn, sell it out loud.',
    'Everyone else calls it: too low, true or too high.',
  ],
  minutes: 6,
  create: (ctx) => new StraightFace(ctx),
};

interface Tale { teller: string; fact: Fact; options: number[]; choice: number | null }

class StraightFace implements Game {
  private round = 0;
  private rounds = 1;
  private queue: Tale[] = [];
  private current: Tale | null = null;
  private told = 0;
  private callers = new Set<string>();
  private calls = new Map<string, Call>();
  private gained: Record<string, number> | null = null;

  constructor(private ctx: GameContext) {}

  start() {
    this.rounds = this.ctx.players().length <= 4 ? 2 : 1;
    this.nextRound();
  }

  private deal(teller: string): Tale {
    const [fact] = this.ctx.history.pick('straight-face', facts, 1, this.ctx.rng);
    return { teller, fact, options: dialOptions(fact, this.ctx.rng), choice: null };
  }

  private nextRound() {
    this.round++;
    this.current = null;
    const tellers = this.ctx.players().filter((p) => this.ctx.present(p));
    this.queue = shuffle(this.ctx.rng, tellers).map((p) => this.deal(p));
    this.ctx.phase('dial', DIAL_MS, () => this.nextClaim());
  }

  private nextClaim() {
    this.current = this.queue.shift() ?? null;
    this.gained = null;
    this.calls.clear();
    if (!this.current) {
      if (this.round < this.rounds) this.nextRound();
      else this.ctx.end();
      return;
    }
    this.told++;
    this.current.choice ??= this.current.fact.n;
    this.callers = new Set(this.ctx.players().filter((p) => p !== this.current!.teller));
    this.ctx.phase('call', CALL_MS, () => this.reveal());
  }

  private reveal() {
    const { teller, fact, choice } = this.current!;
    const right: Call = choice! < fact.n ? 'low' : choice! > fact.n ? 'high' : 'true';
    this.gained = {};
    let fooled = 0;
    for (const [id, call] of this.calls) {
      if (call === right) this.gained[id] = this.ctx.score(id, 100);
      else fooled++;
    }
    if (this.ctx.players().includes(teller)) {
      this.gained[teller] = this.ctx.score(teller, this.calls.size ? (500 * fooled) / this.calls.size : 0);
    }
    this.ctx.phase('reveal', REVEAL_MS, () => this.nextClaim());
  }

  action(id: string, a: any): boolean {
    if (a?.k === 'lock') {
      const tale = this.queue.find((t) => t.teller === id);
      if (!tale || tale.choice !== null || !tale.options.includes(a.n)) return false;
      tale.choice = a.n;
      this.onPresence();
      return true;
    }
    if (a?.k === 'call') {
      if (this.ctx.phaseName() !== 'call' || !this.callers.has(id) || !['low', 'true', 'high'].includes(a.v)) return false;
      this.calls.set(id, a.v);
      this.onPresence();
      return true;
    }
    return false;
  }

  onPresence() {
    const phase = this.ctx.phaseName();
    if (phase === 'dial' && this.queue.every((t) => t.choice !== null || !this.ctx.present(t.teller))) this.ctx.hurry(800);
    if (phase === 'call') {
      // Someone who joined late may still be on their dial. Don't make the room wait for them.
      const busy = new Set(this.queue.filter((t) => t.choice === null).map((t) => t.teller));
      const waiting = [...this.callers].filter((p) => this.ctx.present(p) && !this.calls.has(p) && !busy.has(p));
      // A moment to change your mind, or for the teller to crack.
      if (!waiting.length && this.calls.size) this.ctx.hurry(2500);
    }
  }

  onJoin(id: string) {
    if (this.queue.some((t) => t.teller === id) || this.current?.teller === id) return;
    // Dealt in at the back of the line, while there is still a line.
    if (this.queue.length) this.queue.push(this.deal(id));
  }

  onLeave(id: string) {
    this.queue = this.queue.filter((t) => t.teller !== id);
    this.callers.delete(id);
    this.calls.delete(id);
    if (this.current?.teller === id && this.ctx.phaseName() === 'call') this.ctx.hurry(0);
  }

  view(id: string | null): StraightFaceView {
    const phase = this.ctx.phaseName() as StraightFaceView['phase'];
    const mine = id ? this.queue.find((t) => t.teller === id) : undefined;
    const c = this.current;
    const open = phase === 'reveal';
    return {
      phase,
      dial: mine ? {
        text: mine.fact.text, year: !!mine.fact.year, options: mine.options, truth: mine.fact.n, locked: mine.choice !== null,
      } : null,
      locked: this.queue.filter((t) => t.choice !== null).map((t) => t.teller),
      turn: this.told,
      turns: this.told + this.queue.length,
      claim: c ? {
        teller: c.teller, text: c.fact.text, year: !!c.fact.year, number: c.choice!,
        called: [...this.calls.keys()],
        mine: (id && this.calls.get(id)) || null,
        canCall: !!id && this.callers.has(id),
        truth: open || id === c.teller ? c.fact.n : null,
        calls: open ? Object.fromEntries(this.calls) : null,
        gained: open ? this.gained : null,
      } : null,
    };
  }
}
