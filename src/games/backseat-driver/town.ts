import { shuffle, type Rng } from '../../shared/rng.ts';

export type Dir = 'up' | 'left' | 'right' | 'down';
export const DIRS: Dir[] = ['up', 'left', 'right', 'down'];
export const MOVE: Record<Dir, [number, number]> = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };

/** Tall, so it fills a phone held upright. */
export const W = 9;
export const H = 11;
export const PARCELS = 6;
export const HOLES = 7;
const SIZE = W * H;

/** Squares are numbered row by row. */
export interface Town { walls: boolean[]; start: number; home: number; parcels: Set<number>; holes: Set<number> }

/** The square next door, or null off the edge of town. */
export function next(at: number, d: Dir): number | null {
  const x = (at % W) + MOVE[d][0], y = Math.floor(at / W) + MOVE[d][1];
  return x < 0 || y < 0 || x >= W || y >= H ? null : y * W + x;
}
const neighbours = (at: number) => DIRS.map((d) => next(at, d)).filter((n): n is number => n !== null);
const apart = (a: number, b: number) => Math.abs((a % W) - (b % W)) + Math.abs(Math.floor(a / W) - Math.floor(b / W));

/** Moves needed to reach every square, or -1. A blocked square can be reached but not driven through. */
export function distances(walls: boolean[], from: number, blocked: (at: number) => boolean = () => false): number[] {
  const far = new Array<number>(SIZE).fill(-1);
  far[from] = 0;
  const queue = [from];
  for (const at of queue) {
    if (at !== from && blocked(at)) continue;
    for (const n of neighbours(at)) if (!walls[n] && far[n] < 0) { far[n] = far[at] + 1; queue.push(n); }
  }
  return far;
}

/** The shortest drive, or null. */
export function route(walls: boolean[], from: number, to: number, blocked?: (at: number) => boolean): Dir[] | null {
  const far = distances(walls, from, blocked);
  if (far[to] < 0) return null;
  const out: Dir[] = [];
  for (let at = to; at !== from;) {
    // Walk back downhill, never through a blocked square.
    const d = DIRS.find((x) => { const p = back(at, x); return p !== null && far[p] === far[at] - 1 && (p === from || !blocked?.(p)); })!;
    out.unshift(d);
    at = back(at, d)!;
  }
  return out;
}
const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const back = (at: number, d: Dir) => next(at, OPPOSITE[d]);

/** Streets between every other square: a maze, so all of it connects, with extra gaps so there is more than one way. */
function streets(rng: Rng): { walls: boolean[]; corners: number[] } {
  const walls = new Array<boolean>(SIZE).fill(true);
  const corners: number[] = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) corners.push(y * W + x);
  const seen = new Set([corners[Math.floor(rng() * corners.length)]]);
  const stack = [...seen];
  walls[stack[0]] = false;
  while (stack.length) {
    const at = stack.at(-1)!;
    const step = shuffle(rng, DIRS).map((d) => {
      const gap = next(at, d);
      return { gap, to: gap === null ? null : next(gap, d) };
    }).find((s) => s.to !== null && !seen.has(s.to));
    if (!step) { stack.pop(); continue; }
    walls[step.gap!] = walls[step.to!] = false;
    seen.add(step.to!);
    stack.push(step.to!);
  }
  const gaps = walls.map((w, i) => i).filter((i) => walls[i] && ((i % W) % 2 === 0) !== (Math.floor(i / W) % 2 === 0));
  for (const i of shuffle(rng, gaps).slice(0, 9)) walls[i] = false;
  return { walls, corners };
}

export function makeTown(rng: Rng): Town {
  for (let attempt = 0; ; attempt++) {
    const { walls, corners } = streets(rng);
    const roads = walls.filter((w) => !w).length;
    const start = corners[Math.floor(rng() * corners.length)];
    const far = distances(walls, start);
    // Arriving ends the trip, so home must not stand in the way of much.
    const home = shuffle(rng, corners).find((c) => far[c] >= 10 && far[c] <= 16
      && distances(walls, start, (at) => at === c).filter((d) => d >= 0).length >= roads * 0.85);
    // Nearly every town has a good home. The limit only stops a broken rng from looping for ever.
    if (home === undefined && attempt < 200) continue;
    const town: Town = { walls, start, home: home ?? far.indexOf(Math.max(...far)), parcels: new Set(), holes: new Set() };
    const open = distances(walls, start, (at) => at === town.home);
    const free = shuffle(rng, open.map((_, i) => i).filter((i) => open[i] >= 1 && i !== town.home));
    for (const gap of [4, 3, 2, 1]) {
      for (const i of free) {
        if (town.parcels.size < PARCELS && open[i] >= 3 && !town.parcels.has(i) && [...town.parcels].every((p) => apart(p, i) >= gap)) town.parcels.add(i);
      }
    }
    for (const i of free) {
      if (town.holes.size >= HOLES) break;
      if (open[i] < 2 || town.parcels.has(i)) continue;
      town.holes.add(i);
      // There is always a clean way home, and to most of the parcels.
      if (!clean(town)) town.holes.delete(i);
    }
    return town;
  }
}

/** The longest clean drive home. More than this can't be shouted in one trip with time left for parcels. */
export const FAR_ENOUGH = 20;

/** Home is a fair drive away, and all but one parcel can be reached, without a pothole and without passing home first. */
export function clean(t: Town): boolean {
  const far = distances(t.walls, t.start, (at) => at === t.home || t.holes.has(at));
  return far[t.home] >= 0 && far[t.home] <= FAR_ENOUGH && [...t.parcels].filter((p) => far[p] >= 0).length >= t.parcels.size - 1;
}
