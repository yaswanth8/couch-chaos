import assert from 'node:assert/strict';
import { test } from 'node:test';
import { questions } from '../src/games/fence-sitters/content.ts';
import { ROUNDS, type FenceSittersView, type Side } from '../src/games/fence-sitters/server.ts';
import { tenSessions } from './sessions.ts';
import { World, type SimPhone } from './sim.ts';

const ID = 'fence-sitters';
const L = { k: 'side', v: 'left' }, R = { k: 'side', v: 'right' };
const viewOf = (p: SimPhone) => p.state.view as FenceSittersView;

/** A game where phones do only what the test tells them. */
async function manual(n: number, fn: (w: World) => Promise<void>) {
  const w = await World.open({ seed: 5 });
  try {
    await w.add(n);
    w.check = () => { for (const p of w.phones) { p.planned = w.state.phase; p.plan = []; } };
    await w.startGame(ID);
    for (const p of w.phones) { p.planned = Infinity; void p.conn.cmd({ c: 'ready' }); }
    await w.settle();
    await w.runUntil('side');
    await fn(w);
    assert.deepEqual(w.party.room.errors, []);
  } finally { await w.close(); }
}
const sides = async (w: World, list: (Side | null)[]) => {
  list.forEach((v, i) => { if (v) w.phones[i].act({ k: 'side', v }); });
  await w.settle();
};
const guesses = async (w: World, list: (number | null)[]) => {
  list.forEach((n, i) => { if (n !== null) w.phones[i].act({ k: 'guess', n }); });
  await w.settle();
};
const points = (w: World) => w.phones.map((p) => p.me.points);

