import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dealTaste, fairTastes, LOTS, PURSE, rankBids, worthOf, WORTHS, type Taste } from '../src/games/blind-bidders/auction.ts';
import { lots } from '../src/games/blind-bidders/content.ts';
import type { BlindBiddersView } from '../src/games/blind-bidders/server.ts';
import { TRAITS } from '../src/games/blind-bidders/traits.ts';
import { makeRng, pickOne, shuffle } from '../src/shared/rng.ts';
import { tenSessions } from './sessions.ts';
import { World, type SimPhone } from './sim.ts';

const ID = 'blind-bidders';
async function withWorld(fn: (w: World) => Promise<void>, seed = 5) {
  const w = await World.open({ seed });
  try { await fn(w); assert.deepEqual(w.party.room.errors, []); } finally { await w.close(); }
}
const view = (p: SimPhone) => p.state.view as BlindBiddersView;
/** Stop the bots for this phase, so the test does the tapping. */
const hush = (w: World) => { for (const p of w.phones) { p.planned = w.state.phase; p.plan = []; } };
const toBid = async (w: World) => {
  if (w.state.phaseName !== 'bid') await w.runUntil('bid');
  hush(w);
};
const next = async (w: World) => { await w.tv.cmd({ c: 'skip' }); await w.settle(); hush(w); };
const bid = async (w: World, p: SimPhone, n: unknown, lot = view(p).n) => { const before = p.accepted; p.act({ k: 'bid', lot, n }); await w.settle(); return p.accepted > before; };

test('content: 112 or more lots, two different traits each, all traits equally common', () => {
  assert.ok(lots.length >= 112, `${lots.length} lots`);
  assert.equal(new Set(lots.map((l) => l.id)).size, lots.length);
  assert.equal(new Set(lots.map((l) => l.note)).size, lots.length);
  for (const l of lots) {
    assert.notEqual(l.traits[0], l.traits[1]);
    assert.ok(l.id && l.name.length <= 44 && l.note.length <= 60, `${l.name} is too long for the screens`);
  }
  assert.equal(new Set(TRAITS.map((t) => lots.filter((l) => l.traits.includes(t)).length)).size, 1);
});

test('everyone’s private values add up to the same, for every trait and over every lot of the game', () => {
  const rng = makeRng(2);
  for (let i = 0; i < 200; i++) {
    const dealt = shuffle(rng, lots).slice(0, LOTS);
    const fair = fairTastes(dealt);
    const tastes: Taste[] = [];
    for (let p = 0; p < 8; p++) tastes.push(dealTaste(rng, fair, tastes));
    assert.equal(new Set(tastes).size, 8, 'eight different tastes');
    assert.equal(new Set(tastes.map((t) => dealt.reduce((sum, l) => sum + worthOf(t, l.traits), 0))).size, 1);
    for (const t of tastes) assert.deepEqual(Object.values(t).sort((a, b) => a - b), WORTHS);
  }
});

test('ties go to more coins, then to the earlier bid', () => {
  const coins: Record<string, number> = { a: 60, b: 80, c: 80 };
  const order = rankBids([{ id: 'a', n: 40, ms: 1 }, { id: 'b', n: 40, ms: 9 }, { id: 'c', n: 40, ms: 5 }], (id) => coins[id]);
  assert.deepEqual(order.map((b) => b.id), ['c', 'b', 'a']);
});

type Plan = (worth: number, coins: number, left: number) => number;
const sensible: Record<string, Plan> = {
  half: (w) => w * 0.5,
  most: (w) => w * 0.7,
  picky: (w) => (w < 65 ? w * 0.2 : w * 0.6),
  spread: (_w, c, left) => (c / left) * 1.5,
};
const everything: Plan = (_w, c) => c;
const pass: Plan = () => 0;

