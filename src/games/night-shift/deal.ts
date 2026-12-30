import { pickOne, shuffle, type Rng } from '../../shared/rng.ts';
import { COLOURS, DARK, LIGHT, kind, kindIds, SLOTS, type Colour, type KindId, type Place } from './content.ts';

export interface Thing { kind: KindId; slot: number; colour: Colour; turned: boolean }
export interface Scene { flip: boolean; paint: number; things: Thing[] }
export type Twist = 'moved' | 'swapped' | 'colour' | 'turned' | 'vanished' | 'appeared';
export interface Change { twist: Twist; kind: KindId; other?: KindId; from?: Colour; to?: Colour }
export interface Round { before: Scene; after: Scene; changes: Change[]; choices: KindId[] }

export const PAINTS = 4;
export const TWISTS: Twist[] = ['moved', 'swapped', 'colour', 'turned', 'vanished', 'appeared'];
/** A move must cross at least this much of a room 1600 wide. */
export const FAR = 380;

export const distance = (a: number, b: number) => Math.hypot(SLOTS[a].x - SLOTS[b].x, SLOTS[a].y - SLOTS[b].y);
/** Every object that counts as a right answer. */
export const answers = (changes: Change[]): KindId[] => changes.flatMap((c) => (c.other ? [c.kind, c.other] : [c.kind]));

const slotsFor = (place: Place) => SLOTS.flatMap((s, i) => (s.place === place ? [i] : []));

function furnish(rng: Rng, count: number, paint: number): Scene {
  const wall = Math.round(count * 0.2), floor = Math.round(count * 0.25);
  const want = { wall, floor, top: count - wall - floor };
  const colours = [1, 2, 3].flatMap(() => shuffle(rng, COLOURS));
  const things = (['wall', 'top', 'floor'] as const).flatMap((place) => {
    const slots = shuffle(rng, slotsFor(place));
    return shuffle(rng, kindIds.filter((k) => kind(k).place === place)).slice(0, want[place])
      .map((k, i): Thing => ({ kind: k, slot: slots[i], colour: colours.pop()!, turned: false }));
  });
  return { flip: rng() < 0.5, paint, things };
}

/** Make one change to `things`, or return null when this room has no good place for it. */
function change(rng: Rng, things: Thing[], twist: Twist, avoid: KindId[]): Change | null {
  const ok = shuffle(rng, things.filter((t) => !avoid.includes(t.kind)));
  const empty = (place: Place) => shuffle(rng, slotsFor(place)).filter((s) => !things.some((t) => t.slot === s));
  switch (twist) {
    case 'colour': {
      const t = ok.find((x) => kind(x.kind).paint !== false);
      if (!t) return null;
      const from = t.colour;
      t.colour = pickOne<Colour>(rng, (DARK as readonly Colour[]).includes(from) ? LIGHT : DARK);
      return { twist, kind: t.kind, from, to: t.colour };
    }
    case 'turned': {
      const t = ok.find((x) => kind(x.kind).turn !== false);
      if (!t) return null;
      t.turned = true;
      return { twist, kind: t.kind };
    }
    case 'moved':
      for (const t of ok) {
        const to = empty(kind(t.kind).place).find((s) => distance(s, t.slot) >= FAR);
        if (to === undefined) continue;
        t.slot = to;
        return { twist, kind: t.kind };
      }
      return null;
    case 'swapped':
      for (const t of ok) {
        const u = ok.find((x) => kind(x.kind).place === kind(t.kind).place && distance(x.slot, t.slot) >= FAR);
        if (!u) continue;
        [t.slot, u.slot] = [u.slot, t.slot];
        return { twist, kind: t.kind, other: u.kind };
      }
      return null;
    case 'vanished': {
      if (!ok.length) return null;
      things.splice(things.indexOf(ok[0]), 1);
      return { twist, kind: ok[0].kind };
    }
    case 'appeared': {
      const k = shuffle(rng, kindIds).find((x) => !avoid.includes(x) && !things.some((t) => t.kind === x) && empty(kind(x).place).length);
      if (!k) return null;
      things.push({ kind: k, slot: empty(kind(k).place)[0], colour: pickOne(rng, COLOURS), turned: false });
      return { twist, kind: k };
    }
  }
}

/**
 * A room, the same room after the lights come back, and six things to choose from.
 * `avoid` lists objects that were already an answer tonight. `recent` lists kinds of change to leave out.
 */
export function dealRound(rng: Rng, o: { count: number; changes: number; paint: number; avoid: KindId[]; recent: Twist[] }): Round {
  for (;;) {
    const before = furnish(rng, o.count, o.paint);
    const things = before.things.map((t) => ({ ...t }));
    // Trading places has two right answers already.
    const twists = shuffle(rng, TWISTS.filter((t) => !o.recent.includes(t) && (o.changes === 1 || t !== 'swapped')));
    const changes: Change[] = [];
    for (const t of twists) {
      if (changes.length === o.changes) break;
      const c = change(rng, things, t, [...o.avoid, ...answers(changes)]);
      if (c) changes.push(c);
    }
    if (changes.length < o.changes) continue;
    const after = { ...before, things: shuffle(rng, things) };
    const right = answers(changes);
    const inRoom = (k: KindId) => things.some((t) => t.kind === k);
    // Exactly one choice is never in the lit room, whatever happened. Otherwise a vanished object would stand out.
    const gone = changes.some((c) => c.twist === 'vanished') ? []
      : shuffle(rng, kindIds).filter((k) => !inRoom(k) && !right.includes(k)).slice(0, 1);
    const rest = shuffle(rng, things.map((t) => t.kind).filter((k) => !right.includes(k)));
    const choices = shuffle(rng, [...right, ...gone, ...rest].slice(0, 6));
    return { before, after, changes, choices };
  }
}
