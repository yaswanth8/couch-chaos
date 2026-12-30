import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BackseatView } from '../src/games/backseat-driver/server.ts';
import { clean, DIRS, distances, FAR_ENOUGH, H, makeTown, next, PARCELS, route, W, type Dir } from '../src/games/backseat-driver/town.ts';
import { makeRng } from '../src/shared/rng.ts';
import { World, type SimPhone } from './sim.ts';

const ID = 'backseat-driver';
async function withWorld(n: number, fn: (w: World) => Promise<void>, seed = 5) {
  const w = await World.open({ seed });
  try {
    await w.add(n);
    await w.startGame(ID);
    await fn(w);
    assert.deepEqual(w.party.room.errors, []);
  } finally { await w.close(); }
}
const view = (p: SimPhone) => p.state.view as BackseatView;
const tv = (w: World) => w.state.view as BackseatView;
/** Stop the simulated players, so the test does the driving. */
const quiet = (w: World) => { for (const p of w.phones) { p.planned = w.state.phase; p.plan = []; } };
const toDrive = async (w: World) => { await w.runUntil('brief'); w.check = () => quiet(w); await w.runUntil('drive'); quiet(w); await w.run(200); };
const nav = (w: World) => w.phones.find((p) => p.state.you === tv(w).navigator)!;
const holder = (w: World, d: Dir) => w.phones.find((p) => p.live && view(p).mine.includes(d))!;
const press = async (w: World, p: SimPhone, d: Dir, step = tv(w).step) => {
  const before = p.accepted;
  p.act({ k: 'go', d, step });
  await w.settle();
  return p.accepted > before;
};
const drive = async (w: World, d: Dir) => { assert.ok(await press(w, holder(w, d), d)); await w.run(200); };
const wayTo = (w: World, want: 'parcel' | 'home' | 'hole'): Dir[] => {
  const m = view(nav(w)).map!;
  const walls = m.squares.map((t) => t === 'wall');
  return m.squares.flatMap((t, i) => (t === want ? [route(walls, m.car[1] * W + m.car[0], i, (x) => m.squares[x] !== 'road')] : []))
    .filter((r): r is Dir[] => !!r).sort((a, b) => a.length - b.length)[0];
};

test('every town can be solved, over 5000 seeds', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 5000; seed++) {
    const t = makeTown(makeRng(seed));
    assert.ok(!t.walls[t.start] && !t.walls[t.home] && t.start !== t.home);
    assert.equal(t.parcels.size, PARCELS, `seed ${seed}`);
    assert.ok(t.holes.size >= 4, `seed ${seed} has ${t.holes.size} potholes`);
    for (const p of [...t.parcels, ...t.holes]) assert.ok(!t.walls[p] && p !== t.home && p !== t.start);
    assert.ok([...t.parcels].every((p) => !t.holes.has(p)));
    const far = distances(t.walls, t.start);
    assert.ok(t.walls.every((wall, i) => wall || far[i] >= 0), 'all the streets connect');
    // Drive it: home with no pothole, in a number of moves people can shout in 40 seconds.
    const way = route(t.walls, t.start, t.home, (at) => t.holes.has(at))!;
    let at = t.start;
    for (const d of way) { at = next(at, d)!; assert.ok(!t.walls[at] && !t.holes.has(at)); }
    assert.equal(at, t.home);
    assert.ok(way.length >= 10 && way.length <= FAR_ENOUGH, `seed ${seed} takes ${way.length} moves`);
    assert.ok(clean(t));
    seen.add(JSON.stringify([t.walls, t.start, t.home]));
  }
  assert.ok(seen.size > 4990, 'towns do not repeat');
});

test('only the navigator gets the map, and the TV gets the squares near the car', () => withWorld(8, async (w) => {
  let looked = 0;
  w.check = () => {
    if (w.state.stage !== 'game' || tv(w).phase === 'reveal') return;
    looked++;
    const t = tv(w);
    assert.equal(t.map, null);
    if (t.near) {
      assert.equal(t.near.squares.length, 25);
      for (const q of t.near.squares) assert.ok(Math.abs(q.x - t.near.car[0]) <= 2 && Math.abs(q.y - t.near.car[1]) <= 2);
    } else assert.equal(t.phase, 'brief');
    for (const p of w.phones) {
      const v = view(p);
      assert.equal(!!v.map, p.state.you === v.navigator);
      assert.equal(v.near, null);
      if (v.map) { assert.equal(v.map.squares.length, W * H); assert.deepEqual(v.mine, []); } else assert.ok(!JSON.stringify(v).includes('wall'));
    }
  };
  await w.finish();
  assert.ok(looked > 100);
}));

