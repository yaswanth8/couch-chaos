import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { shuffle } from '../../shared/rng.ts';
import { films, wordCount, type Film, type Lang } from './content.ts';

export interface CinemaCharadesView {
  phase: 'up' | 'act' | 'reveal';
  actor: string;
  lang: Lang;
  words: number;
  turn: number;
  turns: number;
  /** Who has it, in the order they got it. */
  got: string[];
  /** Only the actor, until the reveal. */
  film: null | { id: string; title: string; script: string; lang: Lang; year: number; meaning: string | null };
  /** Only for someone who can guess this one. */
  me: null | {
    /** Wrong titles they already tried. */
    tried: string[];
    /** Milliseconds into the phase when they may guess again. */
    waitUntil: number;
  };
  gained: Record<string, number> | null;
}

const UP_MS = 5_000;
export const ACT_MS = 75_000;
const REVEAL_MS = 7_000;
export const WAIT_MS = 3_000;
const GUESS_POINTS = [100, 80, 60];
const GUESS_REST = 40;
const ACTOR_POINTS = 40;
/** On top for a right guess at the very start, less as the clock runs down. */
const ACTOR_SPEED = 20;

const byId = new Map(films.map((f) => [f.id, f]));

export const cinemaCharades: GameModule = {
  id: 'cinema-charades',
  name: 'Cinema Charades',
  tagline: 'Act out a Telugu or Hindi film. Not one word.',
  howTo: [
    'When it’s your turn, your phone shows a film. Act it out with no words and no sounds.',
    'Everyone else types any bit of the title and taps the film. Spelling doesn’t matter.',
    'Faster guesses score more. A wrong one makes you wait 3 seconds.',
  ],
  minutes: 9,
  create: (ctx) => new CinemaCharades(ctx),
};

class CinemaCharades implements Game {
  private queue: string[] = [];
  private actor = '';
  private film!: Film;
  private turn = 0;
  private got: string[] = [];
  private tried = new Map<string, { ids: string[]; waitUntil: number }>();
  private gained: Record<string, number> = {};

  constructor(private ctx: GameContext) {}

  start() {
    const order = shuffle(this.ctx.rng, this.ctx.players());
    // The same order twice, so nobody acts two turns running.
    this.queue = order.length <= 4 ? [...order, ...order] : order;
    this.nextTurn();
  }

  /** Away while others are here. When everyone is away the room pauses instead. */
  private gone(id: string) {
    return !this.ctx.present(id) && this.ctx.players().some((p) => this.ctx.present(p));
  }

  private nextTurn() {
    // Someone who is away is passed over. They act later if they are back before the turns run out.
    const i = this.queue.findIndex((p) => !this.gone(p));
    if (i < 0) return this.ctx.end();
    [this.actor] = this.queue.splice(i, 1);
    this.turn++;
    [this.film] = this.ctx.history.pick('cinema-charades', films, 1, this.ctx.rng);
    this.got = [];
    this.tried.clear();
    this.gained = {};
    this.ctx.phase('up', UP_MS, () => this.act());
  }

  private act() {
    if (this.gone(this.actor) || !this.ctx.players().includes(this.actor)) return this.nextTurn();
    this.ctx.phase('act', ACT_MS, () => this.ctx.phase('reveal', REVEAL_MS, () => this.nextTurn()));
  }

  action(id: string, a: any, ms: number): boolean {
    if (a?.k !== 'guess' || typeof a.film !== 'string' || this.ctx.phaseName() !== 'act') return false;
    if (id === this.actor || this.got.includes(id) || !byId.has(a.film)) return false;
    const mine = this.tried.get(id) ?? { ids: [], waitUntil: 0 };
    // Trying the same wrong film again is refused, so it can't make the wait longer.
    if (ms < mine.waitUntil || mine.ids.includes(a.film)) return false;
    if (a.film !== this.film.id) {
      this.tried.set(id, { ids: [...mine.ids, a.film], waitUntil: ms + WAIT_MS });
      return true;
    }
    this.gained[id] = this.ctx.score(id, GUESS_POINTS[this.got.length] ?? GUESS_REST);
    this.got.push(id);
    const early = Math.max(0, 1 - ms / ACT_MS);
    this.gained[this.actor] = (this.gained[this.actor] ?? 0) + this.ctx.score(this.actor, ACTOR_POINTS + ACTOR_SPEED * early);
    this.onPresence();
    return true;
  }

  onPresence() {
    if (this.ctx.phaseName() !== 'act') return;
    if (this.gone(this.actor)) return this.ctx.hurry(600);
    const guessing = this.ctx.players().filter((p) => p !== this.actor && this.ctx.present(p) && !this.got.includes(p));
    if (!guessing.length && this.got.length) this.ctx.hurry(800);
  }

  onJoin(id: string) {
    if (id !== this.actor && !this.queue.includes(id) && this.queue.length) this.queue.push(id);
  }

  onLeave(id: string) {
    this.queue = this.queue.filter((p) => p !== id);
    this.got = this.got.filter((p) => p !== id);
    if (id === this.actor && this.ctx.phaseName() !== 'reveal') this.ctx.hurry(0);
  }

  view(id: string | null): CinemaCharadesView {
    const phase = this.ctx.phaseName() as CinemaCharadesView['phase'];
    const f = this.film;
    const mine = id ? this.tried.get(id) : undefined;
    return {
      phase, actor: this.actor, lang: f.lang, words: wordCount(f.title),
      turn: this.turn, turns: this.turn + this.queue.length, got: this.got,
      film: phase === 'reveal' || id === this.actor
        ? { id: f.id, title: f.title, script: f.script, lang: f.lang, year: f.year, meaning: f.meaning ?? null } : null,
      me: id && id !== this.actor && phase !== 'reveal' ? { tried: mine?.ids ?? [], waitUntil: mine?.waitUntil ?? 0 } : null,
      gained: phase === 'reveal' ? this.gained : null,
    };
  }
}
