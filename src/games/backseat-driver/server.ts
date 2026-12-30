import type { Game, GameContext, GameModule } from '../../server/game.ts';
import { shuffle } from '../../shared/rng.ts';
import { DIRS, H, makeTown, next, PARCELS, W, type Dir, type Town } from './town.ts';

export type Square = 'road' | 'wall' | 'parcel' | 'hole' | 'home';
export interface TownMap { w: number; h: number; squares: Square[]; car: [number, number]; facing: Dir; trail: [number, number][] | null }
export interface Happened { step: number; by: string; d: Dir; what: 'move' | 'bump' | 'parcel' | 'hole' | 'home'; gained: number }
export interface BackseatView {
  phase: 'brief' | 'drive' | 'reveal';
  trip: number;
  trips: number;
  navigator: string;
  /** The navigator's phone is gone, so the TV shows the map. */
  lost: boolean;
  /** Whose trip was put off because they are away. */
  putOff: string | null;
  /** Who can press what, right now. */
  holders: Record<Dir, string[]>;
  mine: Dir[];
  /** Directions I am looking after for someone who dropped. */
  covering: Dir[];
  step: number;
  last: Happened | null;
  got: number;
  parcels: number;
  /** The TV only: the squares around the car. Counted from where the trip began, so they don't show where in town it is. */
  near: null | { car: [number, number]; facing: Dir; squares: { x: number; y: number; t: Square }[] };
  /** The navigator only. The TV gets it while the navigator is lost, and afterwards. */
  map: TownMap | null;
  result: null | { home: boolean; gained: Record<string, number> };
}

const BRIEF_MS = 7_000;
export const TRIP_MS = 40_000;
const REVEAL_MS = 8_000;
const SIGHT = 2;
/** The car is still rolling. This also swallows a finger that bounces. */
export const ROLL_MS = 140;
const PARCEL = 50, HOLE = -20, HOME = 40;

export const backseatDriver: GameModule = {
  id: 'backseat-driver',
  name: 'Backseat Driver',
  tagline: 'One map. One car. Far too many drivers.',
  howTo: [
    'One person has the map. They shout the way.',
    'Everyone else has one direction each. Press it when it’s needed.',
    'Drive onto a parcel for 50. A pothole costs you 20. Get home in time and everyone gets 40.',
  ],
  minutes: 7,
  create: (ctx) => new BackseatDriver(ctx),
};

class BackseatDriver implements Game {
  private queue: string[] = [];
  private driven: string[] = [];
  private missed = new Set<string>();
  private again = false;
  private trip = 0;
  private navigator = '';
  private putOff: string | null = null;
  private town!: Town;
  private car = 0;
  private facing: Dir = 'up';
  private trail: number[] = [];
  private step = 0;
  private last: Happened | null = null;
  private movedAt = -Infinity;
  private got = 0;
  /** Whose direction it is, even while they are away. */
  private owners: Record<Dir, string[]> = { up: [], left: [], right: [], down: [] };
  /** Who looks after a direction while every owner is away. */
  private cover = new Map<Dir, string>();
  /** What the drivers earned while the navigator was there to help. */
  private helped = 0;
  private gained: Record<string, number> = {};
  private home = false;

  constructor(private ctx: GameContext) {}

  start() {
    const players = this.ctx.players();
    this.queue = shuffle(this.ctx.rng, players);
    if (players.length <= 4) this.queue.push(...this.queue);
    this.nextTrip();
  }

  // --- trips ---

  private nextTrip() {
    const { ctx } = this;
    const anyone = ctx.players().some((p) => ctx.connected(p));
    // Someone who is away keeps their place. With every phone gone, carry on until the room pauses.
    const at = anyone ? this.queue.findIndex((p) => ctx.connected(p)) : 0;
    if (at < 0 || !this.queue.length) { ctx.end(); return; }
    this.putOff = at > 0 ? this.queue[0] : null;
    [this.navigator] = this.queue.splice(at, 1);
    this.trip++;
    this.town = makeTown(ctx.rng);
    this.car = this.town.start;
    this.facing = DIRS.find((d) => this.open(next(this.car, d))) ?? 'up';
    this.trail = [this.car];
    this.step = 0;
    this.last = null;
    this.movedAt = -Infinity;
    this.got = 0;
    this.helped = 0;
    this.gained = {};
    this.home = false;
    this.deal();
    ctx.phase('brief', BRIEF_MS, () => this.setOff());
  }