for (const n of [3, 4, 5, 8]) {
  test(`${n} players: every direction has a driver, everyone drives, everyone navigates, under 10 minutes`, async () => {
    await withWorld(n, async (w) => {
      const from = w.clock.now();
      const trips = new Map<number, string>();
      w.check = () => {
        if (w.state.stage !== 'game') return;
        const v = tv(w);
        if (v.phase === 'reveal') return;
        trips.set(v.trip, v.navigator);
        for (const d of DIRS) assert.ok(v.holders[d].length >= 1);
        for (const p of w.phones) {
          const { mine } = view(p);
          if (p.state.you === v.navigator) continue;
          if (n === 3) assert.equal(mine.length, 2); else assert.ok(mine.length >= 1 && mine.length <= 2);
        }
      };
      await w.finish();
      const turns = [...trips.values()];
      for (const p of w.phones) assert.equal(turns.filter((x) => x === p.state.you).length, n <= 4 ? 2 : 1);
      assert.ok(w.clock.now() - from < 10 * 60_000);
    });
  });
}

test('stale, repeated, wrong and rubbish presses do nothing', () => withWorld(8, async (w) => {
  await toDrive(w);
  const d = wayTo(w, 'parcel')[0];
  const p = holder(w, d);
  assert.ok(await press(w, p, d, 0));
  assert.equal(tv(w).step, 1);
  await w.run(300);
  assert.equal(await press(w, p, d, 0), false, 'the same step again');
  assert.equal(await press(w, p, d, 2), false, 'a step that has not come yet');
  assert.equal(await press(w, nav(w), d), false, 'the navigator can’t drive');
  const other = w.phones.find((x) => x !== nav(w) && !view(x).mine.includes(d))!;
  assert.equal(await press(w, other, d), false, 'not their direction');
  for (const a of [null, 7, {}, { k: 'go' }, { k: 'go', d: 'constructor', step: 1 }, { k: 'go', d, step: '1' }]) p.act(a);
  await w.settle();
  assert.equal(tv(w).step, 1);
  assert.ok(await press(w, p, d));
  assert.equal(await press(w, p, d), false, 'the car is still rolling');
  assert.equal(tv(w).step, 2);
}));

test('scoring: parcel 50, half for the navigator, 40 each for home, potholes cost 20', () => withWorld(5, async (w) => {
  await toDrive(w);
  const expected: Record<string, number> = Object.fromEntries(w.phones.map((p) => [p.state.you!, 0]));
  let made = 0;
  const go = async (way: Dir[]) => {
    for (const d of way) {
      const by = holder(w, d).state.you!;
      await drive(w, d);
      if (w.state.phaseName !== 'drive') return;
      expected[by] += tv(w).last!.gained;
      made += tv(w).last!.gained;
    }
  };
  await go(wayTo(w, 'parcel'));
  assert.equal(tv(w).last!.what, 'parcel');
  assert.equal(tv(w).last!.gained, 50);
  const boss = tv(w).navigator;
  await go(wayTo(w, 'home'));
  await w.runUntil('reveal');
  assert.equal(tv(w).result!.home, true);
  for (const id of Object.keys(expected)) expected[id] += 40;
  expected[boss] += Math.max(0, Math.round(made / 2));
  for (const p of w.state.players) assert.equal(p.points, expected[p.id], p.name);
}));

test('a dropped driver’s direction moves at once, and comes back with them', () => withWorld(5, async (w) => {
  await toDrive(w);
  const d = view(w.phones.find((p) => view(p).mine.length)!).mine[0];
  const owner = holder(w, d);
  const all = view(owner).mine;
  owner.dropNetwork();
  await w.run(100);
  for (const x of all) {
    const spare = holder(w, x);
    assert.ok(spare && spare !== owner, 'someone else has it');
    assert.ok(view(spare).covering.includes(x));
    assert.ok(await press(w, spare, x));
    await w.run(200);
  }
  await owner.restoreNetwork();
  await w.run(100);
  assert.deepEqual(view(owner).mine, all);
  assert.ok(w.phones.every((p) => !view(p).covering.length));
}));

test('a navigator who drops mid-trip leaves the map on the TV until they return', () => withWorld(3, async (w) => {
  await toDrive(w);
  const p = nav(w);
  p.dropNetwork();
  await w.run(100);
  assert.ok(tv(w).lost && tv(w).map);
  for (const x of w.phones) if (x !== p) assert.equal(view(x).map, null);
  await drive(w, tv(w).holders.up.length ? 'up' : 'down');
  await p.restoreNetwork();
  await w.run(100);
  assert.equal(tv(w).map, null);
  assert.ok(view(p).map);
}));

test('a navigator who is gone is skipped, and gets their turn when they return', () => withWorld(5, async (w) => {
  await w.runUntil('brief');
  const p = nav(w), id = p.state.you!;
  p.dropNetwork();
  await w.runUntil('drive');
  assert.notEqual(tv(w).navigator, id);
  assert.equal(tv(w).trip, 1);
  await p.restoreNetwork();
  let turn = false;
  w.check = () => { if (w.state.stage === 'game' && w.state.phaseName === 'drive' && tv(w).navigator === id) turn = true; };
  await w.finish();
  assert.ok(turn);
}));
