/** Rules that belong to one game: secrets, scoring and content. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { facts } from '../src/games/straight-face/content.ts';
import { dialOptions, type StraightFaceView } from '../src/games/straight-face/server.ts';
import { sets } from '../src/games/low-ink/content.ts';
import { DOT_COST, TANK } from '../src/games/low-ink/ink.ts';
import type { LowInkView } from '../src/games/low-ink/server.ts';
import { dealCard, dealHand, isMatch, pickHolders, type Wave } from '../src/games/quick-hands/deal.ts';
import type { QuickHandsView } from '../src/games/quick-hands/server.ts';
import { makeRng } from '../src/shared/rng.ts';
import { World } from './sim.ts';

async function withWorld(fn: (w: World) => Promise<void>, seed = 5) {
  const w = await World.open({ seed });
  try { await fn(w); assert.deepEqual(w.party.room.errors, []); } finally { await w.close(); }
}

test('Straight Face content: enough facts, valid, and every dial is fair', () => {
  assert.ok(facts.length >= 120, `${facts.length} facts`);
  assert.equal(new Set(facts.map((f) => f.id)).size, facts.length);
  const rng = makeRng(3);
  for (const f of facts) {
    assert.equal(f.text.split('{}').length, 2, f.text);
    for (let i = 0; i < 20; i++) {
      const o = dialOptions(f, rng);
      assert.ok(o.includes(f.n));
      assert.equal(new Set(o).size, o.length);
      assert.ok(o.some((n) => n < f.n) && o.some((n) => n > f.n), `${f.text} needs lies both ways`);
      for (const n of o) {
        assert.ok(Number.isInteger(n) && n > 0);
        if (n !== f.n) assert.ok(f.year ? Math.abs(n - f.n) >= 8 : f.n < 10 || Math.abs(n - f.n) / f.n >= 0.15, `${n} is too close to ${f.n}`);
      }
    }
  }
});

test('Straight Face keeps the truth on the teller’s phone until the reveal', () => withWorld(async (w) => {
  await w.add(8);
  let looked = 0;
  w.check = () => {
    if (w.state.stage !== 'game') return;
    for (const s of [w.state, ...w.phones.map((p) => p.state)]) {
      const v = s.view as StraightFaceView;
      if (!s.you) assert.equal(v.dial, null);
      if (v.phase !== 'call') continue;
      looked++;
      if (s.you !== v.claim!.teller) assert.equal(v.claim!.truth, null);
      assert.equal(v.claim!.calls, null);
    }
  };
  await w.startGame('straight-face');
  await w.finish();
  assert.ok(looked > 100);
}));

test('Straight Face scoring: right calls get 100, the teller gets a share of 500', () => withWorld(async (w) => {
  await w.add(5);
  await w.startGame('straight-face');
  await w.runUntil('call');
  const v = w.state.view as StraightFaceView;
  const teller = w.phones.find((p) => p.state.you === v.claim!.teller)!;
  const { truth, number } = (teller.state.view as StraightFaceView).claim!;
  const right = number < truth! ? 'low' : number > truth! ? 'high' : 'true';
  const wrong = right === 'low' ? 'high' : 'low';
  const callers = w.phones.filter((p) => p !== teller);
  for (const p of w.phones) p.planned = w.state.phase;
  for (const p of w.phones) p.plan = [];
  teller.act({ k: 'call', v: right });
  callers[0].act({ k: 'call', v: wrong });
  callers[0].act({ k: 'call', v: right });
  for (const p of callers.slice(1)) p.act({ k: 'call', v: wrong });
  await w.settle();
  await w.runUntil('reveal');
  assert.equal(callers[0].me.points, 100, 'the last call counts');
  assert.equal(callers[1].me.points, 0);
  assert.equal(teller.me.points, 375);
}));

test('Low Ink content: 84 or more sets of six different things', () => {
  assert.ok(sets.length >= 84, `${sets.length} sets`);
  assert.equal(new Set(sets.map((s) => s.id)).size, sets.length);
  for (const s of sets) assert.equal(new Set(s.words).size, 6, s.id);
});

test('Low Ink keeps words and drawings secret', () => withWorld(async (w) => {
  await w.add(8);
  let looked = 0;
  w.check = () => {
    if (w.state.stage !== 'game') return;
    for (const s of [w.state, ...w.phones.map((p) => p.state)]) {
      const v = s.view as LowInkView;
      if (v.phase === 'draw') { assert.equal(v.show, null); if (!s.you) assert.equal(v.draw, null); }
      if (v.phase === 'guess') {
        looked++;
        assert.equal(v.draw, null);
        assert.equal(v.show!.picks, null);
        if (s.you !== v.show!.artist) assert.equal(v.show!.answer, null);
      }
    }
  };
  await w.startGame('low-ink');
  await w.finish();
  assert.ok(looked > 100);
}));

test('Low Ink measures ink on the server and ignores gaps, repeats and junk', () => withWorld(async (w) => {
  await w.add(3);
  await w.startGame('low-ink');
  for (const p of w.phones) p.planned = w.state.phase + 1;
  await w.runUntil('draw');
  const [p, other] = w.phones;
  for (const x of w.phones) { x.planned = w.state.phase; x.plan = []; }
  const mine = () => (p.state.view as LowInkView).draw!;
  const send = async (a: unknown) => { p.act(a); await w.settle(); other.conn.ping(); w.party.flush(); await w.settle(); };
  await send({ k: 'ink', s: 0, from: 0, p: [0, 0, 1000, 0] });
  await p.reload();
  assert.equal(mine().left, Math.round(100 * (1 - (1000 + DOT_COST) / TANK)));
  await send({ k: 'ink', s: 0, from: 0, p: [0, 0, 1000, 0] });
  await send({ k: 'ink', s: 0, from: 40, p: [5, 5] });
  await send({ k: 'ink', s: 5, from: 0, p: [5, 5] });
  await send({ k: 'ink', s: 1, from: 0, p: [5, 'x'] });
  await send({ k: 'ink', s: 1, from: 0, p: [5, 99999] });
  await send(null);
  assert.deepEqual(mine().strokes, [[0, 0, 1000, 0]], 'survives a reload, and bad input changes nothing');
  await send({ k: 'ink', s: 1, from: 0, p: [0, 0, 1000, 0, 0, 0, 1000, 0, 0, 0] });
  assert.equal(mine().left, 0);
  assert.equal(mine().done, true, 'an empty tank finishes the drawing');
}));

test('Quick Hands deals: holders have exactly one match, others none', () => {
  const rng = makeRng(9);
  for (const wave of ['match', 'read', 'nothing'] as Wave[]) for (let i = 0; i < 3000; i++) {
    const card = dealCard(rng);
    assert.notEqual(card.ink, card.c);
    for (const holds of [true, false]) {
      const hand = dealHand(rng, wave, card, holds);
      assert.equal(new Set(hand.map((t) => t.s + t.c)).size, 4);
      assert.equal(hand.filter((t) => isMatch(wave, card, t)).length, holds ? 1 : 0);
    }
  }
});

test('Quick Hands shares matches evenly', () => {
  for (let n = 3; n <= 8; n++) {
    const rng = makeRng(n);
    const players = Array.from({ length: n }, (_, i) => String(i));
    const held = new Map<string, number>();
    for (let i = 0; i < 30; i++) for (const p of pickHolders(rng, players, held)) held.set(p, (held.get(p) ?? 0) + 1);
    const counts = players.map((p) => held.get(p)!);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `${n} players: ${counts}`);
  }
});

test('Quick Hands: first tap locks, tap time beats arrival order, and phones never get the card', () => withWorld(async (w) => {
  await w.add(8);
  await w.startGame('quick-hands');
  w.check = () => {
    if (w.state.phaseName === 'flash') for (const p of w.phones) assert.equal((p.state.view as QuickHandsView).card, null);
  };
  await w.runUntil('flash');
  const card = (w.state.view as QuickHandsView).card!;
  for (const p of w.phones) { p.planned = w.state.phase; p.plan = []; }
  const holders = w.phones.map((p) => ({ p, i: (p.state.view as QuickHandsView).hand!.findIndex((t) => isMatch('match', card, t)) }))
    .filter((h) => h.i >= 0);
  assert.equal(holders.length, 4);
  const [slow, quick] = holders;
  w.clock.advance(600);
  slow.p.act({ k: 'tap', i: slow.i });
  await w.settle();
  // Tapped 200 ms earlier, but stuck behind slow Wi-Fi.
  const conn = quick.p.conn as any;
  conn.send({ t: 'act', id: 'late1', phase: w.state.phase, at: w.clock.now() - 200, a: { k: 'tap', i: quick.i } });
  await w.settle();
  slow.p.act({ k: 'tap', i: (slow.i + 1) % 4 });
  const loser = w.phones.find((p) => !holders.some((h) => h.p === p))!;
  loser.act({ k: 'tap', i: 0 });
  await w.settle();
  await w.runUntil('snap');
  assert.equal(quick.p.me.points, 100);
  assert.equal(slow.p.me.points, 70);
  assert.equal(loser.me.points, 0, 'a wrong slap never goes below zero');
}));

for (const [id, pools, perPlay] of [['straight-face', ['straight-face'], 8], ['low-ink', ['low-ink-words'], 16]] as const) {
  test(`${id}: 10 sessions with 8 players and a restart between each, no repeats`, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'chaos-'));
    try {
      const seen = new Set<string>();
      for (let night = 0; night < 10; night++) {
        const w = await World.open({ seed: 1000 + night, dataDir: dir });
        try {
          await w.add(8 - w.state.players.length || 0);
          if (night) for (const p of w.phones) if (p.conn.status !== 'open') await p.join();
          const { history } = w.party.room;
          const pick = history.mark.bind(history);
          history.mark = (pool, ids) => {
            if ((pools as readonly string[]).includes(pool)) for (const x of ids) {
              assert.ok(!seen.has(x), `night ${night + 1} repeated ${x}`);
              seen.add(x);
            }
            pick(pool, ids);
          };
          await w.startGame(id);
          await w.finish();
        } finally { await w.close(); }
        rmSync(join(dir, 'room.json'));
      }
      assert.equal(seen.size, perPlay * 10);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
}
