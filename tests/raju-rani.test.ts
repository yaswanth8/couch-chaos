import assert from 'node:assert/strict';
import { test } from 'node:test';
import { thefts } from '../src/games/raju-rani/content.ts';
import { potFor, rajuShows, ROLES, type RoleId } from '../src/games/raju-rani/roles.ts';
import { allTells, chooseTells, type Deed, type Scene } from '../src/games/raju-rani/tells.ts';
import type { RajuRaniView } from '../src/games/raju-rani/server.ts';
import { makeRng, shuffle } from '../src/shared/rng.ts';
import { tenSessions } from './sessions.ts';
import { World } from './sim.ts';

const withWorld = async (n: number, seed: number, fn: (w: World) => Promise<void>) => {
  const w = await World.open({ seed });
  try {
    await w.add(n);
    await w.startGame('raju-rani');
    await fn(w);
    assert.deepEqual(w.party.room.errors, []);
  } finally { await w.close(); }
};
const tvView = (w: World) => w.state.view as RajuRaniView;
const inner = (w: World) => (w.party.room as any).game.r;
const phone = (w: World, id: string) => w.phones.find((p) => p.conn.state?.you === id)!;
/** Stop the simulated players, to play a round by hand. */
const byHand = (w: World) => {
  const still = () => { for (const p of w.phones) { p.planned = w.state.phase; p.plan = []; } };
  w.check = still; still();
};
const act = async (w: World, id: string, a: unknown) => { phone(w, id).act(a); await w.settle(); };
const next = async (w: World) => { const { phase } = w.state; while (w.state.phase === phase) await w.run(1000); };

test('enough thefts for ten sessions, each with its own id and words', () => {
  assert.ok(thefts.length >= 88, `${thefts.length}`);
  for (const k of ['id', 'what', 'line'] as const) assert.equal(new Set(thefts.map((t) => t[k])).size, thefts.length, k);
  for (const t of thefts) {
    assert.ok(t.what.length <= 58, t.what);
    assert.ok(t.line.length <= 80, t.line);
    assert.match(t.line, /[.!?]$/);
  }
});
tenSessions('raju-rani', 'raju-rani', 8);

test('a chit nobody else claims proves nothing', () => {
  for (let n = 3; n <= 8; n++) {
    const innocent = n - (rajuShows(n) ? 3 : 2);
    assert.equal(potFor(n).length, innocent + 3);
    assert.ok(!potFor(n).includes('donga') && !potFor(n).includes('police'));
    assert.equal(potFor(n).includes('raju'), !rajuShows(n));
  }
});

/** What each sentence means, written again from scratch. Returns whether it is true of `id`. */
function holds(text: string, s: Scene, id: string): boolean {
  const D = (x: string) => s.deeds.get(x)!;
  const NUM: Record<string, number> = { two: 2, three: 3, four: 4, five: 5 };
  const measure = /thought|quicke/.test(text) ? (x: string) => D(x).claimedAt! - D(x).opened!
    : /unfold/.test(text) ? (x: string) => D(x).opened! : (x: string) => D(x).claimedAt!;
  const other = s.suspects.find((x) => x !== id)!;
  const before = s.suspects.filter((x) => measure(x) < measure(id)).length;
  const after = s.suspects.filter((x) => measure(x) > measure(id)).length;
  const spot = s.row.indexOf(id);
  const near = [s.row[spot - 1], s.row[spot + 1]];
  let m: RegExpMatchArray | null;
  if (/^Of the two/.test(text)) return /first|quicker/.test(text) ? measure(id) < measure(other) : measure(id) > measure(other);
  if ((m = text.match(/first (\w+) from the (left|right)/))) return (m[2] === 'left' ? spot : s.row.length - 1 - spot) < NUM[m[1]];
  if ((m = text.match(/(?:one of the )(?:(first|last) )?(\w+) suspects (?:who (picked|thought))?/))) {
    return (m[1] === 'first' || m[3] === 'picked' ? before : after) < NUM[m[2]];
  }
  if (/changed their story/.test(text)) return D(id).switches > 0;
  if (/stuck to it/.test(text)) return D(id).claim !== null && D(id).switches === 0;
  if (/grand/.test(text)) return D(id).claim !== null && ROLES[D(id).claim!].points >= 40;
  if (/humble/.test(text)) return D(id).claim !== null && ROLES[D(id).claim!].points === 30;
  if (/right next to the Police/.test(text)) return near.includes(s.police);
  if (/not next to the Police/.test(text)) return !near.includes(s.police);
  if (/right next to Raju/.test(text)) return near.includes(s.raju!);
  if (/not next to Raju/.test(text)) return !near.includes(s.raju!);
  if (/real Rani/.test(text)) return near.includes(s.rani!);
  throw new Error(`No meaning for: ${text}`);
}

