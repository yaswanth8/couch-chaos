import { WebSocket } from 'ws';
import { Connection } from '../src/client/connection.ts';
import { ManualClock } from '../src/server/clock.ts';
import type { GameModule } from '../src/server/game.ts';
import { startParty, type Party } from '../src/server/server.ts';
import { games as allGames } from '../src/games/server.ts';
import { bots } from '../src/games/bots.ts';
import { makeRng, type Rng } from '../src/shared/rng.ts';
import type { RoomState } from '../src/shared/protocol.ts';

const NAMES = ['Asha', 'Ben', 'Chloé', 'Dev', 'Esi', 'Farid', 'Grace', 'Hugo', 'Ines', 'Jo'];
const tick = () => new Promise<void>((r) => setImmediate(r));

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

/** A phone running the real browser connection code against the real server. */
export class SimPhone {
  storage = new MemoryStorage();
  conn!: Connection;
  /** Screen locked: the socket stays open, but no code runs. */
  frozen = false;
  offline = false;
  duplicate = false;
  acted = 0;
  accepted = 0;
  plan: { at: number; a: unknown; phase: number }[] = [];
  planned = -1;
  rng: Rng;

  constructor(private world: World, readonly name: string, seed: number) {
    this.rng = makeRng(seed);
    this.open();
  }
  open() {
    this.conn = new Connection({
      url: `ws://127.0.0.1:${this.world.party.port}/ws`, role: 'phone', socket: WebSocket as any,
      storage: this.storage, now: () => this.world.clock.now(), autoPing: false, retryMs: 5,
    });
    this.conn.start();
  }
  get state(): RoomState { return this.conn.state!; }
  get me() { return this.state.players.find((p) => p.id === this.state.you)!; }
  get live() { return !this.frozen && !this.offline && this.conn.status === 'open'; }

  async join() { this.conn.join(this.name); await this.opened(); }
  async opened() {
    await until(() => this.conn.status === 'open' && !!this.conn.state, `${this.name} to connect`);
  }
  act(a: unknown) {
    this.acted++;
    const conn = this.conn as any;
    void this.conn.act(a).then((ok) => { if (ok) this.accepted++; });
    if (this.duplicate) {
      // The same message again (a resend), then the same tap as a new message (a real double tap).
      const last = [...conn.pending.values()].at(-1).m;
      conn.send(last);
      void this.conn.act(a);
      conn.send(last);
    }
  }
  /** The network vanishes. The server hears nothing more. */
  dropNetwork() {
    this.offline = true;
    const conn = this.conn as any;
    const ws = conn.ws;
    conn.closed = true;
    conn.detach();
    ws?.terminate?.();
  }
  /** Back online, as a page that kept running. */
  async restoreNetwork() {
    this.offline = false;
    (this.conn as any).closed = false;
    (this.conn as any).connect();
    await this.opened();
  }
  /** Close the tab and open the page again. Only storage survives. */
  async reload() {
    this.conn.close();
    this.offline = false;
    this.frozen = false;
    this.open();
    await this.opened();
  }
  /** Lock the screen. The socket stays open, but the page can't send, and can't reconnect. */
  lock() {
    this.frozen = true;
    (this.conn as any).closed = true;
  }
  async unlock() {
    this.frozen = false;
    const conn = this.conn as any;
    conn.closed = false;
    conn.asleep = true;
    this.conn.wake();
    await this.opened();
  }
}

export async function until(ok: () => boolean, what: string) {
  const end = Date.now() + 5000;
  while (!ok()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await tick();
  }
}

export interface WorldOptions { seed?: number; games?: GameModule[]; dataDir?: string }

export class World {
  clock = new ManualClock();
  party!: Party;
  tv!: Connection;
  phones: SimPhone[] = [];
  phasesSeen = new Set<string>();
  /** Runs after every step, to check something that must always hold. */
  check: (() => void) | null = null;
  private constructor() {}

