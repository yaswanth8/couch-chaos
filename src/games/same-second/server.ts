import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { shuffle } from '../../shared/rng.ts';
import { setups, type Setup } from './content.ts';
import { closeness, middle, TOGETHER_BONUS, TOGETHER_MS } from './rules.ts';
import { makeScene, moment, type Kind, type Scene } from './scene.ts';

export interface SameSecondView {
  phase: 'setup' | 'go' | 'reveal';
  round: number;
  rounds: number;
  line: string;
  tap: string;
  /** TV only. */
  scene: Scene | null;
  /** This phone plays the current round. */
  playing: boolean;
  /** This phone has tapped. Nobody hears about anyone else's tap until the reveal. */
  locked: boolean;
  reveal: null | {
    taps: { id: string; ms: number; off: number; points: number }[];
    middle: number | null;
    /** When it would have happened, if that means anything. */
    moment: number | null;
    /** Everyone landed within half a second. */
    together: boolean;
    missed: string[];
  };
}

export const ROUNDS = 8;
const SETUP_MS = 9000;
/** Always the same, so the time limit says nothing about the moment. */
const GO_MS = 20_000;
const REVEAL_MS = 10_500;
/** A tap this early was meant for the screen before. */
const TOO_SOON_MS = 500;
const POOL = 'same-second';
/** Easy to follow, so one of these opens the game. */
const OPENERS: Kind[] = ['countdown', 'ball', 'snail', 'lift'];

export const sameSecond: GameModule = {
  id: 'same-second',
  name: 'Same Second',
  tagline: 'Everyone taps at the same instant. Nobody may speak.',
  howTo: [
    'The TV starts something, then the eye shuts. Finish it in your head, and tap when it happens.',
    'You get one tap. The middle tap in the room is the target, so think like the others.',
    'No talking, humming or counting out loud. If you all land within half a second, everyone gets 50 extra.',
  ],
  minutes: 5,
  create: (ctx) => new SameSecond(ctx),
};

class SameSecond implements Game {
  private kinds: Kind[] = [];
  private round = 0;
  private setup!: Setup;
  private scene!: Scene;
  private playing = new Set<string>();
  private taps = new Map<string, number>();
  private result: SameSecondView['reveal'] = null;

  constructor(private ctx: GameContext) {}

  start() {
    this.kinds = this.chooseKinds();
    this.nextRound();
  }

  /** Eight different kinds, taking first from those with the most unused lines. */
  private chooseKinds(): Kind[] {
    const { rng, history } = this.ctx;
    const fresh = (k: Kind) => setups.filter((s) => s.kind === k && !history.lastUsed(POOL, s.id)).length;
    const kinds = shuffle(rng, [...new Set(setups.map((s) => s.kind))])
      .sort((a, b) => fresh(b) - fresh(a)).slice(0, ROUNDS);
    const order = shuffle(rng, kinds);
    const first = order.findIndex((k) => OPENERS.includes(k));
    if (first > 0) order.unshift(...order.splice(first, 1));
    return order;
  }

  private nextRound() {
    const kind = this.kinds[this.round];
    if (!kind) { this.ctx.end(); return; }
    this.round++;
    const { rng, history } = this.ctx;
    [this.setup] = history.pick(POOL, setups.filter((s) => s.kind === kind), 1, rng);
    this.scene = makeScene(kind, this.setup.id, rng);
    this.taps.clear();
    this.result = null;
    this.playing = new Set(this.ctx.players());
    this.ctx.phase('setup', SETUP_MS, () => this.ctx.phase('go', GO_MS, () => this.settle()));
  }

  private settle() {
    const mid = middle([...this.taps.values()]);
    const times = [...this.taps.values()];
    const missed = [...this.playing].filter((p) => !this.taps.has(p));
    const together = mid !== null && !missed.some((p) => this.ctx.present(p))
      && Math.max(...times) - Math.min(...times) <= TOGETHER_MS;
    const taps = [...this.taps].sort((a, b) => a[1] - b[1]).map(([id, ms]) => {
      const points = mid === null ? 0 : closeness(ms - mid);
      this.ctx.score(id, points + (together ? TOGETHER_BONUS : 0));
      return { id, ms: Math.round(ms), off: mid === null ? 0 : Math.round(ms - mid), points };
    });
    this.result = { taps, middle: mid === null ? null : Math.round(mid), moment: moment(this.scene), together, missed };
    this.ctx.phase('reveal', REVEAL_MS, () => this.nextRound());
  }

  action(id: string, a: any, ms: number): boolean {
    if (this.ctx.phaseName() !== 'go' || a?.k !== 'tap') return false;
    if (!this.playing.has(id) || this.taps.has(id) || ms < TOO_SOON_MS) return false;
    this.taps.set(id, ms);
    this.onPresence();
    return true;
  }

  onPresence() {
    if (this.ctx.phaseName() !== 'go') return;
    if (![...this.playing].some((p) => this.ctx.present(p) && !this.taps.has(p))) this.ctx.hurry(700);
  }

  /** Plays at once if the moment hasn't started. Otherwise from the next round, because they missed the start. */
  onJoin(id: string) {
    if (this.ctx.phaseName() === 'setup') this.playing.add(id);
  }

  onLeave(id: string) {
    this.playing.delete(id);
    this.taps.delete(id);
    if (this.result) {
      this.result = {
        ...this.result, taps: this.result.taps.filter((t) => t.id !== id), missed: this.result.missed.filter((p) => p !== id),
      };
    }
  }

  view(id: string | null): SameSecondView {
    const fill = (text: string) => text.replaceAll('{n}', String(this.scene.n));
    return {
      phase: this.ctx.phaseName() as SameSecondView['phase'],
      round: this.round, rounds: ROUNDS,
      line: fill(this.setup.line), tap: fill(this.setup.tap),
      scene: id ? null : this.scene,
      playing: !!id && this.playing.has(id),
      locked: !!id && this.taps.has(id),
      reveal: this.result,
    };
  }
}
