import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import QRCode from 'qrcode';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Assets } from './bundle.ts';
import { realClock, type Clock } from './clock.ts';
import type { GameModule } from './game.ts';
import { lanAddresses, type Address } from './lan.ts';
import { Room } from './room.ts';
import { Store } from './store.ts';
import { makeRng } from '../shared/rng.ts';
import type { ClientMessage, ServerMessage } from '../shared/protocol.ts';

export const SILENT_MS = 6_000;

export interface PartyOptions {
  games: GameModule[];
  port?: number;
  clock?: Clock;
  seed?: number;
  dataDir?: string | null;
  assets?: Assets;
  addresses?: () => Address[];
}

interface Conn {
  ws: WebSocket;
  role: 'tv' | 'phone' | null;
  playerId: string | null;
  heard: number;
  sent: string;
}

export interface Party { room: Room; port: number; close(): Promise<void>; flush(): void; joinUrl(): string }

export async function startParty(o: PartyOptions): Promise<Party> {
  const clock = o.clock ?? realClock;
  const conns = new Set<Conn>();
  let flushTimer: ReturnType<typeof setTimeout> | null = null;

  const send = (c: Conn, m: ServerMessage) => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); };

  const flush = () => {
    if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
    for (const c of conns) {
      if (!c.role) continue;
      const text = JSON.stringify({ t: 'state', s: room.state(c.playerId) } satisfies ServerMessage);
      if (text === c.sent) continue;
      c.sent = text;
      if (c.ws.readyState === 1) c.ws.send(text);
    }
  };
  const changed = () => { flushTimer ??= setTimeout(flush, 15); };

  const room = new Room({
    clock, games: o.games, rng: makeRng(o.seed ?? (Math.random() * 2 ** 32)), store: new Store(o.dataDir ?? null),
    onChange: changed,
    onKick: (id) => {
      for (const c of [...conns]) if (c.playerId === id) {
        send(c, { t: 'refused', reason: 'kicked' });
        conns.delete(c);
        c.ws.close();
      }
    },
  });

  const http: Server = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0].replace(/(.)\/$/, '$1');
    const asset = o.assets?.get(path);
    if (!asset || (req.method !== 'GET' && req.method !== 'HEAD')) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
      return;
    }
    res.writeHead(200, {
      'content-type': asset.type,
      'cache-control': path.startsWith('/fonts/') ? 'public, max-age=604800' : 'no-store',
    }).end(req.method === 'HEAD' ? undefined : asset.body);
  });

  const drop = (c: Conn) => {
    if (!conns.delete(c)) return;
    if (c.playerId) room.setOn(c.playerId, false);
  };

  const handle = (c: Conn, m: ClientMessage) => {
    c.heard = clock.now();
    switch (m.t) {
      case 'hello': {
        if (c.role) return;
        if (m.role === 'tv') {
          c.role = 'tv';
          send(c, { t: 'welcome', token: null, you: null, now: clock.now() });
          flush();
          return;
        }
        const p = room.admit(str(m.token), str(m.name));
        if (typeof p === 'string') {
          send(c, { t: 'refused', reason: p });
          return;
        }
        // Newest page wins. The older one is told, so the two don't fight over the seat.
        for (const old of [...conns]) if (old !== c && old.playerId === p.id) {
          send(old, { t: 'replaced' });
          conns.delete(old);
          old.ws.close();
        }
        c.role = 'phone';
        c.playerId = p.id;
        send(c, { t: 'welcome', token: p.token, you: p.id, now: clock.now() });
        room.setOn(p.id, true);
        changed();
        flush();
        return;
      }
      case 'ping':
        // A ping from a page that said it was away means it is back.
        if (c.playerId) room.setOn(c.playerId, true);
        if (flushTimer) flush();
        send(c, { t: 'pong', c: Number(m.c), now: clock.now() });
        return;
      case 'away':
        if (c.playerId) room.setOn(c.playerId, false);
        return;
      case 'act':
        if (!c.playerId || typeof m.id !== 'string') return;
        send(c, { t: 'ack', id: m.id, ok: room.act(c.playerId, m.id, Number(m.phase), Number(m.at) || 0, m.a) });
        return;
      case 'cmd':
        if (!c.role || typeof m.id !== 'string' || !m.cmd) return;
        send(c, { t: 'ack', id: m.id, ok: room.command(c.playerId, m.id, m.cmd) });
    }
  };

  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 64 * 1024 });
  wss.on('error', () => { /* reported by the http server */ });
  wss.on('connection', (ws) => {
    const c: Conn = { ws, role: null, playerId: null, heard: clock.now(), sent: '' };
    conns.add(c);
    ws.on('message', (data) => {
      if (!conns.has(c)) return;
      let m: ClientMessage;
      try { m = JSON.parse(String(data)); } catch { return; }
      if (m && typeof m === 'object') handle(c, m);
    });
    ws.on('close', () => drop(c));
    ws.on('error', () => drop(c));
  });

  // A locked phone keeps its socket open but goes silent.
  let stopSweep = () => {};
  const sweep = () => {
    for (const c of [...conns]) if (clock.now() - c.heard > SILENT_MS) { drop(c); c.ws.terminate(); }
    stopSweep = clock.after(1000, sweep);
  };
  sweep();

  const port = await listen(http, o.port ?? 0);

  const setAddress = async (url: string) => {
    const list = (o.addresses ?? lanAddresses)();
    const addresses = (list.length ? list : [{ ip: 'localhost', label: 'this computer only' }])
      .map((a) => ({ url: `http://${a.ip}:${port}`, label: a.label }));
    const use = addresses.find((a) => a.url === url)?.url ?? addresses[0].url;
    const qr = await QRCode.toString(use, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
    room.join = { url: use, qr, addresses };
    changed();
  };
  await setAddress('');
  room.onAddress = (url) => void setAddress(url);
  // Follow the laptop when it moves to another network.
  let stopWatch = () => {};
  const watch = () => {
    const key = JSON.stringify((o.addresses ?? lanAddresses)().map((a) => a.ip));
    if (key !== lastKey) { lastKey = key; void setAddress(room.join!.url); }
    stopWatch = clock.after(5000, watch);
  };
  let lastKey = JSON.stringify((o.addresses ?? lanAddresses)().map((a) => a.ip));
  stopWatch = clock.after(5000, watch);

  return {
    room, port, flush,
    joinUrl: () => room.join!.url,
    async close() {
      stopSweep(); stopWatch();
      if (flushTimer) clearTimeout(flushTimer);
      for (const c of wss.clients) c.terminate();
      wss.close();
      http.closeAllConnections();
      await new Promise((r) => http.close(r));
    },
  };
}

const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 100) : undefined);

/** Use the port asked for, or the next free one. */
function listen(http: Server, first: number): Promise<number> {
  return new Promise((resolve, reject) => {
    let port = first;
    http.on('error', (e: NodeJS.ErrnoException) => {
      if (e.code === 'EADDRINUSE' && first && port < first + 10) http.listen(++port, '0.0.0.0');
      else reject(e);
    });
    http.on('listening', () => resolve((http.address() as AddressInfo).port));
    http.listen(port, '0.0.0.0');
  });
}
