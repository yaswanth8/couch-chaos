import type { Rng } from '../../shared/rng.ts';
import { shuffle } from '../../shared/rng.ts';
import { ROLES, type RoleId } from './roles.ts';

/** What a suspect's phone did, in ms since the chits were dealt. */
export interface Deed { opened: number | null; claimedAt: number | null; claim: RoleId | null; switches: number }
export interface Scene {
  /** Everyone in the round, left to right as the TV shows them. */
  row: string[];
  suspects: string[];
  donga: string;
  police: string;
  /** Only when everyone can see who it is. */
  raju: string | null;
  /** Whoever really holds Rani, if a suspect does. */
  rani: string | null;
  deeds: Map<string, Deed>;
}
export interface Tell {
  kind: string;
  text: string;
  /** Suspects it could be about. The Donga is always one of them. */
  fits: string[];
}

const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six'];

/** Every true thing that could be said, that points at someone but never at only one person. */
export function allTells(s: Scene): Tell[] {
  const n = s.suspects.length;
  const deed = (id: string) => s.deeds.get(id)!;
  const out: Tell[] = [];
  const add = (kind: string, text: string, is: (id: string) => boolean) => {
    const fits = s.suspects.filter(is);
    if (fits.includes(s.donga) && fits.length >= 2 && fits.length < n) out.push({ kind, text, fits });
  };

  const time: [kind: string, at: (id: string) => number | null, first: string, last: string, pairFirst: string, pairLast: string][] = [
    ['open', (id) => deed(id).opened,
      'was one of the first # suspects to unfold their chit', 'was one of the last # suspects to unfold their chit',
      'unfolded their chit first', 'unfolded their chit second'],
    ['claim', (id) => deed(id).claimedAt,
      'was one of the first # suspects to claim a chit', 'was one of the last # suspects to claim a chit',
      'claimed a chit first', 'claimed a chit second'],
    ['think', (id) => { const d = deed(id); return d.claimedAt === null || d.opened === null ? null : d.claimedAt - d.opened; },
      'is one of the # suspects who picked a story quickest after unfolding', 'is one of the # suspects who thought longest after unfolding',
      'picked a story quicker after unfolding', 'thought longer after unfolding'],
  ];
  for (const [kind, at, first, last, pairFirst, pairLast] of time) {
    // Someone who did nothing makes "first" and "last" doubtful, so say nothing then.
    const times = s.suspects.map((id) => ({ id, t: at(id) }));
    if (times.some((x) => x.t === null)) continue;
    times.sort((a, b) => a.t! - b.t!);
    if (n === 2) {
      // Any order points at one of two people, so no screen ever shows who was first.
      // Only the two suspects know, and they will both say it was the other.
      if (times[0].t === times[1].t) continue;
      out.push({ kind, text: `Of the two suspects, the Donga ${times[0].id === s.donga ? pairFirst : pairLast}.`, fits: [...s.suspects] });
      continue;
    }
    const k = Math.max(2, Math.ceil(n / 2));
    if (times[k - 1].t! < times[k].t!) {
      const set = new Set(times.slice(0, k).map((x) => x.id));
      add(kind, `The Donga ${first.replace('#', COUNT[k])}.`, (id) => set.has(id));
    }
    if (times[n - k - 1].t! < times[n - k].t!) {
      const set = new Set(times.slice(n - k).map((x) => x.id));
      add(kind, `The Donga ${last.replace('#', COUNT[k])}.`, (id) => set.has(id));
    }
  }

  add('switch', 'The Donga changed their story before claims closed.', (id) => deed(id).switches > 0);
  add('switch', 'The Donga picked one story and stuck to it.', (id) => deed(id).claim !== null && deed(id).switches === 0);
  add('worth', 'The Donga claimed a grand chit, worth 40 or more.', (id) => deed(id).claim !== null && ROLES[deed(id).claim!].points >= 40);
  add('worth', 'The Donga claimed a humble chit, worth only 30.', (id) => deed(id).claim !== null && ROLES[deed(id).claim!].points < 40);

  const seat = (id: string) => s.row.indexOf(id);
  const beside = (a: string, b: string) => Math.abs(seat(a) - seat(b)) === 1;
  add('police', 'On the TV, the Donga is right next to the Police.', (id) => beside(id, s.police));
  add('police', 'On the TV, the Donga is not next to the Police.', (id) => !beside(id, s.police));
  if (s.raju) {
    add('raju', 'On the TV, the Donga is right next to Raju.', (id) => beside(id, s.raju!));
    add('raju', 'On the TV, the Donga is not next to Raju.', (id) => !beside(id, s.raju!));
  }
  const half = Math.ceil(s.row.length / 2);
  add('side', `On the TV, the Donga is one of the first ${COUNT[half]} from the left.`, (id) => seat(id) < half);
  add('side', `On the TV, the Donga is one of the first ${COUNT[half]} from the right.`, (id) => seat(id) >= s.row.length - half);
  if (s.rani && s.rani !== s.donga && beside(s.rani, s.donga)) {
    // Nobody knows who Rani is, so it could be anyone with a suspect beside them. Rani herself must be left with two.
    const near = s.suspects.filter((id) => beside(id, s.rani!));
    if (near.length >= 2) add('rani', 'On the TV, the Donga is right next to the real Rani.', (id) => s.suspects.some((o) => o !== id && beside(o, id)));
  }
  return out;
}

/** Two or three tells where possible. Even taken together they leave at least two suspects. */
export function chooseTells(s: Scene, rng: Rng): Tell[] {
  const all = allTells(s);
  let best: Tell[] = [];
  // A very narrow first tell can leave no room for a second, so try a few orders.
  for (let i = 0; i < 8 && best.length < 2; i++) {
    const got = pickFrom(s, shuffle(rng, all));
    if (got.length > best.length) best = got;
  }
  return best;
}

function pickFrom(s: Scene, pool: Tell[]): Tell[] {
  const picked: Tell[] = [];
  let left = s.suspects;
  if (s.suspects.length === 2) return pool.slice(0, 1);
  // Phones first: how someone behaved is more fun to argue about than where they sit.
  const phones = ['open', 'claim', 'think', 'switch', 'worth'];
  const first = pool.find((t) => phones.includes(t.kind));
  for (const t of first ? [first, ...pool] : pool) {
    if (picked.length === 3 || (picked.length === 2 && left.length <= 3)) break;
    if (picked.some((p) => p.kind === t.kind)) continue;
    const both = left.filter((id) => t.fits.includes(id));
    // The Rani tell says something new even when it removes nobody.
    if (both.length < 2 || (both.length === left.length && t.kind !== 'rani')) continue;
    picked.push(t);
    left = both;
  }
  return picked;
}
