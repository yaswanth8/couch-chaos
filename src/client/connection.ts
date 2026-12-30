import type { ClientMessage, Command, RefuseReason, RoomState, ServerMessage } from '../shared/protocol.ts';

/** The parts of WebSocket this needs, so tests can pass the one from `ws`. */
interface Socket {
  readyState: number;
  onopen: any; onmessage: any; onclose: any; onerror: any;
  send(s: string): void;
  close(): void;
}

export interface ConnectionOptions {
  url: string;
  role: 'tv' | 'phone';
  socket: new (url: string) => Socket;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  now?: () => number;
  /** Tests send pings by hand. */
  autoPing?: boolean;
  retryMs?: number;
}

export type Status = 'join' | 'connecting' | 'open' | 'lost' | 'replaced';

type Pending = { m: Extract<ClientMessage, { t: 'act' | 'cmd' }>; done: (ok: boolean) => void; sentAt: number };

const TOKEN = 'couch-chaos-token';
const NAME = 'couch-chaos-name';

/** Keeps one seat connected. Used by the phone page, the TV page and the simulated phones in the tests. */
export class Connection {
  status: Status;
  state: RoomState | null = null;
  refusal: RefuseReason | null = null;
  onChange: () => void = () => {};
  private ws: Socket | null = null;
  private welcomed = false;
  private name: string | undefined;
  private pending = new Map<string, Pending>();
  private seq = 0;
  private readonly prefix = Math.random().toString(36).slice(2, 10);
  private samples: { rtt: number; offset: number }[] = [];
  private tries = 0;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private beat: ReturnType<typeof setInterval> | null = null;
  private lastHeard = 0;
  private asleep = false;
  private closed = false;

  constructor(private o: ConnectionOptions) {
    this.status = o.role === 'tv' || this.read(TOKEN) ? 'connecting' : 'join';
  }

  private now() { return (this.o.now ?? Date.now)(); }
  private read(k: string) { try { return this.o.storage.getItem(k); } catch { return null; } }
  private write(k: string, v: string | null) {
    // Private browsing can refuse storage. The seat then lasts until the page closes, and the name gets it back.
    try { v === null ? this.o.storage.removeItem(k) : this.o.storage.setItem(k, v); } catch { /* keep going */ }
    if (k === TOKEN) this.token = v;
  }
  private token: string | null = null;
  /** Replies to ping, counted so tests can wait for the server to catch up. */
  pongs = 0;

  start() {
    this.token = this.read(TOKEN);
    if (this.o.autoPing !== false) {
      this.beat = setInterval(() => this.tick(), 1000);
    }
    if (this.status === 'connecting') this.connect();
  }

  savedName() { return this.read(NAME) ?? ''; }

  join(name: string) {
    this.name = name;
    this.refusal = null;
    this.write(NAME, name);
    this.setStatus('connecting');
    this.connect();
  }

