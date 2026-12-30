import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Rng } from '../shared/rng.ts';
import { shuffle } from '../shared/rng.ts';

/** Small JSON files. With no directory (tests) everything stays in memory. */
export class Store {
  constructor(private dir: string | null) {
    if (dir) mkdirSync(dir, { recursive: true });
  }
  read<T>(name: string, fallback: T): T {
    if (!this.dir) return fallback;
    try { return JSON.parse(readFileSync(join(this.dir, name), 'utf8')) as T; } catch { return fallback; }
  }
  write(name: string, value: unknown) {
    if (!this.dir) return;
    const file = join(this.dir, name);
    const text = JSON.stringify(value);
    try {
      writeFileSync(file + '.tmp', text);
      renameSync(file + '.tmp', file);
    } catch {
      // Windows antivirus can briefly lock the target. Writing in place still saves it.
      try { writeFileSync(file, text); } catch (e) { console.error(`Could not save ${name}:`, e); }
    }
  }
}

/** Remembers which content has been used, across nights. */
export class History {
  private used: Record<string, Record<string, number>>;
  private seq: number;
  constructor(private store: Store) {
    const saved = store.read<{ seq: number; used: Record<string, Record<string, number>> }>('history.json', { seq: 0, used: {} });
    this.used = saved.used ?? {};
    this.seq = saved.seq ?? 0;
  }
  /** 0 when never used. A higher number means used more recently. */
  lastUsed(pool: string, id: string) { return this.used[pool]?.[id] ?? 0; }
  mark(pool: string, ids: string[]) {
    const p = (this.used[pool] ??= {});
    for (const id of ids) p[id] = ++this.seq;
    this.store.write('history.json', { seq: this.seq, used: this.used });
  }
  /** Unused items first in random order, then the least recently used. */
  pick<T extends { id: string }>(pool: string, items: readonly T[], n: number, rng: Rng): T[] {
    const out = shuffle(rng, items)
      .sort((a, b) => this.lastUsed(pool, a.id) - this.lastUsed(pool, b.id))
      .slice(0, n);
    this.mark(pool, out.map((i) => i.id));
    return out;
  }
}
