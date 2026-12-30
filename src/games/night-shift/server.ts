import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { shuffle } from '../../shared/rng.ts';
import type { KindId } from './content.ts';
import { answers, dealRound, PAINTS, type Change, type Round, type Scene, type Twist } from './deal.ts';

export interface NightShiftView {
  phase: 'look' | 'dark' | 'find' | 'reveal';
  round: number;
  rounds: number;
  /** How many things change this round. */
  changing: number;
  /** TV only: the room as it is lit right now. In the dark, still the old room. */
  scene: Scene | null;
  choices: KindId[] | null;
  mine: KindId | null;
  /** Saw the first scene, so may answer. */
  watching: boolean;
  watchers: string[];
  answered: string[];
  reveal: null | { changes: Change[]; right: string[]; gained: Record<string, number> };
  /** TV only, in the reveal. */
  pair: null | { before: Scene; after: Scene };
}

/** Objects in the room, seconds to look, seconds to answer, things that change. */
export const LEVELS = [
  { count: 8, look: 11, find: 16, changes: 1 },
  { count: 9, look: 11, find: 16, changes: 1 },
  { count: 10, look: 10, find: 15, changes: 1 },
  { count: 11, look: 10, find: 15, changes: 1 },
  { count: 13, look: 9, find: 14, changes: 1 },
  { count: 14, look: 9, find: 14, changes: 1 },
  { count: 15, look: 8, find: 13, changes: 2 },
  { count: 16, look: 8, find: 13, changes: 2 },
];
const DARK_MS = 2400;
const REVEAL_MS = 9000;
export const RIGHT = 100;
export const SPEED = 100;

export const nightShift: GameModule = {
  id: 'night-shift',
  name: 'Night Shift',
  tagline: 'The lights go out. Something in the room changes.',
  howTo: [
    'Learn the room on the TV before the lights go out.',
    'When they come back, something is different. Tap what changed on your phone.',
    'A right answer earns 100, plus up to 100 for speed. You get one tap.',
  ],
  minutes: 5,
  create: (ctx) => new NightShift(ctx),
};

class NightShift implements Game {
  private round = 0;
  private deal!: Round;
  private paints: number[] = [];
  private used: KindId[] = [];
  private twists: Twist[] = [];
  private watchers = new Set<string>();
  private picks = new Map<string, { kind: KindId; ms: number }>();
  private reveal: NightShiftView['reveal'] = null;

  constructor(private ctx: GameContext) {}

  start() {
    this.paints = shuffle(this.ctx.rng, Array.from({ length: PAINTS }, (_, i) => i));
    this.nextRound();
  }

  private get level() { return LEVELS[this.round - 1]; }

  private nextRound() {
    if (this.round >= LEVELS.length) { this.ctx.end(); return; }
    this.round++;
    const { count, look, changes } = this.level;
    this.deal = dealRound(this.ctx.rng, {
      count, changes, paint: this.paints[this.round % PAINTS], avoid: this.used, recent: this.twists.slice(-2),
    });
    this.used.push(...answers(this.deal.changes));
    this.twists.push(...this.deal.changes.map((c) => c.twist));
    this.picks.clear();
    this.reveal = null;
    this.watchers = new Set(this.ctx.players());
    this.ctx.phase('look', look * 1000, () => this.ctx.phase('dark', DARK_MS, () => this.find()));
  }

  private find() {
    this.ctx.phase('find', this.level.find * 1000, () => this.settle());
    this.onPresence();
  }

  private settle() {
    const right = answers(this.deal.changes);
    const span = this.level.find * 1000;
    const gained: Record<string, number> = {};
    for (const [id, p] of this.picks) {
      gained[id] = right.includes(p.kind) ? this.ctx.score(id, RIGHT + SPEED * Math.max(0, 1 - p.ms / span)) : 0;
    }
    this.reveal = { changes: this.deal.changes, right: [...this.picks].filter(([, p]) => right.includes(p.kind)).map(([id]) => id), gained };
    this.ctx.phase('reveal', REVEAL_MS, () => this.nextRound());
  }

  action(id: string, a: any, ms: number): boolean {
    if (this.ctx.phaseName() !== 'find' || a?.k !== 'pick' || a.round !== this.round) return false;
    if (!this.watchers.has(id) || this.picks.has(id) || !this.deal.choices.includes(a.kind)) return false;
    this.picks.set(id, { kind: a.kind, ms });
    this.onPresence();
    return true;
  }

  onPresence() {
    if (this.ctx.phaseName() !== 'find') return;
    if (!this.ctx.players().some((p) => this.ctx.present(p))) return;
    if (![...this.watchers].some((p) => this.ctx.present(p) && !this.picks.has(p))) this.ctx.hurry(700);
  }

  onJoin(id: string) {
    // They can still learn the room while it is lit.
    if (this.ctx.phaseName() === 'look') this.watchers.add(id);
  }

  onLeave(id: string) {
    this.watchers.delete(id);
    this.picks.delete(id);
    this.onPresence();
  }

  view(id: string | null): NightShiftView {
    const phase = this.ctx.phaseName() as NightShiftView['phase'];
    const { before, after, choices } = this.deal;
    const open = phase === 'reveal';
    return {
      phase, round: this.round, rounds: LEVELS.length, changing: this.level.changes,
      scene: id || open ? null : phase === 'find' ? after : before,
      choices: phase === 'find' && id && this.watchers.has(id) ? choices : null,
      mine: (id && this.picks.get(id)?.kind) || null,
      watching: !!id && this.watchers.has(id),
      watchers: [...this.watchers],
      answered: [...this.picks.keys()],
      reveal: open ? this.reveal : null,
      pair: open && !id ? { before, after } : null,
    };
  }
}