function randomScene(seed: number): Scene {
  const rng = makeRng(seed);
  const n = 3 + (seed % 6);
  const row = Array.from({ length: n }, (_, i) => `p${i}`);
  const [police, donga, ...rest] = shuffle(rng, row);
  const raju = rajuShows(n) ? rest.shift()! : null;
  const suspects = row.filter((id) => id !== police && id !== raju);
  const pot = potFor(n);
  const quiet = rng() < 0.2;
  const deeds = new Map<string, Deed>(suspects.map((id) => {
    if (quiet && rng() < 0.3) return [id, { opened: null, claimedAt: null, claim: null, switches: 0 }];
    // Coarse times, so ties happen.
    const opened = Math.floor(rng() * 12) * 250;
    return [id, { opened, claimedAt: opened + 250 + Math.floor(rng() * 12) * 250, claim: shuffle(rng, pot)[0], switches: rng() < 0.3 ? 1 : 0 }];
  }));
  return { row, suspects, donga, police, raju, rani: rng() < 0.6 ? rest[0] ?? null : null, deeds };
}

test('every tell is true, and together they never leave one suspect (20,000 scenes)', () => {
  const kinds = new Set<string>();
  let none = 0, big = 0;
  for (let seed = 0; seed < 20_000; seed++) {
    const s = randomScene(seed);
    for (const t of allTells(s)) {
      kinds.add(t.kind);
      assert.ok(holds(t.text, s, s.donga), `seed ${seed}: ${t.text}`);
      assert.ok(t.fits.length >= 2 && t.fits.includes(s.donga));
      // What the room can check for itself fits exactly the people we think it does.
      if (s.suspects.length > 2 && t.kind !== 'rani') assert.deepEqual(s.suspects.filter((id) => holds(t.text, s, id)), t.fits, t.text);
    }
    const shown = chooseTells(s, makeRng(seed));
    assert.ok(shown.length <= 3);
    const left = s.suspects.filter((id) => shown.every((t) => t.fits.includes(id)));
    assert.ok(left.length >= 2 && left.includes(s.donga), `seed ${seed} gives it away`);
    if (s.suspects.length >= 5) { big++; if (shown.length < 2) none++; }
  }
  assert.deepEqual([...kinds].sort(), ['claim', 'open', 'police', 'raju', 'rani', 'side', 'switch', 'think', 'worth']);
  assert.ok(none / big < 0.05, `${none} of ${big} big rounds had fewer than two tells`);
});

test('tells shown in real rounds are true, and turns are shared', async () => {
  for (const [n, seed] of [[3, 1], [4, 2], [5, 3], [6, 4], [7, 5], [8, 6], [8, 7]]) {
    await withWorld(n, seed, async (w) => {
      const police = new Map<string, number>(), donga = new Map<string, number>();
      let rounds = 0, shown = 0;
      let seen = -1;
      w.check = () => {
        if (w.state.phaseName !== 'accuse' || w.state.phase === seen) return;
        seen = w.state.phase;
        rounds++;
        const r = inner(w), v = tvView(w);
        police.set(r.police, (police.get(r.police) ?? 0) + 1);
        donga.set(r.donga, (donga.get(r.donga) ?? 0) + 1);
        const of = (role: RoleId) => v.row.find((x) => r.roles.get(x.id) === role)?.id ?? null;
        const s: Scene = { row: v.row.map((x) => x.id), suspects: r.suspects, donga: r.donga, police: r.police, raju: of('raju'), rani: of('rani'), deeds: r.deeds };
        assert.ok(r.suspects.length >= 2, 'the Police needs a choice');
        for (const t of v.tells) { shown++; assert.ok(holds(t, s, r.donga), t); }
      };
      await w.finish();
      assert.equal(rounds, n === 3 ? 6 : 8);
      assert.ok(shown >= rounds);
      const spread = (m: Map<string, number>) => { const c = w.phones.map((p) => m.get(p.state.you!) ?? 0); return Math.max(...c) - Math.min(...c); };
      assert.ok(spread(police) <= 1);
      assert.ok(spread(donga) <= 2);
    });
  }
});