  private setOff() {
    const { ctx, navigator } = this;
    if (!ctx.connected(navigator) && ctx.players().some((p) => ctx.connected(p))) {
      // One more chance later, if they come back.
      if (ctx.players().includes(navigator) && !this.missed.has(navigator)) {
        this.missed.add(navigator);
        this.queue.push(navigator);
      }
      this.trip--;
      this.nextTrip();
      if (this.queue.includes(navigator)) this.putOff ??= navigator;
      return;
    }
    this.driven.push(navigator);
    if (this.driven.filter((p) => p === navigator).length > 1) this.again = true;
    ctx.phase('drive', TRIP_MS, () => this.arrive());
  }

  private arrive() {
    if (this.home) {
      for (const p of this.ctx.players()) {
        if (this.ctx.present(p) && (p === this.navigator || this.drives(p))) this.pay(p, HOME);
      }
    }
    if (this.ctx.players().includes(this.navigator)) this.pay(this.navigator, Math.max(0, Math.round(this.helped / 2)));
    this.ctx.phase('reveal', REVEAL_MS, () => this.nextTrip());
  }

  private pay(id: string, points: number) {
    const change = this.ctx.score(id, points);
    this.gained[id] = (this.gained[id] ?? 0) + change;
    return change;
  }

  private open(at: number | null): at is number { return at !== null && !this.town.walls[at]; }

  // --- who holds what ---

  private drives = (id: string) => DIRS.some((d) => this.owners[d].includes(id));

  private deal() {
    const drivers = shuffle(this.ctx.rng, this.ctx.players().filter((p) => p !== this.navigator && this.ctx.connected(p)));
    const dirs = shuffle(this.ctx.rng, DIRS);
    this.owners = { up: [], left: [], right: [], down: [] };
    if (drivers.length) {
      for (let i = 0; i < Math.max(4, drivers.length); i++) this.owners[dirs[i % 4]].push(drivers[i % drivers.length]);
    }
    this.handOver();
  }

  /** Give someone a direction in the middle of a trip: one of a busy driver's, or a share of the loneliest. */
  private squeezeIn(id: string) {
    if (id === this.navigator || this.drives(id)) return;
    const count = (p: string) => DIRS.filter((d) => this.owners[d].includes(p)).length;
    const d = DIRS.find((x) => !this.owners[x].length)
      ?? DIRS.find((x) => this.owners[x].length === 1 && count(this.owners[x][0]) > 1);
    if (d) this.owners[d] = [id];
    else [...DIRS].sort((a, b) => this.owners[a].length - this.owners[b].length).slice(0, 1).forEach((x) => this.owners[x].push(id));
  }

  private holders(d: Dir): string[] {
    const here = this.owners[d].filter((p) => this.ctx.connected(p));
    const spare = this.cover.get(d);
    return here.length ? here : spare ? [spare] : [];
  }

  /** Every direction needs a finger. Owners get theirs back the moment they return. */
  private handOver() {
    const { ctx } = this;
    const drivers = ctx.players().filter((p) => p !== this.navigator && ctx.connected(p));
    for (const d of DIRS) {
      const spare = this.cover.get(d);
      if (this.owners[d].some((p) => ctx.connected(p)) || !spare || !drivers.includes(spare)) this.cover.delete(d);
    }
    for (const d of DIRS) {
      if (this.holders(d).length || !drivers.length) continue;
      const load = (p: string) => DIRS.filter((x) => this.holders(x).includes(p)).length;
      this.cover.set(d, drivers.reduce((a, b) => (load(b) < load(a) ? b : a)));
    }
  }

  onPresence() {
    const phase = this.ctx.phaseName();
    if (phase !== 'brief' && phase !== 'drive') return;
    // Anyone who was away when the directions were dealt gets one as soon as they are back.
    for (const p of this.ctx.players()) if (this.ctx.connected(p)) this.squeezeIn(p);
    this.handOver();
    if (phase === 'brief' && !this.ctx.present(this.navigator)) this.ctx.hurry(0);
  }

