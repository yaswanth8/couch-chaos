import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { shuffle } from '../../shared/rng.ts';
import { sets } from './content.ts';
import { DOT_COST, GRID, TANK, strokeCost } from './ink.ts';

export interface LowInkView {
  phase: 'draw' | 'guess' | 'reveal';
  round: number;
  rounds: number;
  /** Your secret and what the server has of your drawing. Only sent to you. */
  draw: { word: string; strokes: number[][]; left: number; done: boolean } | null;
  /** Ink left and done, for each artist. Never the drawing itself. */
  artists: Record<string, { left: number; done: boolean }>;
  turn: number;
  turns: number;
  show: null | {
    artist: string;
    strokes: number[][];
    left: number;
    options: string[];
    guessed: string[];
    mine: number | null;
    canGuess: boolean;
    /** Only the artist, until the reveal. */
    answer: number | null;
    picks: Record<string, number> | null;
    gained: Record<string, number> | null;
  };
}

const DRAW_MS = 60_000;
const GUESS_MS = 25_000;
const REVEAL_MS = 7_000;
const ROUNDS = 2;
const MAX_NUMBERS = 8000;

export const lowInk: GameModule = {
  id: 'low-ink',
  name: 'Low Ink',
  tagline: 'Draw it with as little ink as you dare.',
  howTo: [
    'Everyone draws a secret thing at once. You get one small tank of ink and no eraser.',
    'Ink you don’t use is worth points, so stop as early as you dare.',
    'Then guess each drawing from six things with a similar shape.',
  ],
  minutes: 9,
  create: (ctx) => new LowInk(ctx),
};

interface Drawing { artist: string; options: string[]; answer: number; strokes: number[][]; used: number; numbers: number; done: boolean }

class LowInk implements Game {
  private round = 0;
  private drawings: Drawing[] = [];
  private queue: Drawing[] = [];
  private show: Drawing | null = null;
  private shown = 0;
  private turns = 0;
  private guessers = new Set<string>();
  private picks = new Map<string, number>();
  private gained: Record<string, number> | null = null;

  constructor(private ctx: GameContext) {}

  start() { this.nextRound(); }

  private nextRound() {
    if (this.round >= ROUNDS) { this.ctx.end(); return; }
    this.round++;
    this.show = null;
    this.queue = [];
    const artists = this.ctx.players().filter((p) => this.ctx.present(p));
    const { history, rng } = this.ctx;
    const chosen = history.pick('low-ink-sets', sets, artists.length, rng);
    const taken = new Set<string>();
    this.drawings = artists.map((artist, i) => {
      // An answer never comes back until every other word in its set has been used.
      const words = shuffle(rng, chosen[i].words).filter((w) => !taken.has(w))
        .sort((a, b) => history.lastUsed('low-ink-words', a) - history.lastUsed('low-ink-words', b));
      const word = words[0];
      taken.add(word);
      history.mark('low-ink-words', [word]);
      const options = shuffle(rng, chosen[i].words);
      return { artist, options, answer: options.indexOf(word), strokes: [], used: 0, numbers: 0, done: false };
    });
    this.ctx.phase('draw', DRAW_MS, () => this.startShow());
  }

  private startShow() {
    this.queue = shuffle(this.ctx.rng, this.drawings.filter((d) => d.strokes.length > 0));
    this.turns = this.queue.length;
    this.shown = 0;
    this.nextDrawing();
  }

  private nextDrawing() {
    const d = this.queue.shift();
    if (!d) { this.nextRound(); return; }
    this.show = d;
    this.shown++;
    this.picks.clear();
    this.gained = null;
    this.guessers = new Set(this.ctx.players().filter((p) => p !== d.artist));
    this.ctx.phase('guess', GUESS_MS, () => this.reveal());
  }

  private reveal() {
    const d = this.show!;
    this.gained = {};
    let right = 0;
    for (const [id, pick] of this.picks) {
      if (pick !== d.answer) continue;
      right++;
      this.gained[id] = this.ctx.score(id, 100);
    }
    if (this.ctx.players().includes(d.artist)) {
      const share = this.picks.size ? right / this.picks.size : 0;
      this.gained[d.artist] = this.ctx.score(d.artist, share * (200 + 3 * left(d)));
    }
    this.ctx.phase('reveal', REVEAL_MS, () => this.nextDrawing());
  }

