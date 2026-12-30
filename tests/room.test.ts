import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { GameModule } from '../src/server/game.ts';
import { rankAddresses } from '../src/server/lan.ts';
import { SimPhone, until, World } from './sim.ts';

const inWorld = (name: string, fn: (w: World) => Promise<void>, games?: GameModule[]) => test(name, async () => {
  const w = await World.open({ games });
  try { await fn(w); } finally { await w.close(); }
});

inWorld('lobby: 8 join, the 9th is told it is full', async (w) => {
  await w.add(8);
  assert.deepEqual(w.state.players.map((p) => p.seat), [0, 1, 2, 3, 4, 5, 6, 7]);
  const ninth = new SimPhone(w, 'Ines', 1);
  w.phones.push(ninth);
  ninth.conn.join('Ines');
  await until(() => ninth.conn.refusal !== null, 'a refusal');
  assert.equal(ninth.conn.refusal, 'full');
});

inWorld('names: taken, blank, long, and taking your seat back without a token', async (w) => {
  await w.add(1);
  const p = new SimPhone(w, 'x', 2);
  w.phones.push(p);
  for (const [name, why] of [['asha', 'name-taken'], ['  \n ', 'bad-name']] as const) {
    p.conn.join(name);
    await until(() => p.conn.refusal === why, why);
  }
  p.conn.join('Maximiliana the Great');
  await p.opened();
  assert.equal(p.me.name, 'Maximiliana');
  const first = w.phones[0];
  const id = first.state.you;
  first.dropNetwork();
  await until(() => !w.party.room.players[0].on, 'the drop');
  first.storage.data.clear();
  first.offline = false;
  first.open();
  assert.equal(first.conn.status, 'join');
  await first.join();
  assert.equal(first.state.you, id);
});

inWorld('two pages with one seat: the newest wins and the old one stays quiet', async (w) => {
  await w.add(3);
  const old = w.phones[0].conn;
  const twin = new SimPhone(w, 'twin', 3);
  w.phones.push(twin);
  twin.conn.close();
  twin.storage = w.phones[0].storage;
  twin.open();
  await twin.opened();
  await until(() => old.status === 'replaced', 'the old page to stand down');
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(old.status, 'replaced');
  assert.equal(w.party.room.players.length, 3);
  assert.equal(w.party.room.players[0].on, true);
});

inWorld('starting needs 3 phones, and only the host or the TV can do it', async (w) => {
  await w.add(2);
  await w.startGame('quick-hands');
  assert.equal(w.stage, 'lobby');
  assert.match(w.state.notice!, /3 phones/);
  await w.add(1);
  assert.equal(await w.phones[1].conn.cmd({ c: 'start', game: 'quick-hands' }), false);
  assert.equal(await w.phones[0].conn.cmd({ c: 'start', game: 'quick-hands' }), true);
  assert.equal(w.stage, 'intro');
});

inWorld('the host role moves on after the grace period, not before', async (w) => {
  await w.add(3);
  const host = () => w.state.players.find((p) => p.host)!.name;
  w.phones[0].dropNetwork();
  await w.run(1); w.clock.advance(5000); await w.settle();
  assert.equal(host(), 'Asha');
  w.clock.advance(5500); await w.settle();
  assert.equal(host(), 'Ben');
});

inWorld('pause freezes the clock and blocks taps', async (w) => {
  await w.add(3);
  await w.startGame('low-ink');
  await w.runUntil('draw');
  await w.tv.cmd({ c: 'pause' });
  await w.settle();
  const { remaining, phase } = w.state;
  assert.ok(remaining! > 0);
  assert.equal(await w.phones[0].conn.act({ k: 'done' }), false);
  for (let i = 0; i < 100; i++) { w.clock.advance(3000); await w.settle(); }
  assert.equal(w.state.phase, phase);
  await w.tv.cmd({ c: 'resume' });
  await w.settle();
  assert.equal(w.state.deadline! - w.clock.now(), remaining);
});