  static async open(o: WorldOptions = {}) {
    const w = new World();
    w.party = await startParty({
      games: o.games ?? allGames, clock: w.clock, seed: o.seed ?? 1, dataDir: o.dataDir ?? null,
      addresses: () => [{ ip: '192.168.1.20', label: 'Wi-Fi' }],
    });
    w.tv = new Connection({
      url: `ws://127.0.0.1:${w.party.port}/ws`, role: 'tv', socket: WebSocket as any,
      storage: new MemoryStorage(), now: () => w.clock.now(), autoPing: false, retryMs: 5,
    });
    w.tv.start();
    await until(() => !!w.tv.state, 'the TV');
    return w;
  }
  async close() {
    for (const p of this.phones) p.conn.close();
    this.tv.close();
    await this.party.close();
  }
  get state() { return this.tv.state!; }
  get stage() { return this.party.room.stage; }

  async add(n: number) {
    for (let i = 0; i < n; i++) {
      const p = new SimPhone(this, NAMES[this.phones.length], 100 + this.phones.length);
      this.phones.push(p);
      await p.join();
    }
    await this.settle();
  }

  /** Wait until every live client has seen everything the server has sent. */
  async settle() {
    this.party.flush();
    const live = [this.tv, ...this.phones.filter((p) => p.live).map((p) => p.conn)];
    for (let round = 0; round < 2; round++) {
      const before = live.map((c) => c.pongs);
      for (const c of live) c.ping();
      await until(() => live.every((c, i) => c.pongs > before[i] || c.status !== 'open'), 'everyone to catch up');
      this.party.flush();
    }
  }

  private planBots() {
    const s = this.state;
    if (s.stage === 'intro') {
      for (const p of this.phones) if (p.live && !s.ready.includes(p.state.you!)) void p.conn.cmd({ c: 'ready' });
      return;
    }
    if (s.stage !== 'game' || s.paused) return;
    this.phasesSeen.add(s.phaseName);
    for (const p of this.phones) {
      if (!p.live || p.state.phase !== s.phase || p.planned === s.phase) continue;
      p.planned = s.phase;
      p.plan = bots[s.gameId!](p.state, s, p.rng)
        .map((m) => ({ a: m.a, phase: s.phase, at: this.clock.now() + Math.round(m.after / 10) * 10 }));
    }
  }

  /** Move time on, with every live phone playing. */
  async run(ms: number) {
    const end = this.clock.now() + ms;
    while (this.clock.now() < end) {
      this.planBots();
      const now = this.clock.now();
      const due = this.phones.filter((p) => p.live).flatMap((p) => p.plan.map((m) => m.at)).filter((t) => t > now);
      const next = this.clock.next();
      const target = Math.min(end, now + 1000, ...due, next === null ? Infinity : now + Math.max(1, next));
      this.clock.advance(target - now);
      for (const p of this.phones) {
        if (!p.live) continue;
        const ready = p.plan.filter((m) => m.at <= target);
        p.plan = p.plan.filter((m) => m.at > target);
        for (const m of ready) if (m.phase === p.state.phase) p.act(m.a);
      }
      await this.settle();
      this.check?.();
      if (this.stage === 'results' || this.stage === 'lobby') return;
    }
  }

  async startGame(id: string) {
    await this.tv.cmd({ c: 'start', game: id });
    await this.settle();
  }

  /** Play until the results screen. */
  async finish(limitMs = 40 * 60_000) {
    const end = this.clock.now() + limitMs;
    while (this.stage !== 'results') {
      if (this.clock.now() >= end) throw new Error(`Stuck in ${this.stage}/${this.state.phaseName}`);
      if (this.stage === 'lobby') throw new Error(`Fell back to the lobby: ${this.state.notice}`);
      await this.run(5000);
    }
    await this.settle();
  }
  async runUntil(phase: string, limitMs = 10 * 60_000) {
    const end = this.clock.now() + limitMs;
    while (this.state.phaseName !== phase) {
      if (this.clock.now() >= end || this.stage === 'results') throw new Error(`Never reached ${phase}`);
      await this.run(200);
    }
  }
  scores() { return Object.fromEntries(this.state.players.map((p) => [p.name, p.points])); }
}
