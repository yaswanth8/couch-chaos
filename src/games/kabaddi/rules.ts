/** Numbers and pure rules, safe to share with every screen. */

export type Breath = 'short' | 'steady' | 'deep';

/** `pace` scales points and chant speed. `limit` is the range the hidden breath is drawn from, in ms. */
export const BREATHS: Record<Breath, { name: string; line: string; pace: number; limit: [number, number] }> = {
  short: { name: 'Short breath', line: 'Points climb fast, but the air goes early.', pace: 1.5, limit: [4500, 8500] },
  steady: { name: 'Steady breath', line: 'An ordinary raid. As if there were such a thing.', pace: 1.1, limit: [6000, 11500] },
  deep: { name: 'Deep breath', line: 'Points climb slowly. Plenty of air, probably.', pace: 0.85, limit: [7500, 14500] },
};

/**
 * The raider crosses the middle line now, and can be tackled from here on. Late enough that turning back
 * just before it beats a defence that always pounces at once.
 */
export const CROSSING = 2600;
/** Letting go sooner than this was a tap, not a raid. */
export const FALSE_START = 500;
/** The longest a raid can be on the clock. The same for every raid, so the deadline gives nothing away. */
export const RAID_MS = 15_500;
/** What a tackle that nobody joins adds to the raider's pot. */
export const SLIP = 10;
/** Paid to each tackler on top of their share. */
export const CATCH = 20;
/** No word from a held button for this long means the phone is gone. */
export const SILENCE = 1500;

/** What the raider would bank after holding for `ms`. Climbs faster the longer they stay. */
export function worth(breath: Breath, ms: number): number {
  const t = Math.max(0, ms) / 1000;
  return Math.round(BREATHS[breath].pace * (5 * t + 2 * t * t));
}

/** How long one "kabaddi" takes. */
export const wordMs = (breath: Breath) => Math.round(680 / BREATHS[breath].pace ** 0.5);

/** More defenders need more hands, closer together. */
export function tackleRule(defenders: number): { need: number; within: number } {
  if (defenders <= 1) return { need: 1, within: 1000 };
  if (defenders <= 4) return { need: 2, within: [1500, 900, 600][defenders - 2] };
  return { need: 3, within: [1200, 1000, 800][defenders - 5] ?? 800 };
}

export interface Grab { id: string; ms: number }
export interface Verdict {
  outcome: 'safe' | 'caught' | 'burst';
  /** When the raid ended. */
  stop: number;
  tacklers: string[];
  /** Tackles that nobody joined. */
  slips: string[];
}

/** The first moment enough tackles were on the raider at once. */
export function catchAt(grabs: Grab[], need: number, within: number): { from: number; at: number } | null {
  const t = grabs.map((g) => g.ms).sort((a, b) => a - b);
  for (let i = 0; i + need <= t.length; i++) {
    if (t[i + need - 1] - t[i] <= within) return { from: t[i], at: t[i + need - 1] };
  }
  return null;
}

/** Decide a raid from tap times alone, in whatever order they arrived. A tie goes to the raider. */
export function judge(o: { grabs: Grab[]; need: number; within: number; released: number; limit: number }): Verdict {
  const end = Math.min(o.released, o.limit);
  const grabs = o.grabs.filter((g) => g.ms < end);
  const hit = catchAt(grabs, o.need, o.within);
  if (hit) {
    const tacklers = grabs.filter((g) => g.ms >= hit.from && g.ms <= hit.from + o.within).map((g) => g.id);
    return { outcome: 'caught', stop: hit.at, tacklers, slips: grabs.filter((g) => g.ms < hit.from).map((g) => g.id) };
  }
  return { outcome: o.released <= o.limit ? 'safe' : 'burst', stop: end, tacklers: [], slips: grabs.map((g) => g.id) };
}