test('a full play with 8 slow players stays under 10 minutes', () => withWorld(8, 3, async (w) => {
  await w.run(1000);
  while (w.stage === 'intro') await w.run(500);
  const from = w.clock.now();
  byHand(w);
  await w.finish();
  assert.ok(w.clock.now() - from <= 600_000, `${(w.clock.now() - from) / 60_000} minutes`);
}));

test('no view gives away a role, an order or a pick before the reveal', () => withWorld(8, 11, async (w) => {
  let checked = 0;
  w.check = () => {
    if (w.stage !== 'game' || w.state.phaseName === 'reveal') return;
    const r = inner(w);
    for (const [id, state] of [[null, w.party.room.state(null)], ...w.phones.map((p) => [p.state.you, w.party.room.state(p.state.you!)])] as [string | null, any][]) {
      const v = state.view as RajuRaniView;
      checked++;
      assert.equal(v.end, null);
      for (const x of v.row) {
        assert.equal(x.role, ['police', 'raju'].includes(r.roles.get(x.id)) ? r.roles.get(x.id) : null);
        if (v.phase === 'claim') assert.equal(x.claim, null, 'claims stay hidden until everyone has made one');
      }
      const { me, tells, ...rest } = v;
      const text = JSON.stringify(rest);
      assert.ok(!text.includes('donga'), text);
      assert.ok(!/opened|switches|claimedAt|fits/.test(JSON.stringify(v)));
      if (id === null) assert.equal(me, null);
      else if (me!.role) assert.equal(me!.role, r.roles.get(id));
      if (v.phase === 'claim' && id) assert.equal(!!me!.role, r.deeds.get(id).opened !== null);
      if (v.phase === 'claim') assert.deepEqual(tells, []);
    }
  };
  await w.finish();
  assert.ok(checked > 500);
}));

async function claimAll(w: World) {
  const r = inner(w);
  for (const id of r.row) await act(w, id, { k: 'open' });
  for (const id of r.suspects) await act(w, id, { k: 'claim', role: r.pot[1] });
  await next(w);
  assert.equal(w.state.phaseName, 'accuse');
  return r;
}
const begin = async (w: World) => { while (w.stage === 'intro') await w.run(200); byHand(w); for (const p of w.phones) p.plan = []; };

test('scores: a right Police, a wrong Police, and bets', async () => {
  for (const right of [true, false]) {
    await withWorld(6, 5, async (w) => {
      await begin(w);
      const r = await claimAll(w);
      const innocent = r.suspects.filter((x: string) => x !== r.donga);
      const raju = r.row.find((x: string) => r.roles.get(x) === 'raju');
      await act(w, r.police, { k: 'pick', p: right ? r.donga : innocent[0] });
      await act(w, r.police, { k: 'pick', p: right ? innocent[0] : r.donga }); // Too late to change.
      await act(w, r.donga, { k: 'pick', p: innocent[0] });
      await act(w, innocent[0], { k: 'pick', p: innocent[0] }); // Not yourself.
      await act(w, raju, { k: 'pick', p: r.police }); // Not the Police.
      await act(w, raju, { k: 'pick', p: innocent[0] });
      await act(w, raju, { k: 'pick', p: r.donga }); // Bets can change.
      assert.equal(r.picks.has(innocent[0]), false);
      await next(w);
      const v = tvView(w);
      assert.equal(v.end!.outcome, right ? 'caught' : 'free');
      const pts = (id: string) => w.state.players.find((p) => p.id === id)!.points;
      assert.equal(pts(r.police), right ? 100 : 0);
      assert.equal(pts(r.donga), right ? 0 : 100);
      assert.equal(pts(raju), 130);
      for (const id of innocent) assert.equal(pts(id), ROLES[r.roles.get(id) as RoleId].points);
      assert.ok(v.row.every((x) => x.role));
    });
  }
});