  /** Current server time, as best this page can tell. */
  serverNow() { return this.now() + this.offset(); }
  private offset() {
    if (!this.samples.length) return 0;
    return this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a)).offset;
  }

  /** Resolves true when the server applied it. Survives reconnects. */
  act(a: unknown): Promise<boolean> {
    return this.queue({ t: 'act', id: this.nextId(), phase: this.state?.phase ?? -1, at: this.serverNow(), a });
  }
  cmd(cmd: Command): Promise<boolean> { return this.queue({ t: 'cmd', id: this.nextId(), cmd }); }
  private nextId() { return `${this.prefix}${++this.seq}`; }
  private queue(m: Pending['m']) {
    return new Promise<boolean>((done) => {
      this.pending.set(m.id, { m, done, sentAt: this.now() });
      if (this.welcomed) this.send(m);
    });
  }

  ping() { this.send({ t: 'ping', c: this.now() }); }

  /** The page was hidden or the phone locked. */
  sleep() {
    this.asleep = true;
    this.send({ t: 'away' });
  }
  /** Visible again. The old socket may be dead without knowing it, so always make a new one. */
  wake() {
    if (!this.asleep) return;
    this.asleep = false;
    if (this.status === 'open' || this.status === 'lost' || this.status === 'connecting') this.connect();
  }

  /** "Use this one" on a page that was replaced. */
  reclaim() { this.setStatus('connecting'); this.connect(); }

  close() {
    this.closed = true;
    if (this.beat) clearInterval(this.beat);
    if (this.retry) clearTimeout(this.retry);
    this.detach();
  }

  /** For tests: the network vanishes without a goodbye. */
  cut() { this.lost(); }

  private setStatus(s: Status) { this.status = s; this.onChange(); }

  private send(m: ClientMessage) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
  }

  private tick() {
    if (this.asleep || !this.ws) return;
    const quiet = this.now() - this.lastHeard;
    if (quiet > 5000) { this.lost(); return; }
    if (!this.welcomed) return;
    // Always, even when messages are streaming in: the server only knows we are here by what we send.
    this.ping();
    for (const p of this.pending.values()) {
      if (this.now() - p.sentAt > 1500) { p.sentAt = this.now(); this.send(p.m); }
    }
  }

  private detach() {
    const ws = this.ws;
    this.ws = null;
    this.welcomed = false;
    if (!ws) return;
    ws.onopen = ws.onmessage = ws.onclose = null;
    ws.onerror = () => {};
    try { ws.close(); } catch { /* already gone */ }
  }

  private connect() {
    if (this.closed) return;
    if (this.retry) { clearTimeout(this.retry); this.retry = null; }
    this.detach();
    this.lastHeard = this.now();
    let ws: Socket;
    try { ws = new this.o.socket(this.o.url); } catch { this.lost(); return; }
    this.ws = ws;
    ws.onopen = () => {
      this.send(this.o.role === 'tv' ? { t: 'hello', role: 'tv' }
        : { t: 'hello', role: 'phone', token: this.token ?? undefined, name: this.name });
    };
    ws.onmessage = (e: { data: unknown }) => {
      this.lastHeard = this.now();
      this.receive(JSON.parse(String(e.data)) as ServerMessage);
    };
    ws.onclose = () => this.lost();
    ws.onerror = () => {};
  }

  private lost() {
    if (this.closed || this.status === 'replaced' || this.status === 'join') return;
    this.detach();
    this.setStatus('lost');
    const base = this.o.retryMs ?? 300;
    const wait = Math.min(base * 2 ** this.tries++, base * 6);
    if (this.retry) clearTimeout(this.retry);
    this.retry = setTimeout(() => this.connect(), wait);
  }

  private receive(m: ServerMessage) {
    switch (m.t) {
      case 'welcome':
        this.welcomed = true;
        this.tries = 0;
        this.refusal = null;
        if (m.token) this.write(TOKEN, m.token);
        this.samples = [{ rtt: 9999, offset: m.now - this.now() }];
        this.ping();
        for (const p of this.pending.values()) { p.sentAt = this.now(); this.send(p.m); }
        this.setStatus('open');
        return;
      case 'state':
        this.state = m.s;
        this.onChange();
        return;
      case 'ack': {
        const p = this.pending.get(m.id);
        this.pending.delete(m.id);
        p?.done(m.ok);
        return;
      }
      case 'pong': {
        this.pongs++;
        const rtt = this.now() - m.c;
        this.samples.push({ rtt, offset: m.now - (m.c + rtt / 2) });
        if (this.samples.length > 10) this.samples.shift();
        return;
      }
      case 'refused':
        this.refusal = m.reason;
        this.write(TOKEN, null);
        this.name = undefined;
        this.state = null;
        for (const p of this.pending.values()) p.done(false);
        this.pending.clear();
        this.status = 'join';
        this.detach();
        this.onChange();
        return;
      case 'replaced':
        this.status = 'replaced';
        this.detach();
        this.onChange();
    }
  }
}
