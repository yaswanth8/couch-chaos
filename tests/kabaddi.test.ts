import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BREATHS, catchAt, CATCH, CROSSING, judge, RAID_MS, SLIP, tackleRule, worth, type Breath,
} from '../src/games/kabaddi/rules.ts';
import { kabaddi, type KabaddiView } from '../src/games/kabaddi/server.ts';
import { between, makeRng, pickOne } from '../src/shared/rng.ts';

/** The game alone, with time in our hands. */
function table(n: number, seed = 1) {
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  const off = new Set<string>();
  const points: Record<string, number> = {};
  let name = '', end = () => {}, hurried: number | null = null, over = false;
  const g = kabaddi.create({
    rng: makeRng(seed), history: null as any, players: () => [...ids], present: (p) => ids.includes(p) && !off.has(p), connected: (p) => ids.includes(p) && !off.has(p),
    phase: (p, _ms, fn) => { name = p; end = fn; hurried = null; }, phaseName: () => name,
    hurry: (ms) => { hurried = ms; }, score: (id, x) => { points[id] = (points[id] ?? 0) + x; return x; }, end: () => { over = true; },
  });
  g.start();
  const view = (id: string | null = null) => g.view(id) as KabaddiView;
  return {
    g, ids, off, points, view, end: () => end(), hurried: () => hurried, over: () => over, phase: () => name,
    limit: () => (g as any).limit as number,
    raider: () => view().raider, defenders: () => ids.filter((p) => p !== view().raider),
    act: (id: string, k: string, ms: number) => g.action(id, { k }, ms),
    /** On to a raid that has just begun. */
    go() { while (name !== 'ready') end(); g.action(view().raider, { k: 'press' }, 500); assert.equal(name, 'raid'); },
  };
}

test('letting go banks the pot, and tackles alone feed it', () => {
  const t = table(4);
  t.go();
  const r = t.raider(), [a] = t.defenders();
  assert.equal(t.act(a, 'tackle', CROSSING - 1), false, 'too early to tackle');
  assert.equal(t.act(a, 'tackle', 2700), true);
  assert.equal(t.view(a).mine, 'holding');
  t.act(r, 'still', 4000);
  assert.equal(t.view(a).mine, 'slipped');
  assert.equal(t.act(r, 'release', 4200), true);
  assert.equal(t.phase(), 'raid', 'waits for the last taps');
  assert.ok(t.hurried()! >= 400);
  t.end();
  assert.equal(t.view().outcome!.how, 'safe');
  assert.equal(t.points[r], worth(t.view().breath, 4200) + SLIP);
});

test('the same tap again changes nothing', () => {
  const t = table(4);
  t.go();
  const r = t.raider(), [a, b] = t.defenders();
  assert.equal(t.act(r, 'press', 900), false);
  t.act(a, 'tackle', 3000);
  assert.equal(t.act(a, 'tackle', 3010), false, 'one player can’t tackle twice');
  assert.equal(t.view().stop, null);
  t.act(r, 'release', 3200);
  assert.equal(t.act(r, 'release', 3900), false);
  assert.equal(t.act(r, 'still', 3900), false);
  assert.equal(t.act(b, 'tackle', 3300), false, 'too late');
  t.end();
  assert.equal(t.view().outcome!.pot, worth(t.view().breath, 3200) + SLIP);
});

test('tap times decide it, whatever order the messages arrive in', () => {
  for (const [tap, how] of [[3390, 'caught'], [3410, 'safe']] as const) {
    const t = table(3);
    t.go();
    const [a, b] = t.defenders();
    t.act(a, 'tackle', 3200);
    t.act(t.raider(), 'release', 3400);
    assert.equal(t.view(a).outcome, null, 'nobody is told yet');
    t.act(b, 'tackle', tap);
    t.end();
    assert.equal(t.view().outcome!.how, how);
    if (how === 'caught') {
      assert.equal(t.points[t.raider()] ?? 0, 0);
      const { pot } = t.view().outcome!;
      for (const p of [a, b]) assert.equal(t.points[p], Math.round(pot / 2) + CATCH);
    }
  }
  // A release that arrives after the second tackle, but was made first.
  const t = table(3);
  t.go();
  for (const p of t.defenders()) t.act(p, 'tackle', 3300);
  assert.notEqual(t.view().stop, null);
  t.act(t.raider(), 'release', 3250);
  t.end();
  assert.equal(t.view().outcome!.how, 'safe');
});

test('running out of breath loses it all, and the limit is never sent', () => {
  for (let seed = 1; seed < 30; seed++) {
    const t = table(5, seed);
    t.go();
    const limit = t.limit();
    assert.ok(limit < RAID_MS);
    for (let ms = 300; ms < limit; ms += 300) {
      t.act(t.raider(), 'still', ms);
      for (const p of [null, ...t.ids]) assert.ok(!JSON.stringify(t.view(p)).includes(String(limit)));
    }
    assert.equal(t.view().stop, null);
    t.act(t.raider(), 'still', limit + 200);
    t.end();
    assert.equal(t.view().outcome!.how, 'burst');
    assert.ok(!('limit' in t.view().outcome!));
    assert.deepEqual(Object.values(t.points).filter(Boolean), []);
  }
});

