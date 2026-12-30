import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { World } from './sim.ts';

/**
 * Plays a game on 10 nights with 8 players, restarting the server between nights.
 * No item from the history pool may come back. `perPlay` is how many items one play uses.
 */
export function tenSessions(id: string, pool: string, perPlay: number) {
  test(`${id}: 10 sessions with 8 players and a restart between each, no repeats`, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'chaos-'));
    try {
      const seen = new Set<string>();
      for (let night = 0; night < 10; night++) {
        const w = await World.open({ seed: 1000 + night, dataDir: dir });
        try {
          await w.add(8);
          const { history } = w.party.room;
          const mark = history.mark.bind(history);
          history.mark = (p, ids) => {
            if (p === pool) for (const x of ids) {
              assert.ok(!seen.has(x), `night ${night + 1} repeated ${x}`);
              seen.add(x);
            }
            mark(p, ids);
          };
          await w.startGame(id);
          await w.finish();
          assert.deepEqual(w.party.room.errors, []);
        } finally { await w.close(); }
        rmSync(join(dir, 'room.json'));
      }
      assert.equal(seen.size, perPlay * 10);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
}