/** One game of plain numbers. Returns final scores in the order of `plans`. */
function quickGame(rng: () => number, plans: Plan[]) {
  const dealt = shuffle(rng, lots).slice(0, LOTS);
  const fair = fairTastes(dealt);
  const tastes: Taste[] = [];
  for (const _ of plans) tastes.push(dealTaste(rng, fair, tastes));
  const coins = plans.map(() => PURSE);
  const worth = plans.map(() => 0);
  dealt.forEach((lot, k) => {
    const bids = plans.map((plan, i) => {
      const n = plan(worthOf(tastes[i], lot.traits), coins[i], LOTS - k) * (0.9 + 0.2 * rng());
      return { id: String(i), n: Math.min(coins[i], Math.round(n)), ms: rng() };
    });
    const best = rankBids(bids, (id) => coins[Number(id)])[0];
    if (!best.n) return;
    coins[Number(best.id)] -= best.n;
    worth[Number(best.id)] += worthOf(tastes[Number(best.id)], lot.traits);
  });
  return coins.map((c, i) => c + worth[i]);
}

test('balance: patience beats buying everything early, and passing on everything never wins', () => {
  const rng = makeRng(11);
  for (const size of [3, 5, 8]) {
    const mean = { pass: 0, everything: 0, sensible: 0 };
    let passWins = 0, everythingWins = 0;
    const games = 400;
    for (let g = 0; g < games; g++) {
      const others = Array.from({ length: size - 2 }, () => pickOne(rng, Object.values(sensible)));
      const [p, e, ...rest] = quickGame(rng, [pass, everything, ...others]);
      const top = Math.max(p, e, ...rest);
      if (p === top) passWins++;
      if (e === top) everythingWins++;
      mean.pass += p / games;
      mean.everything += e / games;
      mean.sensible += rest.reduce((a, b) => a + b, 0) / rest.length / games;
    }
    assert.equal(passWins, 0, `${size} players: passing won ${passWins} games`);
    assert.ok(everythingWins < games * 0.05, `${size} players: spending it all at once won ${everythingWins} of ${games}`);
    assert.ok(mean.sensible > mean.pass * 1.3 && mean.sensible > mean.everything * 1.3, `${size} players: ${JSON.stringify(mean)}`);
  }
});

test('no bid amount, and nobody else’s taste, is ever sent while bidding is open', () => withWorld(async (w) => {
  await w.add(8);
  let looked = 0;
  w.check = () => {
    if (w.state.stage !== 'game') return;
    for (const s of [w.state, ...w.phones.map((p) => p.state)]) {
      const v = s.view as BlindBiddersView;
      if (!s.you) assert.equal(v.mine, null);
      if (v.phase !== 'tally') assert.equal(v.tally, null);
      if (v.phase !== 'bid') continue;
      looked++;
      assert.equal(v.sold, null);
      assert.deepEqual(Object.keys(v).sort(), ['coins', 'done', 'lot', 'mine', 'n', 'next', 'of', 'phase', 'sold', 'tally']);
      if (v.mine) assert.deepEqual(Object.keys(v.mine).sort(), ['nextWorth', 'taste', 'won', 'worth']);
      assert.ok(v.done.every((x) => typeof x === 'string'));
    }
  };
  await w.startGame(ID);
  await toBid(w);
  // The same screens come out whatever was bid.
  const seen = () => JSON.stringify([w.state.view, ...w.phones.map((p) => p.state.view)]);
  const before = seen();
  await bid(w, w.phones[0], 77);
  assert.equal(seen(), before.replaceAll('"done":[]', `"done":["${w.phones[0].state.you}"]`));
  await w.finish();
  assert.ok(looked > 100);
}));