test('a raider who drops out lets go when last heard', () => {
  const t = table(4);
  t.go();
  const r = t.raider();
  t.act(r, 'still', 3000);
  t.off.add(r);
  t.g.onPresence();
  assert.equal(t.view().stop, 3000);
  t.end();
  assert.equal(t.points[r], worth(t.view().breath, 3000));

  // Nobody noticed the phone had gone quiet until the clock ran out.
  const q = table(4);
  q.go();
  q.act(q.raider(), 'still', 2900);
  q.end();
  assert.equal(q.view().outcome!.how, 'safe');
  assert.equal(q.view().outcome!.stop, 2900);
});

test('not pressing skips the raid, and a quick tap gets another go', () => {
  const t = table(4);
  t.end();
  assert.equal(t.phase(), 'ready');
  t.act(t.raider(), 'press', 400);
  t.act(t.raider(), 'release', 120);
  assert.equal(t.phase(), 'ready');
  assert.equal(t.view(t.raider()).again, true);
  t.end();
  assert.equal(t.view().outcome!.how, 'skipped');
  assert.deepEqual(t.points, {});
});

test('everyone raids the same number of times, with a double round last', () => {
  for (const n of [3, 8]) {
    const t = table(n);
    const count: Record<string, number> = {};
    let double = 0;
    while (!t.over()) {
      if (t.phase() === 'set') { count[t.raider()] = (count[t.raider()] ?? 0) + 1; if (t.view().double) double++; assert.equal(t.view().raids, n * (n <= 4 ? 3 : 2)); }
      t.end();
    }
    assert.deepEqual(Object.values(count), Array(n).fill(n <= 4 ? 3 : 2));
    assert.equal(double, n);
  }
  // Growing from four to five players late on still leaves a double round.
  const t = table(4);
  let doubles = 0, joined = false;
  while (!t.over()) {
    if (t.phase() === 'set' && t.view().raid === 6 && !joined) { joined = true; t.ids.push('late'); t.g.onJoin('late'); }
    if (t.phase() === 'set' && t.view().double) doubles++;
    t.end();
  }
  assert.equal(doubles, 5);
});

test('the raider being removed starts the next raid', () => {
  const t = table(4);
  t.go();
  const gone = t.raider();
  t.ids.splice(t.ids.indexOf(gone), 1);
  t.g.onLeave(gone);
  assert.equal(t.phase(), 'set');
  assert.notEqual(t.raider(), gone);
});

test('untrusted actions are refused', () => {
  const t = table(4);
  t.go();
  for (const a of [null, 1, 'x', {}, { k: 'win' }, []]) assert.equal(t.g.action(t.raider(), a, 3000), false);
  assert.equal(t.act(t.raider(), 'tackle', 3000), false);
  assert.equal(t.act(t.defenders()[0], 'release', 3000), false);
});

test('catchAt finds the first group close enough', () => {
  const g = (...ms: number[]) => ms.map((m) => ({ id: String(m), ms: m }));
  assert.deepEqual(catchAt(g(5000, 3000, 4100), 2, 900), { from: 4100, at: 5000 });
  assert.equal(catchAt(g(3000, 4000), 2, 900), null);
  assert.equal(catchAt(g(3000), 1, 900)!.at, 3000);
});

test('balance: sensible raiders beat greedy and timid ones, for 2 to 7 defenders', () => {
  const kinds = Object.keys(BREATHS) as Breath[];
  const raiders: Record<string, (b: Breath, tired: number, r: () => number) => number> = {
    timid: (_b, _t, r) => 2000 + r() * 500,
    // Leaves soon after looking tired.
    sensible: (_b, tired, r) => tired + 400 + r() * 500,
    greedy: (b) => BREATHS[b].limit[1] * 0.95,
  };
  for (let n = 2; n <= 7; n++) {
    const mean: Record<string, number> = {};
    for (const [who, hold] of Object.entries(raiders)) {
      const r = makeRng(n);
      let sum = 0;
      for (let i = 0; i < 4000; i++) {
        const b = pickOne(r, kinds);
        const limit = between(r, ...BREATHS[b].limit);
        const word = 2500 + r() * 4000;
        const grabs = Array.from({ length: n }, (_, k) => ({ id: String(k), ms: r() < 0.6 ? word + r() * 400 : 2800 + r() * 8000 }));
        const v = judge({ grabs, ...tackleRule(n), released: hold(b, limit * between(r, 0.45, 0.62), r), limit });
        if (v.outcome === 'safe') sum += worth(b, v.stop) + SLIP * v.slips.length;
      }
      mean[who] = sum / 4000;
    }
    assert.ok(mean.sensible > mean.timid * 1.25 && mean.sensible > mean.greedy * 1.5, `${n} defenders: ${JSON.stringify(mean)}`);
  }
});
