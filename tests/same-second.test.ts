/** Same Second: content, timing, scoring and secrets. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setups } from '../src/games/same-second/content.ts';
import { closeness, middle, spread } from '../src/games/same-second/rules.ts';
import { makeScene, moment, SONGS } from '../src/games/same-second/scene.ts';
import { ROUNDS, type SameSecondView } from '../src/games/same-second/server.ts';
import { makeRng } from '../src/shared/rng.ts';
import { tenSessions } from './sessions.ts';
import { World } from './sim.ts';

async function withWorld(fn: (w: World) => Promise<void>, seed = 5) {
  const w = await World.open({ seed });
  try { await fn(w); assert.deepEqual(w.party.room.errors, []); } finally { await w.close(); }
}
const view = (w: World) => w.state.view as SameSecondView;
/** Starts a round with every bot silent, then taps for phone i at times[i] ms. */
async function round(w: World, times: (number | null)[]) {
  await w.runUntil('go');
  const start = w.state.deadline! - w.state.duration!;
  const quiet = () => { for (const p of w.phones) { p.planned = w.state.phase; p.plan = []; } };
  quiet();
  for (const [ms, i] of times.map((t, k) => [t, k] as const).filter(([t]) => t !== null).sort((a, b) => a[0]! - b[0]!)) {
    const wait = start + ms! - w.clock.now();
    if (wait > 0) await w.run(wait);
    w.phones[i].act({ k: 'tap' });
    await w.settle();
  }
}

test('Content: 80 or more setups of 10 or more kinds, short enough to read aloud', () => {
  assert.ok(setups.length >= 80, `${setups.length} setups`);
  assert.equal(new Set(setups.map((s) => s.id)).size, setups.length);
  assert.equal(new Set(setups.map((s) => s.line)).size, setups.length);
  assert.ok(new Set(setups.map((s) => s.kind)).size >= 10);
  for (const s of setups) {
    assert.ok(s.tap && s.line.length <= 100, s.line);
    if (s.kind === 'song') assert.ok(SONGS[s.id.replace('song-', '')], s.id);
  }
});

test('Every scene hides at least 2 seconds before its moment and leaves time to tap', () => {
  const rng = makeRng(9);
  for (const s of setups) for (let i = 0; i < 40; i++) {
    const scene = makeScene(s.kind, s.id, rng), m = moment(scene);
    if (m === null) continue;
    assert.ok(m - scene.hide >= 2000, `${s.id} hides at ${scene.hide}, moment ${m}`);
    assert.ok(m <= 14_000, `${s.id} takes ${m}`);
  }
});

test('Middle, closeness and spread', () => {
  assert.equal(middle([]), null);
  assert.equal(middle([4000]), null);
  assert.equal(middle([9000, 1000, 5000]), 5000);
  assert.equal(middle([1000, 4000, 5000, 20000]), 4500);
  assert.equal(closeness(-20), 100);
  assert.equal(closeness(3000), 0);
  assert.ok(closeness(200) > closeness(-400));
  const out = spread([1, 1, 1, 50, 89, 90], 10, 5, 85);
  out.forEach((x, i) => { assert.ok(x >= 4.99 && x <= 85.01); if (i) assert.ok(x - out[i - 1] >= 9.99); });
});

test('The middle tap is the target, not the scene', () => withWorld(async (w) => {
  await w.add(5);
  await w.startGame('same-second');
  await round(w, [2000, 3000, 3100, 5000, 7000]);
  await w.runUntil('reveal');
  const r = view(w).reveal!;
  assert.ok(Math.abs(r.middle! - 3100) <= 20, String(r.middle));
  assert.equal(w.phones[2].me.points, 100);
  assert.equal(w.phones[4].me.points, 0);
  assert.equal(r.together, false);
}));

test('Everyone within half a second earns 50 extra, and a miss by someone present stops it', () => withWorld(async (w) => {
  await w.add(3);
  await w.startGame('same-second');
  await round(w, [4000, 4200, 4400]);
  await w.runUntil('reveal');
  assert.equal(view(w).reveal!.together, true);
  assert.equal(w.phones[1].me.points, 150);
  await round(w, [4000, 4200, null]);
  await w.runUntil('reveal');
  assert.equal(view(w).reveal!.together, false);
  assert.deepEqual(view(w).reveal!.missed, [w.phones[2].state.you]);
}));

test('The first tap locks, and a tap meant for the last screen does not count', () => withWorld(async (w) => {
  await w.add(3);
  await w.startGame('same-second');
  await round(w, [200, 3000, 3000]);
  assert.equal((w.phones[0].state.view as SameSecondView).locked, false);
  w.phones[1].act({ k: 'tap' });
  w.phones[0].act({ k: 'nonsense' });
  w.phones[0].act(null);
  await w.run(1000);
  w.phones[0].act({ k: 'tap' });
  w.phones[1].act({ k: 'tap' });
  await w.runUntil('reveal');
  const taps = view(w).reveal!.taps;
  assert.equal(taps.length, 3);
  assert.ok(Math.abs(taps.find((t) => t.id === w.phones[1].state.you)!.ms - 3000) <= 20);
}));

test('One tap or none scores nothing', () => withWorld(async (w) => {
  await w.add(3);
  await w.startGame('same-second');
  await round(w, [3000, null, null]);
  await w.runUntil('reveal');
  assert.equal(view(w).reveal!.middle, null);
  await round(w, [null, null, null]);
  await w.runUntil('reveal');
  assert.equal(view(w).reveal!.taps.length, 0);
  assert.deepEqual(w.phones.map((p) => p.me.points), [0, 0, 0]);
}));

test('Nobody learns who has tapped, and phones never get the scene', () => withWorld(async (w) => {
  await w.add(8);
  let looked = 0;
  const kinds = new Set<string>();
  w.check = () => {
    if (w.state.stage !== 'game') return;
    const tv = view(w);
    kinds.add(tv.scene!.kind);
    for (const p of w.phones) assert.equal((p.state.view as SameSecondView).scene, null);
    if (tv.phase === 'reveal') return;
    looked++;
    assert.equal(tv.locked, false);
    for (const s of [w.state, ...w.phones.map((p) => p.state)]) {
      const v = s.view as SameSecondView;
      assert.equal(v.reveal, null);
      assert.deepEqual(Object.keys(v).sort(), ['line', 'locked', 'phase', 'playing', 'reveal', 'round', 'rounds', 'scene', 'tap']);
    }
  };
  await w.startGame('same-second');
  await w.finish();
  assert.ok(looked > 50);
  assert.equal(kinds.size, ROUNDS, 'eight different kinds');
}));

tenSessions('same-second', 'same-second', ROUNDS);
