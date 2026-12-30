import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { between } from '../../shared/rng.ts';
import { dealCard, dealHand, isMatch, pickHolders, type Card, type Tile, type Wave } from './deal.ts';

export interface QuickHandsView {
  phase: 'wave' | 'ready' | 'flash' | 'snap';
  wave: number;
  kind: Wave;
  turn: number;
  turns: number;
  /** TV during the flash, everyone afterwards. */
  card: Card | null;
  hand: Tile[] | null;
  tapped: number | null;
  results: null | { id: string; ms: number; right: boolean; gained: number }[];
  /** Your matching tile, shown afterwards. */
  match: number | null;
}

const WAVES: Wave[] = ['match', 'read', 'nothing'];
const CARDS = 10;
const AWARDS = [100, 70, 50, 40];
const PENALTY = -50;

export const quickHands: GameModule = {
  id: 'quick-hands',
  name: 'Quick Hands',
  tagline: 'Four tiles in your hand. One flash on the TV.',
  howTo: [
    'Your phone holds four tiles. Learn them, then look at the TV.',
    'When a card flashes and you hold the match, slap your tile before anyone else.',
    'Not everyone has a match. A wrong slap costs 50. The rule changes twice.',
  ],
  minutes: 4,
  create: (ctx) => new QuickHands(ctx),
};

class QuickHands implements Game {
  private wave = -1;
  private turn = 0;
  private card: Card | null = null;
  private hands = new Map<string, Tile[]>();
  private holders: string[] = [];
  private held = new Map<string, number>();
  private taps = new Map<string, { i: number; ms: number }>();
  private results: QuickHandsView['results'] = null;

  constructor(private ctx: GameContext) {}

  start() { this.nextWave(); }

  private nextWave() {
    if (++this.wave >= WAVES.length) { this.ctx.end(); return; }
    this.turn = 0;
    this.card = null;
    this.hands.clear();
    this.results = null;
    this.ctx.phase('wave', 7000, () => this.deal());
  }

  private deal() {
    if (this.turn >= CARDS) { this.nextWave(); return; }
    this.turn++;
    const { rng } = this.ctx;
    const players = this.ctx.players().filter((p) => this.ctx.present(p));
    this.card = dealCard(rng);
    this.holders = pickHolders(rng, players, this.held);
    for (const p of this.holders) this.held.set(p, (this.held.get(p) ?? 0) + 1);
    this.hands = new Map(players.map((p) => [p, dealHand(rng, WAVES[this.wave], this.card!, this.holders.includes(p))]));
    this.taps.clear();
    this.results = null;
    // The wait varies, so nobody can tap on the beat.
    this.ctx.phase('ready', between(rng, 1800, 3400), () => this.ctx.phase('flash', 3000, () => this.settle()));
  }

  private settle() {
    const kind = WAVES[this.wave];
    const all = [...this.taps].map(([id, t]) => ({ id, ms: t.ms, right: isMatch(kind, this.card!, this.hands.get(id)![t.i]) }))
      .sort((a, b) => a.ms - b.ms);
    const right = all.filter((r) => r.right);
    this.results = all.map((r) => ({
      ...r, ms: Math.round(r.ms),
      // Equal times share the better award.
      gained: this.ctx.score(r.id, r.right ? AWARDS[right.filter((x) => x.ms < r.ms).length] ?? 40 : PENALTY),
    }));
    this.ctx.phase('snap', 2600, () => this.deal());
  }

  action(id: string, a: any, ms: number): boolean {
    if (this.ctx.phaseName() !== 'flash' || a?.k !== 'tap') return false;
    const hand = this.hands.get(id);
    if (!hand || !Number.isInteger(a.i) || !hand[a.i] || this.taps.has(id)) return false;
    this.taps.set(id, { i: a.i, ms });
    this.onPresence();
    return true;
  }

  onPresence() {
    if (this.ctx.phaseName() !== 'flash') return;
    const waiting = this.holders.filter((p) => this.ctx.present(p) && !this.taps.has(p));
    // Leave time for a faster tap that is still crossing the Wi-Fi.
    if (!waiting.length) this.ctx.hurry(450);
  }

  /** Dealt in with the next card. */
  onJoin() {}

  onLeave(id: string) {
    this.hands.delete(id);
    this.taps.delete(id);
    this.holders = this.holders.filter((p) => p !== id);
  }

  view(id: string | null): QuickHandsView {
    const phase = this.ctx.phaseName() as QuickHandsView['phase'];
    const kind = WAVES[this.wave];
    const hand = (id && this.hands.get(id)) || null;
    const open = phase === 'snap';
    const match = open && hand ? hand.findIndex((t) => isMatch(kind, this.card!, t)) : -1;
    return {
      phase, wave: this.wave + 1, kind, turn: this.turn, turns: CARDS,
      card: open || (phase === 'flash' && !id) ? this.card : null,
      hand,
      tapped: (id ? this.taps.get(id)?.i : undefined) ?? null,
      results: this.results,
      match: match < 0 ? null : match,
    };
  }
}