  action(id: string, a: any): boolean {
    const phase = this.ctx.phaseName();
    if (phase === 'draw') {
      const d = this.drawings.find((x) => x.artist === id);
      if (!d) return false;
      if (a?.k === 'ink') return this.ink(d, a);
      if (a?.k === 'done') { d.done = true; this.onPresence(); return true; }
    }
    if (phase === 'guess' && a?.k === 'guess') {
      if (!this.guessers.has(id) || !Number.isInteger(a.i) || a.i < 0 || a.i > 5) return false;
      this.picks.set(id, a.i);
      this.onPresence();
      return true;
    }
    return false;
  }

  /**
   * Points for stroke `s`, starting at number `from` in that stroke.
   * Naming the position makes a resent chunk harmless and a gap detectable.
   */
  private ink(d: Drawing, a: any): boolean {
    if (d.done || !Number.isInteger(a.s) || !Number.isInteger(a.from) || !Array.isArray(a.p)) return false;
    if (a.s < 0 || a.s > d.strokes.length || a.from < 0 || a.p.length % 2 || a.p.length > 2000) return false;
    if (!a.p.every((v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= GRID)) return false;
    if (a.s === d.strokes.length) {
      if (a.from !== 0 || a.p.length < 2) return false;
      d.strokes.push([]);
      d.used += DOT_COST;
    }
    const stroke = d.strokes[a.s];
    if (a.from > stroke.length) return false;
    const fresh: number[] = a.p.slice(stroke.length - a.from);
    for (let i = 0; i < fresh.length; i += 2) {
      const cost = strokeCost(stroke, fresh[i], fresh[i + 1]);
      if (d.used + cost > TANK || d.numbers >= MAX_NUMBERS) { d.used = TANK; d.done = true; break; }
      d.used += cost;
      d.numbers += 2;
      stroke.push(fresh[i], fresh[i + 1]);
    }
    if (d.done) this.onPresence();
    return true;
  }

  onPresence() {
    const phase = this.ctx.phaseName();
    if (phase === 'draw' && this.drawings.every((d) => d.done || !this.ctx.present(d.artist))) this.ctx.hurry(800);
    if (phase === 'guess') {
      const waiting = [...this.guessers].filter((p) => this.ctx.present(p) && !this.picks.has(p));
      if (!waiting.length && this.picks.size) this.ctx.hurry(1500);
    }
  }

  onJoin(id: string) {
    // Guess straight away, unless this is their own drawing come back to haunt them.
    if (this.ctx.phaseName() === 'guess' && this.show?.artist !== id) this.guessers.add(id);
  }

  onLeave(id: string) {
    this.drawings = this.drawings.filter((d) => d.artist !== id);
    const before = this.queue.length;
    this.queue = this.queue.filter((d) => d.artist !== id);
    this.turns -= before - this.queue.length;
    this.guessers.delete(id);
    this.picks.delete(id);
  }

  view(id: string | null): LowInkView {
    const phase = this.ctx.phaseName() as LowInkView['phase'];
    const mine = phase === 'draw' && id ? this.drawings.find((d) => d.artist === id) : undefined;
    const s = phase === 'draw' ? null : this.show;
    const open = phase === 'reveal';
    return {
      phase, round: this.round, rounds: ROUNDS,
      draw: mine ? { word: mine.options[mine.answer], strokes: mine.strokes, left: left(mine), done: mine.done } : null,
      // Phones don't need everyone's ink level, and skipping it saves them a message per stroke.
      artists: phase === 'draw' && !id ? Object.fromEntries(this.drawings.map((d) => [d.artist, { left: left(d), done: d.done }])) : {},
      turn: this.shown, turns: this.turns,
      show: s ? {
        artist: s.artist, strokes: s.strokes, left: left(s), options: s.options,
        guessed: [...this.picks.keys()],
        mine: (id ? this.picks.get(id) : undefined) ?? null,
        canGuess: !!id && this.guessers.has(id),
        answer: open || id === s.artist ? s.answer : null,
        picks: open ? Object.fromEntries(this.picks) : null,
        gained: open ? this.gained : null,
      } : null,
    };
  }
}

const left = (d: Drawing) => Math.round(100 * (1 - d.used / TANK));