  onJoin(id: string) {
    // Second turns are for small groups. Drop them if nobody has had one yet.
    if (!this.again && this.ctx.players().length > 4) {
      const had = new Set([...this.driven, this.navigator]);
      this.queue = this.queue.filter((p) => !had.has(p) && had.add(p));
    }
    if (!this.queue.includes(id) && !this.driven.includes(id) && this.navigator !== id) this.queue.push(id);
    // onPresence runs next and gives them a direction.
  }

  onLeave(id: string) {
    this.queue = this.queue.filter((p) => p !== id);
    for (const d of DIRS) this.owners[d] = this.owners[d].filter((p) => p !== id);
    if (this.putOff === id) this.putOff = null;
    // A navigator who is removed leaves the map on the TV. onPresence hands on a driver's direction.
  }

  // --- driving ---

  action(id: string, a: any, ms: number): boolean {
    if (this.ctx.phaseName() !== 'drive' || a?.k !== 'go' || !DIRS.includes(a.d)) return false;
    if (this.home || a.step !== this.step || ms - this.movedAt < ROLL_MS) return false;
    const d: Dir = a.d;
    if (!this.holders(d).includes(id)) return false;
    // A bump uses up the step too, so pressing twice bumps once.
    this.step++;
    this.movedAt = ms;
    this.facing = d;
    const to = next(this.car, d);
    const happened: Happened = { step: this.step, by: id, d, what: 'move', gained: 0 };
    this.last = happened;
    if (!this.open(to)) { happened.what = 'bump'; return true; }
    this.car = to;
    this.trail.push(to);
    if (this.town.parcels.delete(to)) {
      this.got++;
      happened.what = 'parcel';
      happened.gained = this.pay(id, PARCEL);
    } else if (this.town.holes.has(to)) {
      happened.what = 'hole';
      happened.gained = this.pay(id, HOLE);
    } else if (to === this.town.home) {
      happened.what = 'home';
      this.home = true;
      // Long enough to see the car roll in.
      this.ctx.hurry(700);
    }
    if (this.ctx.connected(this.navigator)) this.helped += happened.gained;
    return true;
  }

  // --- view ---

  private square(at: number | null): Square {
    // The edge of town looks like any other wall.
    if (!this.open(at)) return 'wall';
    return this.town.parcels.has(at) ? 'parcel' : this.town.holes.has(at) ? 'hole' : at === this.town.home ? 'home' : 'road';
  }

  private near(): NonNullable<BackseatView['near']> {
    const x0 = this.town.start % W, y0 = Math.floor(this.town.start / W);
    const cx = this.car % W, cy = Math.floor(this.car / W);
    const squares = [];
    for (let y = cy - SIGHT; y <= cy + SIGHT; y++) {
      for (let x = cx - SIGHT; x <= cx + SIGHT; x++) {
        const inside = x >= 0 && y >= 0 && x < W && y < H;
        squares.push({ x: x - x0, y: y - y0, t: this.square(inside ? y * W + x : null) });
      }
    }
    return { car: [cx - x0, cy - y0], facing: this.facing, squares };
  }

  view(id: string | null): BackseatView {
    const phase = this.ctx.phaseName() as BackseatView['phase'];
    const over = phase === 'reveal';
    const lost = !over && !this.ctx.connected(this.navigator);
    const xy = (at: number): [number, number] => [at % W, Math.floor(at / W)];
    const seesMap = id === null ? over || (lost && phase === 'drive') : id === this.navigator && !over;
    const holders = Object.fromEntries(DIRS.map((d) => [d, over ? [] : this.holders(d)])) as Record<Dir, string[]>;
    const mine = id ? DIRS.filter((d) => holders[d].includes(id)) : [];
    return {
      phase,
      trip: this.trip,
      trips: this.trip + this.queue.length,
      navigator: this.navigator,
      lost,
      putOff: this.putOff,
      holders,
      mine,
      covering: mine.filter((d) => !this.owners[d].includes(id!)),
      step: this.step,
      last: this.last,
      got: this.got,
      parcels: PARCELS,
      near: id === null && phase === 'drive' ? this.near() : null,
      map: seesMap ? {
        w: W, h: H, squares: this.town.walls.map((_, i) => this.square(i)), car: xy(this.car), facing: this.facing, trail: over ? this.trail.map(xy) : null,
      } : null,
      result: over ? { home: this.home, gained: this.gained } : null,
    };
  }
}
