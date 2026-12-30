import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { dealTaste, fairTastes, LOTS, PURSE, rankBids, worthOf, type Bid, type Taste } from './auction.ts';
import { lots, type Lot } from './content.ts';
import type { Trait } from './traits.ts';

export interface BlindBiddersView {
  phase: 'taste' | 'bid' | 'reveal' | 'tally';
  /** The lot on show, from 1. 0 before the first. */
  n: number;
  of: number;
  lot: { name: string; note: string; traits: Trait[] } | null;
  /** What the lot after this one is like, so waiting for it can be a plan. */
  next: Trait[] | null;
  /** Everyone's coins left. Public. */
  coins: Record<string, number>;
  /** Who is finished with this phase. Never says how much they bid. */
  done: string[];
  /** Your private side. Null on the TV. Worth is in points, already times five. */
  mine: null | {
    taste: Taste;
    worth: number;
    nextWorth: number | null;
    /** Points from lots won so far. */
    won: number;
  };
  /** Only after the hammer falls. */
  sold: null | {
    winner: string | null; price: number;
    /** Highest first. */
    bids: { id: string; n: number }[];
    /** How a tie was settled. */
    tie: null | 'coins' | 'first';
  };
  /** Only at the end. Best first. */
  tally: null | { id: string; coins: number; worth: number; total: number; lots: { name: string; worth: number; paid: number }[] }[];
}

const TASTE_MS = 25_000;
const BID_MS = 32_000;
const REVEAL_MS = 8_500;
const TALLY_MS = 16_000;

export const blindBidders: GameModule = {
  id: 'blind-bidders',
  name: 'Blind Bidders',
  tagline: 'Odd things for sale. Secret bids. One purse of coins.',
  howTo: [
    'Ten odd lots go under the hammer. Your phone shows what each is worth to you, and only you.',
    'Bid in secret. The highest bid wins the lot and pays. Your 100 coins must last all ten lots.',
    'At the end you score what your lots are worth to you, plus 1 point for each coin left.',
  ],
  minutes: 6,
  create: (ctx) => new BlindBidders(ctx),
};

interface Bidder { coins: number; taste: Taste; won: { lot: Lot; paid: number }[] }

class BlindBidders implements Game {
  private lots: Lot[] = [];
  private fair: Taste[] = [];
  private bidders = new Map<string, Bidder>();
  /** Index of the lot on show. */
  private at = -1;
  private closed = 0;
  private ready = new Set<string>();
  private bids = new Map<string, Bid>();
  private sold: BlindBiddersView['sold'] = null;
  private tally: BlindBiddersView['tally'] = null;

  constructor(private ctx: GameContext) {}

  start() {
    this.lots = this.ctx.history.pick('blind-bidders', lots, LOTS, this.ctx.rng);
    this.fair = fairTastes(this.lots);
    for (const id of this.ctx.players()) this.deal(id);
    this.ctx.phase('taste', TASTE_MS, () => this.nextLot());
  }

  /** The purse shrinks with the lots already gone, for someone who joins late. */
  private deal(id: string) {
    if (this.bidders.has(id)) return;
    const taken = [...this.bidders.values()].map((b) => b.taste);
    this.bidders.set(id, {
      coins: Math.round((PURSE * (LOTS - this.closed)) / LOTS),
      taste: dealTaste(this.ctx.rng, this.fair, taken),
      won: [],
    });
  }

  private nextLot() {
    this.bids.clear();
    this.sold = null;
    const broke = this.ctx.players().every((id) => !this.bidders.get(id)?.coins);
    if (this.closed >= LOTS || broke) { this.finish(); return; }
    this.at++;
    this.ctx.phase('bid', BID_MS, () => this.hammer());
    this.onPresence();
  }

  private hammer() {
    const coins = (id: string) => this.bidders.get(id)!.coins;
    const ranked = rankBids([...this.bids.values()], coins);
    const [best, second] = ranked;
    const winner = best?.n > 0 ? this.bidders.get(best.id)! : null;
    const tied = !!winner && second?.n === best.n;
    this.sold = {
      winner: winner ? best.id : null,
      price: winner ? best.n : 0,
      bids: ranked.map(({ id, n }) => ({ id, n })),
      tie: !tied ? null : coins(best.id) > coins(second.id) ? 'coins' : 'first',
    };
    if (winner) {
      winner.coins -= best.n;
      winner.won.push({ lot: this.lots[this.at], paid: best.n });
    }
    this.closed++;
    this.ctx.phase('reveal', REVEAL_MS, () => this.nextLot());
  }

  private finish() {
    this.tally = this.ctx.players().map((id) => {
      const b = this.bidders.get(id)!;
      const won = b.won.map(({ lot, paid }) => ({ name: lot.name, worth: worthOf(b.taste, lot.traits), paid }));
      const worth = won.reduce((sum, w) => sum + w.worth, 0);
      return { id, coins: b.coins, worth, total: this.ctx.score(id, worth + b.coins), lots: won };
    }).sort((a, b) => b.total - a.total);
    this.ctx.phase('tally', TALLY_MS, () => this.ctx.end());
  }

  action(id: string, a: any, ms: number): boolean {
    const phase = this.ctx.phaseName();
    if (a?.k === 'ok') {
      if (phase !== 'taste' || this.ready.has(id)) return false;
      this.ready.add(id);
      this.onPresence();
      return true;
    }
    if (a?.k === 'bid') {
      const b = this.bidders.get(id);
      // The lot is named, so a late second tap can never bid on the next one.
      if (phase !== 'bid' || !b || a.lot !== this.at + 1 || this.bids.has(id)) return false;
      if (!Number.isInteger(a.n) || a.n < 0 || a.n > b.coins) return false;
      this.bids.set(id, { id, n: a.n, ms });
      this.onPresence();
      return true;
    }
    return false;
  }

  onPresence() {
    const phase = this.ctx.phaseName();
    const here = this.ctx.players().filter((p) => this.ctx.present(p));
    if (phase === 'taste' && this.ready.size && here.every((p) => this.ready.has(p))) this.ctx.hurry(1000);
    // Nobody waits for someone with no coins.
    if (phase === 'bid' && here.length && here.every((p) => this.bids.has(p) || !this.bidders.get(p)?.coins)) this.ctx.hurry(1000);
  }

  onJoin(id: string) { this.deal(id); }

  onLeave(id: string) {
    this.bidders.delete(id);
    this.bids.delete(id);
    this.ready.delete(id);
    this.onPresence();
  }

  view(id: string | null): BlindBiddersView {
    const phase = this.ctx.phaseName() as BlindBiddersView['phase'];
    const lot = phase === 'taste' || phase === 'tally' ? null : this.lots[this.at];
    const next = lot ? this.lots[this.at + 1] ?? null : null;
    const b = id ? this.bidders.get(id) : undefined;
    return {
      phase,
      n: this.at + 1,
      of: LOTS,
      lot: lot && { name: lot.name, note: lot.note, traits: lot.traits },
      next: next && next.traits,
      coins: Object.fromEntries([...this.bidders].map(([p, x]) => [p, x.coins])),
      done: phase === 'taste' ? [...this.ready] : phase === 'bid' ? [...this.bids.keys()] : [],
      mine: b ? {
        taste: b.taste,
        worth: lot ? worthOf(b.taste, lot.traits) : 0,
        nextWorth: next && worthOf(b.taste, next.traits),
        won: b.won.reduce((sum, w) => sum + worthOf(b.taste, w.lot.traits), 0),
      } : null,
      sold: phase === 'reveal' ? this.sold : null,
      tally: phase === 'tally' ? this.tally : null,
    };
  }
}