test('claims: unfold first, only chits from the pot, only suspects', () => withWorld(6, 8, async (w) => {
  await begin(w);
  const r = inner(w);
  const [a] = r.suspects;
  await act(w, a, { k: 'claim', role: r.pot[0] });
  assert.equal(r.deeds.get(a).claim, null);
  await act(w, a, { k: 'open' });
  for (const role of ['donga', 'police', 'raju', '__proto__', null, 7]) await act(w, a, { k: 'claim', role });
  assert.equal(r.deeds.get(a).claim, null);
  for (let i = 0; i < 3; i++) await act(w, a, { k: 'claim', role: r.pot[0] });
  assert.deepEqual([r.deeds.get(a).claim, r.deeds.get(a).switches], [r.pot[0], 0]);
  await act(w, r.police, { k: 'open' });
  await act(w, r.police, { k: 'claim', role: r.pot[0] });
  assert.equal(r.deeds.get(r.police).claim, null);
}));

test('the room decides when the Police is gone, away or silent', async () => {
  for (const how of ['kick', 'drop', 'silent']) {
    await withWorld(6, 9, async (w) => {
      await begin(w);
      const r = await claimAll(w);
      if (how === 'kick') await w.tv.cmd({ c: 'kick', player: r.police });
      if (how === 'drop') { phone(w, r.police).dropNetwork(); await w.run(13_000); }
      await w.settle();
      assert.equal(tvView(w).policeHere, how === 'silent');
      const innocent = r.suspects.filter((x: string) => x !== r.donga);
      for (const id of innocent) await act(w, id, { k: 'pick', p: r.donga });
      await act(w, r.donga, { k: 'pick', p: innocent[0] });
      await next(w);
      const e = tvView(w).end!;
      assert.deepEqual([e.by, e.accused, e.outcome], ['room', r.donga, 'caught']);
      assert.ok(!e.gained[r.police], 'no reward for a Police who named nobody');
    });
  }
});

test('nobody names anyone, and the Donga gets away', () => withWorld(5, 4, async (w) => {
  await begin(w);
  const r = inner(w);
  await next(w); await next(w);
  assert.equal(tvView(w).end!.outcome, 'free');
  assert.equal(tvView(w).end!.gained[r.donga], 100);
}));

test('a Donga who is removed ends the round at once, in either phase', async () => {
  for (const phase of ['claim', 'accuse']) {
    await withWorld(6, 12, async (w) => {
      await begin(w);
      const r = phase === 'claim' ? inner(w) : await claimAll(w);
      await w.tv.cmd({ c: 'kick', player: r.donga });
      await w.settle(); await w.run(500);
      const v = tvView(w);
      assert.equal(v.phase, 'reveal');
      assert.equal(v.end!.outcome, 'fled');
      assert.equal(v.end!.gained[r.police], 100);
      assert.equal(v.row.length, 6, 'the seats stay put');
      await next(w);
      assert.equal(tvView(w).row.length, 5);
    });
  }
});

test('a suspect who is removed never leaves the tells pointing at one person', async () => {
  for (let seed = 20; seed < 32; seed++) {
    await withWorld(7, seed, async (w) => {
      await w.runUntil('accuse');
      byHand(w);
      const r = inner(w);
      for (const id of r.suspects.filter((x: string) => x !== r.donga)) {
        await w.tv.cmd({ c: 'kick', player: id });
        await w.settle();
        if (tvView(w).suspects < 2) break;
        const left = r.suspects.filter((x: string) => w.state.players.some((p) => p.id === x) && r.tells.every((t: any) => t.fits.includes(x)));
        assert.ok(left.length >= 2);
      }
      await w.run(500);
      assert.equal(tvView(w).end!.outcome, 'off');
    });
  }
});

test('someone who joins mid-round can bet straight away', () => withWorld(4, 6, async (w) => {
  await begin(w);
  const r = await claimAll(w);
  await w.add(1);
  const late = w.phones[4].state.you!;
  await act(w, late, { k: 'pick', p: r.donga });
  await next(w);
  assert.equal(tvView(w).end!.gained[late], 30);
  await next(w);
  assert.ok(tvView(w).row.some((x) => x.id === late));
}));
