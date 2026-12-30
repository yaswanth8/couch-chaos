import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { shuffle } from '../../shared/rng.ts';
import { riddles, things, type Riddle, type Thing, type ThingId } from './content.ts';

export interface PodupuKathaluView {
  phase: 'first' | 'second' | 'third' | 'reveal';
  n: number;
  of: number;
  te: string; tl: string; en: string;
  /** Further clues, in English, as they come out. */
  clues: string[];
  options: Thing[];
  /** What a right answer is worth now. */
  worth: number;
  answered: string[];
  /** This player's locked answer. */
  mine: number | null;
  /** Everything below stays null until the reveal. */
  answer: number | null;
  picks: Record<string, number> | null;
  gained: Record<string, number> | null;
  source: Riddle['source'] | null;
}

export const RIDDLES = 8;
export const STAGES = [
  { phase: 'first', worth: 300, ms: 30_000 },
  { phase: 'second', worth: 200, ms: 16_000 },
  { phase: 'third', worth: 100, ms: 15_000 },
] as const;
const REVEAL_MS = 10_000;

export const podupuKathalu: GameModule = {
  id: 'podupu-kathalu',
  name: 'Podupu Kathalu',
  tagline: 'Telugu riddles from grandma’s porch. No Telugu needed.',
  howTo: [
    'Read the riddle in Telugu or English, then pick one of six answers.',
    'Right on the first clue is worth 300. Wait for more clues and it drops to 200, then 100.',
    'You get one answer. Once you tap, it’s locked.',
  ],
  minutes: 7,
  create: (ctx) => new PodupuKathalu(ctx),
};

class PodupuKathalu implements Game {
  private queue: Riddle[] = [];
  private n = 0;
  private stage = 0;
  private riddle!: Riddle;
  private options: ThingId[] = [];
  private picks = new Map<string, { option: number; worth: number }>();
  private gained: Record<string, number> = {};

  constructor(private ctx: GameContext) {}

  start() {
    this.queue = this.ctx.history.pick('podupu-kathalu', riddles, RIDDLES, this.ctx.rng);
    this.nextRiddle();
  }

  private nextRiddle() {
    const next = this.queue.shift();
    if (!next) return this.ctx.end();
    this.n++;
    this.riddle = next;
    this.options = shuffle(this.ctx.rng, [next.id, ...next.wrong]);
    this.picks.clear();
    this.clue(0);
  }

  private clue(stage: number) {
    this.stage = stage;
    const { phase, ms } = STAGES[stage];
    this.ctx.phase(phase, ms, () => {
      if (this.stage < STAGES.length - 1 && !this.allIn()) this.clue(this.stage + 1);
      else this.reveal();
    });
  }

  private reveal() {
    const right = this.options.indexOf(this.riddle.id);
    this.gained = {};
    for (const [id, p] of this.picks) this.gained[id] = p.option === right ? this.ctx.score(id, p.worth) : 0;
    this.ctx.phase('reveal', REVEAL_MS, () => this.nextRiddle());
  }

  /** Everyone who is here has answered. */
  private allIn() {
    return this.picks.size > 0 && this.ctx.players().every((p) => this.picks.has(p) || !this.ctx.present(p));
  }

  action(id: string, a: any): boolean {
    if (a?.k !== 'pick' || a.n !== this.n || this.ctx.phaseName() === 'reveal') return false;
    if (!Number.isInteger(a.i) || a.i < 0 || a.i >= this.options.length || this.picks.has(id)) return false;
    this.picks.set(id, { option: a.i, worth: STAGES[this.stage].worth });
    this.onPresence();
    return true;
  }

  onPresence() {
    if (this.ctx.phaseName() !== 'reveal' && this.allIn()) this.ctx.hurry(900);
  }

  // Someone new can answer the riddle on screen straight away.
  onJoin() {}

  onLeave(id: string) {
    this.picks.delete(id);
    this.onPresence();
  }

  view(id: string | null): PodupuKathaluView {
    const phase = this.ctx.phaseName() as PodupuKathaluView['phase'];
    const open = phase === 'reveal';
    const { te, tl, en, clues, source } = this.riddle;
    return {
      phase, n: this.n, of: RIDDLES, te, tl, en,
      clues: clues.slice(0, this.stage),
      options: this.options.map((o) => things[o]),
      worth: STAGES[this.stage].worth,
      answered: [...this.picks.keys()],
      mine: id ? this.picks.get(id)?.option ?? null : null,
      answer: open ? this.options.indexOf(this.riddle.id) : null,
      picks: open ? Object.fromEntries([...this.picks].map(([p, x]) => [p, x.option])) : null,
      gained: open ? this.gained : null,
      source: open ? source : null,
    };
  }
}
