import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { riddles, things } from '../src/games/podupu-kathalu/content.ts';
import type { PodupuKathaluView } from '../src/games/podupu-kathalu/server.ts';
import { tenSessions } from './sessions.ts';
import { World } from './sim.ts';

const ID = 'podupu-kathalu';
const view = (s: { view: unknown }) => s.view as PodupuKathaluView;
const withWorld = async (n: number, fn: (w: World) => Promise<void>) => {
  const w = await World.open({ seed: 5 });
  try {
    await w.add(n);
    await w.startGame(ID);
    await w.runUntil('first');
    await fn(w);
    assert.deepEqual(w.party.room.errors, []);
  } finally { await w.close(); }
};
/** Stop the simulated players, so the test decides who taps. */
const hold = (w: World) => { for (const p of w.phones) { p.planned = w.state.phase; p.plan = []; } };
const answerOf = (v: PodupuKathaluView) => {
  const r = riddles.find((x) => x.te === v.te)!;
  return v.options.findIndex((o) => o.te === things[r.id].te);
};

test('riddles: enough of them, no answer twice, six different choices', () => {
  assert.ok(riddles.length >= 88);
  assert.equal(new Set(riddles.map((r) => r.id)).size, riddles.length);
  assert.equal(new Set(riddles.map((r) => r.te)).size, riddles.length);
  for (const r of riddles) {
    assert.equal(r.wrong.length, 5, r.id);
    const choices = [r.id, ...r.wrong].map((x) => things[x]);
    for (const k of ['te', 'tl', 'en'] as const) assert.equal(new Set(choices.map((c) => c[k])).size, 6, `${r.id} ${k}`);
  }
});

test('riddles: scripts are clean, clues never name the answer, tradition has a source', () => {
  for (const t of Object.values(things)) assert.match(t.te, /^[\u0c00-\u0c7f\u200c ]+$/);
  for (const r of riddles) {
    assert.match(r.te, /^[\u0c00-\u0c7f\u200c ,.]+$/, r.id);
    assert.match(r.tl, /^[A-Za-z ,.]+$/, r.id);
    assert.ok(!r.te.includes(things[r.id].te), `${r.id} is named in Telugu`);
    const word = things[r.id].en.replace(/^(an?|the|your) /, '').replace(/s$/, '');
    for (const text of [r.en, ...r.clues]) {
      assert.ok(!new RegExp(`\\b${word}(e?s)?\\b`, 'i').test(text), `${r.id}: "${text}" names it`);
      assert.ok(!text.toLowerCase().includes(things[r.id].tl.toLowerCase() + ' '), `${r.id}: "${text}" names it`);
      assert.ok(text.length <= 125, `${r.id}: too long for a small phone`);
    }
    assert.equal(!!r.url, r.source === 'traditional', r.id);
  }
});

test('the review sheet is up to date', () => {
  const sheet = readFileSync('docs/review/podupu-kathalu.md', 'utf8');
  for (const r of riddles) assert.ok(sheet.includes(`| ${r.te} | ${r.tl} | ${r.en} |`), r.id);
});

test('no view gives away the answer or who is right before the reveal', async () => {
  const w = await World.open({ seed: 9 });
  try {
    await w.add(8);
    let looked = 0;
    w.check = () => {
      if (w.state.stage !== 'game') return;
      for (const s of [w.state, ...w.phones.map((p) => p.state)]) {
        const v = view(s);
        if (v.phase === 'reveal') { assert.ok(v.answer !== null); continue; }
        looked++;
        for (const k of ['answer', 'picks', 'gained', 'source'] as const) assert.equal(v[k], null);
        if (!s.you) assert.equal(v.mine, null);
        for (const o of v.options) assert.deepEqual(Object.keys(o).sort(), ['en', 'te', 'tl']);
        const r = riddles.find((x) => x.te === v.te)!;
        assert.deepEqual(v.clues, r.clues.slice(0, ['first', 'second', 'third'].indexOf(v.phase)));
        assert.ok(!JSON.stringify(v).includes(`"${r.id}"`) || v.options.some((o) => o.en === r.id || o.tl === r.id));
      }
    };
    await w.startGame(ID);
    await w.finish();
    assert.ok(looked > 200);
    assert.deepEqual(w.party.room.errors, []);
  } finally { await w.close(); }
});

test('scoring: 300, 200, 100, nothing for wrong, and the first tap is final', () => withWorld(5, async (w) => {
  hold(w);
  const right = answerOf(view(w.state));
  const wrong = (right + 1) % 6;
  const [a, b, c, d] = w.phones;
  const tap = async (p: typeof a, i: unknown, n = 1) => { p.act({ k: 'pick', n, i }); await w.settle(); };
  await tap(b, right, 2);
  for (const bad of [-1, 6, 1.5, '0', null]) await tap(b, bad);
  assert.deepEqual(view(w.state).answered, []);
  await tap(a, right);
  await tap(d, wrong);
  await tap(d, right);
  assert.equal(view(d.state).mine, wrong);
  await w.runUntil('second'); hold(w);
  await tap(b, right);
  await w.runUntil('third'); hold(w);
  await tap(c, right);
  await w.runUntil('reveal');
  assert.deepEqual([a, b, c, d, w.phones[4]].map((p) => p.me.points), [300, 200, 100, 0, 0]);
  assert.equal(view(w.state).answer, right);
}));

test('the reveal comes at once when everyone has answered', () => withWorld(3, async (w) => {
  hold(w);
  const from = w.clock.now();
  for (const p of w.phones) p.act({ k: 'pick', n: 1, i: 0 });
  await w.settle();
  await w.runUntil('reveal');
  assert.ok(w.clock.now() - from < 2000);
}));

tenSessions(ID, ID, 8);