test('Fence Sitters content: enough questions, short enough, all different', () => {
  assert.ok(questions.length >= 104, `${questions.length} questions`);
  assert.equal(new Set(questions.map((q) => q.id)).size, questions.length);
  assert.equal(new Set(questions.map((q) => q.text)).size, questions.length);
  assert.equal(new Set(questions.map((q) => [q.a, q.b].sort().join())).size, questions.length);
  for (const q of questions) {
    assert.ok(q.text.length <= 70, `${q.id}: ${q.text.length}`);
    assert.notEqual(q.a, q.b);
    for (const side of [q.a, q.b]) {
      assert.ok(side.length <= 27, `${q.id}: "${side}" is too long for a phone`);
      assert.ok(side.split(/\s/).every((word) => word.length <= 11), `${q.id}: "${side}" has a word too long for a phone`);
    }
    assert.ok(!/['"]/.test(q.text + q.a + q.b), `${q.id} has a straight quote`);
  }
});

test('Fence Sitters keeps sides and guesses secret until the cushions jump', async () => {
  const w = await World.open({ seed: 5 });
  try {
    await w.add(8);
    let looked = 0;
    w.check = () => {
      if (w.state.stage !== 'game') return;
      for (const s of [w.state, ...w.phones.map((p) => p.state)]) {
        const v = s.view as FenceSittersView;
        if (!s.you) { assert.equal(v.mine, null); assert.equal(v.guess, null); assert.deepEqual(v.options, []); }
        if (v.phase !== 'side' && v.phase !== 'guess') continue;
        looked++;
        assert.equal(v.sides, null);
        assert.equal(v.guesses, null);
        assert.equal(v.gained, null);
        assert.deepEqual(v.alone, []);
      }
    };
    await w.startGame(ID);
    await w.finish();
    assert.ok(looked > 100);
    assert.deepEqual(w.party.room.errors, []);
  } finally { await w.close(); }
});

test('Fence Sitters scoring: exact 100, one off 40, alone 50, and the last answer counts', () => manual(5, async (w) => {
  await sides(w, ['right', 'left', 'left', 'left', 'left']);
  await sides(w, ['left', null, null, null, 'right']);
  await w.runUntil('guess');
  assert.equal((w.state.view as FenceSittersView).of, 5);
  await guesses(w, [1, 4, 3, 1, 4]);
  await guesses(w, [4, 4, null, null, 4]);
  await w.runUntil('hop');
  assert.deepEqual(points(w), [0, 0, 0, 0, 0], 'no points while the cushions are still in the air');
  await w.runUntil('reveal');
  assert.deepEqual(points(w), [100, 100, 40, 0, 150]);
  assert.deepEqual((w.state.view as FenceSittersView).alone, [w.phones[4].state.you]);
}));

test('Fence Sitters counts only people who picked, and the others can still guess', () => manual(6, async (w) => {
  await sides(w, ['left', 'left', 'right', null, null, null]);
  await w.runUntil('guess');
  assert.equal(viewOf(w.phones[0]).of, 3);
  assert.deepEqual(viewOf(w.phones[0]).options, [1, 2, 3], 'someone on the left knows it is not none');
  assert.deepEqual(viewOf(w.phones[2]).options, [0, 1, 2], 'someone on the right knows it is not all');
  assert.deepEqual(viewOf(w.phones[3]).options, [0, 1, 2, 3]);
  await w.add(1);
  assert.deepEqual(viewOf(w.phones[6]).options, [0, 1, 2, 3], 'a late phone guesses at once');
  await guesses(w, [2, null, 0, 2, null, null, 3]);
  await w.runUntil('reveal');
  assert.deepEqual(points(w), [100, 0, 50, 100, 0, 0, 40]);
}));

test('Fence Sitters: too few sides means no guessing and no points', () => manual(4, async (w) => {
  await sides(w, ['left', null, null, null]);
  await w.runUntil('reveal');
  assert.ok(!w.phasesSeen.has('guess'));
  assert.equal((w.state.view as FenceSittersView).few, true);
  assert.deepEqual(points(w), [0, 0, 0, 0]);
}));

test('Fence Sitters: two people on opposite sides are not “alone”', () => manual(3, async (w) => {
  await sides(w, ['left', 'right', null]);
  await w.runUntil('guess');
  await guesses(w, [1, null, null]);
  await w.runUntil('reveal');
  assert.deepEqual(points(w), [100, 0, 0]);
}));

test('Fence Sitters rejects nonsense', () => manual(3, async (w) => {
  const [a] = w.phones;
  for (const bad of [null, 5, {}, { k: 'side' }, { k: 'side', v: 'up' }, { k: 'side', v: ['left'] }, { k: 'guess', n: 1 }]) a.act(bad);
  await w.settle();
  assert.equal(a.accepted, 0);
  await sides(w, ['left', 'right', 'right']);
  await w.runUntil('guess');
  const before = a.accepted;
  for (const bad of [{ k: 'guess' }, { k: 'guess', n: '1' }, { k: 'guess', n: -1 }, { k: 'guess', n: 1.5 }, { k: 'guess', n: 4 }, { k: 'guess', n: 0 }, L, R]) a.act(bad);
  await w.settle();
  assert.equal(a.accepted, before);
}));

test('Fence Sitters: removing someone while the others guess shrinks the total', () => manual(4, async (w) => {
  await sides(w, ['left', 'left', 'right', 'left']);
  await w.runUntil('guess');
  await guesses(w, [3, 4, 2, null]);
  await w.tv.cmd({ c: 'kick', player: w.phones[3].state.you! });
  await w.settle();
  assert.equal(viewOf(w.phones[0]).of, 3);
  assert.equal(viewOf(w.phones[0]).guess, 3);
  assert.equal(viewOf(w.phones[1]).guess, null, 'four of three can’t happen, so guess again');
  await guesses(w, [null, 2, null]);
  await w.runUntil('reveal');
  assert.deepEqual(w.phones.slice(0, 3).map((p) => p.me.points), [40, 100, 150]);
}));

test('Fence Sitters ends each step early, and a play is a good length', async () => {
  const w = await World.open({ seed: 9 });
  try {
    await w.add(8);
    await w.startGame(ID);
    await w.runUntil('side');
    const from = w.clock.now();
    await w.finish();
    const minutes = (w.clock.now() - from) / 60_000;
    assert.ok(minutes > 3.5 && minutes < 6, `${minutes.toFixed(1)} minutes`);
  } finally { await w.close(); }
});

tenSessions(ID, ID, ROUNDS);