inWorld('a tap for a phase that has ended is dropped', async (w) => {
  await w.add(3);
  await w.startGame('low-ink');
  await w.runUntil('draw');
  const conn = w.phones[0].conn as any;
  const stale = w.state.phase - 1;
  const before = JSON.stringify(w.party.room.state(null).view);
  conn.send({ t: 'act', id: 'old', phase: stale, at: 0, a: { k: 'done' } });
  await w.settle();
  assert.equal(JSON.stringify(w.party.room.state(null).view), before);
});

inWorld('a tap made while offline is delivered once on return', async (w) => {
  await w.add(3);
  await w.startGame('low-ink');
  await w.runUntil('draw');
  const p = w.phones[0];
  for (const x of w.phones) { x.planned = w.state.phase; x.plan = []; }
  p.dropNetwork();
  const sent = p.conn.act({ k: 'done' });
  await p.restoreNetwork();
  assert.equal(await sent, true);
});

inWorld('a screen that is receiving a steady stream still says it is there', async (w) => {
  await w.add(3);
  const before = w.tv.pongs;
  // Something arrived just now, and the once-a-second check runs.
  (w.tv as any).lastHeard = w.clock.now();
  (w.tv as any).tick();
  await until(() => w.tv.pongs > before, 'a reply to the ping');
});

inWorld('garbage from a client is ignored', async (w) => {
  await w.add(3);
  await w.startGame('quick-hands');
  const ws = (w.phones[1].conn as any).ws;
  for (const m of ['', '{', 'null', '[]', '{"t":"act"}', '{"t":"act","id":"a","phase":"x","a":{"k":{}}}', '{"t":"cmd","id":"b","cmd":{"c":"kick"}}', '{"t":"hello","role":"tv"}']) ws.send(m);
  await w.finish();
  assert.deepEqual(w.party.room.errors, []);
});

const broken: GameModule = {
  id: 'broken', name: 'Broken', tagline: '', howTo: [], minutes: 1,
  create: (ctx) => ({
    start() { ctx.phase('boom', 1000, () => { throw new Error('boom'); }); },
    action: () => false, view: () => null, onJoin() {}, onLeave() {}, onPresence() {},
  }),
};
inWorld('a game that crashes returns the room to the lobby', async (w) => {
  const log = console.error; console.error = () => {};
  try {
    await w.add(3);
    await w.startGame('broken');
    for (let i = 0; i < 60 && w.stage !== 'lobby'; i++) { w.clock.advance(1000); await w.settle(); }
    assert.equal(w.stage, 'lobby');
    assert.match(w.state.notice!, /hit a problem/);
  } finally { console.error = log; }
}, [broken]);

test('a server restart keeps seats and party points', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'chaos-'));
  let w = await World.open({ dataDir: dir });
  try {
    await w.add(4);
    await w.startGame('quick-hands');
    await w.finish();
    const party = Object.fromEntries(w.state.players.map((p) => [p.name, p.party]));
    const tokens = w.phones.map((p) => p.storage);
    await w.close();
    w = await World.open({ dataDir: dir });
    for (const [i, s] of tokens.entries()) {
      const p = new SimPhone(w, 'n' + i, i);
      w.phones.push(p);
      p.conn.close();
      p.storage = s;
      p.open();
      await p.opened();
    }
    await w.settle();
    assert.deepEqual(Object.fromEntries(w.state.players.map((p) => [p.name, p.party])), party);
  } finally { await w.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('the QR code prefers real Wi-Fi over virtual adapters', () => {
  const ranked = rankAddresses([
    { name: 'vEthernet (WSL (Hyper-V firewall))', ip: '172.28.112.1' },
    { name: 'VirtualBox Host-Only Network', ip: '192.168.56.1' },
    { name: 'Ethernet 3', ip: '169.254.10.2' },
    { name: 'Wi-Fi', ip: '10.0.0.14' },
  ]);
  assert.equal(ranked[0].ip, '10.0.0.14');
});
