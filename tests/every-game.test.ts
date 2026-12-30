/** Runs for every registered game. A new game gets all of this by being in the registry. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { games } from '../src/games/server.ts';
import { World } from './sim.ts';

const healthy = (w: World) => assert.deepEqual(w.party.room.errors, [], 'the game threw an error');

// TEST_GAME=<id> runs one game, for quick checks while building it.
for (const g of games.filter((x) => !process.env.TEST_GAME || x.id === process.env.TEST_GAME)) {
  const party = (name: string, fn: (w: World) => Promise<void>, seed = 7) =>
    test(`${g.name}: ${name}`, async () => {
      const w = await World.open({ seed });
      try { await fn(w); healthy(w); } finally { await w.close(); }
    });

  party('8 phones play to the end and are scored', async (w) => {
    await w.add(8);
    const from = w.clock.now();
    await w.startGame(g.id);
    await w.finish();
    const minutes = (w.clock.now() - from) / 60_000;
    assert.ok(minutes < 20, `took ${minutes.toFixed(1)} minutes`);
    const { results } = w.state;
    assert.equal(results!.length, 8);
    assert.ok(results!.some((r) => r.points > 0));
    assert.ok(results!.every((r) => Number.isInteger(r.points) && r.points >= 0));
    assert.equal(results![0].party, 10);
    for (const p of w.phones) assert.equal(p.state.stage, 'results');
  });

  party('3 phones are enough', async (w) => {
    await w.add(3);
    await w.startGame(g.id);
    await w.finish();
    assert.equal(w.state.results!.length, 3);
  });

  party('nobody touches their phone, and it still finishes', async (w) => {
    await w.add(8);
    await w.startGame(g.id);
    for (const p of w.phones) p.planned = Infinity;
    w.check = () => { for (const p of w.phones) p.planned = w.state.phase; };
    await w.finish();
  });

  party('late joins get in and take part', async (w) => {
    await w.add(3);
    await w.startGame(g.id);
    for (let i = 0; i < 5; i++) {
      await w.run(i === 0 ? 2000 : 9000);
      assert.equal(w.stage, i === 0 ? w.stage : 'game', 'the game ended before everyone could join');
      await w.add(1);
      const p = w.phones.at(-1)!;
      assert.ok(p.state.stage === 'intro' || p.state.view, 'a late phone must have something to show');
    }
    await w.finish();
    assert.equal(w.state.results!.length, 8);
    for (const p of w.phones) assert.ok(p.accepted > 0, `${p.name} never got to play`);
  });

  party('dropped connections come back to the same seat', async (w) => {
    await w.add(8);
    const ids = w.phones.map((p) => p.state.you);
    await w.startGame(g.id);
    let i = 0;
    while (w.stage !== 'results') {
      const p = w.phones[i % 8];
      const how = i++ % 3;
      if (how === 0) p.dropNetwork();
      // Half are gone longer than the grace period.
      await w.run(i % 2 ? 1500 : 13_000);
      if (how === 0) await p.restoreNetwork();
      else await p.reload();
      const points = w.party.room.state(null).players.find((x) => x.id === ids[w.phones.indexOf(p)])!.points;
      await w.settle();
      assert.equal(p.me.points, points);
      assert.ok(i < 500);
    }
    assert.deepEqual(w.phones.map((p) => p.state.you), ids);
    assert.equal(w.state.players.length, 8);
  });

  party('locked screens never stall the room', async (w) => {
    await w.add(8);
    await w.startGame(g.id);
    let i = 0;
    while (w.stage !== 'results') {
      const locked = [w.phones[i % 8], w.phones[(i + 3) % 8]];
      for (const p of locked) p.lock();
      await w.run(i % 2 ? 4000 : 20_000);
      if (i % 2 === 0 && w.stage === 'game') {
        for (const p of locked) assert.equal(w.state.players.find((x) => x.name === p.name)!.on, false, 'silence should show as away');
      }
      for (const p of locked) await p.unlock();
      await w.settle();
      for (const p of locked) assert.equal(p.state.phase, w.state.phase, 'an unlocked phone shows the current screen');
      assert.ok(i++ < 500);
    }
  });

  test(`${g.name}: duplicate taps change nothing`, async () => {
    const play = async (duplicate: boolean) => {
      const w = await World.open({ seed: 21 });
      try {
        await w.add(8);
        for (const p of w.phones) p.duplicate = duplicate;
        await w.startGame(g.id);
        await w.finish();
        healthy(w);
        return { scores: w.scores(), time: w.clock.now() };
      } finally { await w.close(); }
    };
    const once = await play(false);
    assert.deepEqual(await play(true), once);
  });

  party('a phone that leaves for good, or is removed, does not break it', async (w) => {
    await w.add(8);
    await w.startGame(g.id);
    await w.run(12_000);
    w.phones[2].dropNetwork();
    await w.tv.cmd({ c: 'kick', player: w.phones[5].state.you! });
    await w.settle();
    assert.equal(w.phones[5].conn.status, 'join');
    await w.finish();
    assert.equal(w.state.results!.length, 7);
  });

  party('everyone vanishes, the game pauses, then carries on', async (w) => {
    await w.add(4);
    await w.startGame(g.id);
    await w.run(9000);
    assert.equal(w.stage, 'game');
    for (const p of w.phones) p.dropNetwork();
    await w.run(60_000);
    assert.equal(w.state.paused, 'empty');
    const { phase, remaining } = w.state;
    await w.run(600_000);
    assert.equal(w.state.phase, phase);
    assert.equal(w.state.remaining, remaining);
    for (const p of w.phones) await p.restoreNetwork();
    await w.settle();
    assert.equal(w.state.paused, null);
    await w.finish();
  });

  party('skipping through every phase works', async (w) => {
    await w.add(5);
    await w.startGame(g.id);
    for (let i = 0; w.stage !== 'results'; i++) {
      assert.ok(i < 300);
      await w.tv.cmd({ c: 'skip' });
      await w.settle();
    }
  });
}
