import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kindIds } from '../src/games/night-shift/content.ts';
import { answers, dealRound, distance, FAR, TWISTS } from '../src/games/night-shift/deal.ts';
import { LEVELS, RIGHT, SPEED, type NightShiftView } from '../src/games/night-shift/server.ts';
import { makeRng } from '../src/shared/rng.ts';
import { World } from './sim.ts';

const view = (s: any) => s.view as NightShiftView;
async function withWorld(fn: (w: World) => Promise<void>) {
  const w = await World.open({ seed: 5 });
  try { await fn(w); assert.deepEqual(w.party.room.errors, []); } finally { await w.close(); }
}

test('Night Shift: at least 30 kinds of object', () => assert.ok(kindIds.length >= 30, `${kindIds.length}`));

test('Night Shift rooms: only the stated things change, and the right ones are among six choices', () => {
  const seen = new Set<string>();
  for (let seed = 0; seed < 1500; seed++) for (const { count, changes } of [LEVELS[0], LEVELS[4], LEVELS[7]]) {
    const r = dealRound(makeRng(seed), { count, changes, paint: 0, avoid: [], recent: [] });
    assert.equal(r.changes.length, changes);
    assert.equal(r.before.things.length, count);
    for (const scene of [r.before, r.after]) assert.equal(new Set(scene.things.map((t) => t.slot)).size, scene.things.length, 'two things in one place');
    const key = (t: object) => JSON.stringify(t);
    const right = answers(r.changes);
    for (const k of kindIds) {
      const a = r.before.things.find((t) => t.kind === k), b = r.after.things.find((t) => t.kind === k);
      const changed = (a && key(a)) !== (b && key(b));
      assert.equal(changed, right.includes(k), `${k} in seed ${seed}`);
    }
    for (const c of r.changes) {
      seen.add(c.twist);
      if (c.twist !== 'moved') continue;
      const at = (x: typeof r.before) => x.things.find((t) => t.kind === c.kind)!.slot;
      assert.ok(distance(at(r.before), at(r.after)) >= FAR);
    }
    assert.equal(new Set(r.choices).size, 6);
    assert.ok(right.every((k) => r.choices.includes(k)));
  }
  assert.deepEqual([...seen].sort(), [...TWISTS].sort());
});

test('Night Shift: phones never get the room, and nobody gets the change early', () => withWorld(async (w) => {
  await w.add(8);
  let looked = 0;
  w.check = () => {
    if (w.state.stage !== 'game') return;
    const { phase } = view(w.state);
    for (const s of [w.state, ...w.phones.map((p) => p.state)]) {
      const v = view(s);
      if (s.you) { assert.equal(v.scene, null); assert.equal(v.pair, null); }
      if (phase !== 'find') assert.equal(v.choices, null);
      if (phase !== 'reveal') { looked++; assert.equal(v.reveal, null); assert.equal(v.pair, null); }
    }
  };
  await w.startGame('night-shift');
  await w.finish();
  assert.ok(looked > 100);
}));

test('Night Shift scoring: right beats wrong, fast beats slow, the first tap locks, and latecomers wait', () => withWorld(async (w) => {
  await w.add(3);
  await w.startGame('night-shift');
  await w.runUntil('dark');
  await w.add(1);
  await w.runUntil('find');
  for (const p of w.phones) { p.planned = w.state.phase; p.plan = []; }
  const right = answers((w.party.room as any).game.deal.changes);
  const [fast, slow, wrong, late] = w.phones;
  const bad = view(fast.state).choices!.find((k) => !right.includes(k))!;
  const pick = (kind: string) => ({ k: 'pick', kind, round: view(w.state).round });
  assert.equal(view(late.state).choices, null);
  late.act(pick(right[0]));
  w.clock.advance(1000);
  fast.act(pick(right[0]));
  await w.settle();
  fast.act(pick(bad));
  w.clock.advance(3000);
  wrong.act(pick(bad));
  await w.settle();
  wrong.act(pick(right[0]));
  slow.act(pick(right[0]));
  await w.settle();
  await w.runUntil('reveal');
  assert.ok(fast.me.points > slow.me.points && fast.me.points <= RIGHT + SPEED);
  assert.ok(slow.me.points >= RIGHT);
  assert.equal(wrong.me.points, 0);
  assert.equal(late.me.points, 0);
}));