test('the highest bid wins and pays, and the first answer is final', () => withWorld(async (w) => {
  await w.add(4);
  await w.startGame(ID);
  await toBid(w);
  const [a, b, c, d] = w.phones;
  for (const junk of [-1, 101, 2.5, '40', null, NaN]) assert.equal(await bid(w, a, junk), false, String(junk));
  assert.equal(await bid(w, a, 40, 2), false, 'a bid for another lot');
  assert.equal(await bid(w, a, 40), true);
  assert.equal(await bid(w, a, 90), false, 'no second bid');
  await bid(w, b, 41);
  await bid(w, c, 0);
  assert.deepEqual(w.state.view.done.length, 3);
  await w.runUntil('reveal');
  const v = w.state.view as BlindBiddersView;
  assert.equal(v.sold!.winner, b.state.you);
  assert.deepEqual(v.sold!.bids.map((x) => x.n), [41, 40, 0]);
  assert.deepEqual([a, b, c, d].map((p) => v.coins[p.state.you!]), [100, 59, 100, 100]);
  assert.equal(view(b).mine!.won, view(b).mine!.worth);
  await next(w);
  assert.equal(await bid(w, b, 60), false, 'more than they have');
  assert.equal(await bid(w, b, 59, 1), false, 'a late tap for the last lot');
  // A tie between 59 of 59 coins and 59 of 100 coins.
  await bid(w, b, 59);
  await bid(w, a, 59);
  await next(w);
  assert.equal(w.state.view.sold.winner, a.state.you);
  assert.equal(w.state.view.sold.tie, 'coins');
}));

test('all pass: the lot is not sold, and nobody is waited for', () => withWorld(async (w) => {
  await w.add(3);
  await w.startGame(ID);
  await toBid(w);
  const from = w.clock.now();
  for (const p of w.phones) await bid(w, p, 0);
  await w.runUntil('reveal');
  assert.ok(w.clock.now() - from < 3000, 'closes early');
  assert.equal(w.state.view.sold.winner, null);
  assert.equal(w.state.view.sold.tie, null);
  assert.ok(Object.values(w.state.view.coins).every((n) => n === 100));
}));

test('the final score is what the lots are worth to you plus coins left', () => withWorld(async (w) => {
  await w.add(8);
  const total: Record<string, number> = {};
  const seen = new Set<number>();
  w.check = () => {
    if (w.state.phaseName !== 'reveal' || seen.has(w.state.phase)) return;
    seen.add(w.state.phase);
    const { winner, price } = (w.state.view as BlindBiddersView).sold!;
    const p = w.phones.find((x) => x.state.you === winner);
    if (p) total[winner!] = (total[winner!] ?? 100) + view(p).mine!.worth - price;
  };
  await w.startGame(ID);
  await w.runUntil('tally');
  for (const r of (w.state.view as BlindBiddersView).tally!) {
    assert.equal(r.total, r.worth + r.coins);
    assert.equal(r.total, total[r.id] ?? 100);
    assert.equal(w.state.players.find((p) => p.id === r.id)!.points, r.total);
  }
  assert.equal(seen.size, LOTS);
  await w.finish();
}));

test('a late player gets coins for the lots that are left, and can bid at once', () => withWorld(async (w) => {
  await w.add(3);
  await w.startGame(ID);
  await toBid(w);
  for (let i = 0; i < 3; i++) { await next(w); await next(w); }
  assert.equal(w.state.view.n, 4);
  await w.add(1);
  const late = w.phones[3];
  assert.equal(view(late).coins[late.state.you!], 70);
  assert.equal(await bid(w, late, 70), true);
}));

test('when every purse is empty the sale ends early', () => withWorld(async (w) => {
  await w.add(3);
  await w.startGame(ID);
  await toBid(w);
  for (let i = 0; i < 3; i++) {
    await bid(w, w.phones[i], 100);
    await next(w);
    await next(w);
  }
  assert.equal(w.state.phaseName, 'tally');
}));

test('a play lasts 4 to 10 minutes', () => withWorld(async (w) => {
  await w.add(8);
  const from = w.clock.now();
  await w.startGame(ID);
  await w.finish();
  const minutes = (w.clock.now() - from) / 60_000;
  assert.ok(minutes >= 3.5 && minutes <= 10, `${minutes.toFixed(1)} minutes`);
}));

tenSessions(ID, ID, LOTS);
