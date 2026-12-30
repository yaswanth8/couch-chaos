import type { ComponentChildren, ComponentType } from 'preact';
import { useEffect, useReducer, useState } from 'preact/hooks';
import type { PublicPlayer, RoomState } from '../shared/protocol.ts';
import { Connection } from './connection.ts';

export type PhoneScreen = ComponentType<{ s: RoomState; me: PublicPlayer; act: (a: unknown) => Promise<boolean>; conn: Connection }>;
export type TvScreen = ComponentType<{ s: RoomState; conn: Connection }>;

/** One connection per page, redrawing on every change. */
export function useConnection(role: 'tv' | 'phone'): Connection {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [conn] = useState(() => new Connection({
    url: `ws://${location.host}/ws`, role, socket: WebSocket as any, storage: safeStorage(),
  }));
  useEffect(() => {
    conn.onChange = () => redraw(0);
    conn.start();
    redraw(0);
    if (role === 'phone') {
      const seen = () => (document.hidden ? conn.sleep() : conn.wake());
      document.addEventListener('visibilitychange', seen);
      // iPhones can restore a frozen page without a visibility change.
      addEventListener('pageshow', (e) => { if (e.persisted) { conn.sleep(); conn.wake(); } });
      addEventListener('pagehide', () => conn.sleep());
      addEventListener('online', () => { conn.sleep(); conn.wake(); });
    }
  }, []);
  return conn;
}

function safeStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  try { localStorage.getItem('x'); return localStorage; } catch {
    return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  }
}

// --- cushions: every player is one ---

const CLOTH = ['#e8344e', '#2f7de1', '#ffd43b', '#1fa971', '#ff8fc4', '#ff7a1a', '#19b5c9', '#fff7ea'];
const TRIM = ['#ff8d9c', '#9cc6ff', '#f59f00', '#8fe3bd', '#d6418b', '#ffd0a3', '#0b6f7e', '#b9a4c9'];
const PATTERN = [
  <path d="M0 5h20M0 15h20" stroke-width="4" />,
  <path d="M5 0v20M15 0v20" stroke-width="3" />,
  <path d="M5 5h.1M15 15h.1" stroke-width="6" stroke-linecap="round" />,
  <path d="M0 0L20 20M-5 15L5 25M15 -5L25 5" stroke-width="4" />,
  <path d="M0 5L5 10L10 5L15 10L20 5M0 15L5 20L10 15L15 20L20 15" stroke-width="2.5" />,
  <path d="M10 5v10M5 10h10" stroke-width="3" />,
  <path d="M10 0L20 10L10 20L0 10Z" stroke-width="2.5" />,
  <path d="M0 0h10v10H0zM10 10h10v10H10z" stroke="none" fill="currentColor" />,
];
const PILLOW = 'M7 9Q50 17 93 9Q86 50 93 91Q50 83 7 91Q14 50 7 9Z';

const initial = (name: string) => {
  const Seg = (Intl as any).Segmenter;
  return Seg ? [...new Seg().segment(name)][0]?.segment ?? '' : Array.from(name)[0] ?? '';
};

export function Cushion({ p, size, faded, named }: { p: PublicPlayer; size: string; faded?: boolean; named?: boolean }) {
  const id = `cloth${p.seat}`;
  return (
    <span class={`cushion ${faded ?? !p.on ? 'faded' : ''}`} style={{ '--size': size } as any}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <pattern id={id} width="20" height="20" patternUnits="userSpaceOnUse" style={{ color: TRIM[p.seat] }} stroke="currentColor" fill="none">
            {PATTERN[p.seat]}
          </pattern>
        </defs>
        <path d={PILLOW} fill={CLOTH[p.seat]} stroke={CLOTH[p.seat]} stroke-width="9" stroke-linejoin="round" />
        <path d={PILLOW} fill={`url(#${id})`} stroke={TRIM[p.seat]} stroke-width="3" stroke-linejoin="round" />
        <circle cx="50" cy="50" r="24" fill={CLOTH[p.seat]} />
        <text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-size="32">{initial(p.name).toUpperCase()}</text>
      </svg>
      {named && <span class="cushion-name">{p.name}</span>}
    </span>
  );
}

export const who = (s: RoomState, id: string) => s.players.find((p) => p.id === id);

/** A row of players, each with an optional mark for "has acted". */
export function Crew({ s, ids, done, size = '6rem', children }: {
  s: RoomState; ids: string[]; done?: string[]; size?: string; children?: (p: PublicPlayer) => ComponentChildren;
}) {
  return (
    <div class="crew">
      {ids.map((id) => who(s, id)).filter((p): p is PublicPlayer => !!p).map((p) => (
        <div key={p.id} class={`crew-one ${done?.includes(p.id) ? 'did' : ''}`}>
          <Cushion p={p} size={size} named />
          {done?.includes(p.id) && <Tick />}
          {children?.(p)}
        </div>
      ))}
    </div>
  );
}

const Tick = () => (
  <svg class="tick" viewBox="0 0 24 24" aria-label="done"><circle cx="12" cy="12" r="12" /><path d="M6.5 12.5l3.7 3.7L17.5 8.5" /></svg>
);

/** Seconds left. Uses the server's clock, so every screen agrees. */
export function Timer({ s, conn }: { s: RoomState; conn: Connection }) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const t = setInterval(() => tick(0), 200);
    return () => clearInterval(t);
  }, []);
  const ms = s.paused ? s.remaining : s.deadline === null ? null : Math.max(0, s.deadline - conn.serverNow());
  if (ms === null || !s.duration) return null;
  const left = Math.ceil(ms / 1000);
  return (
    <div class={`timer ${left <= 5 ? 'low' : ''}`} role="timer">
      <span class="timer-bar" style={{ transform: `scaleX(${Math.min(1, ms / s.duration)})` }} />
      <span class="timer-num">{left}</span>
    </div>
  );
}

export const fmt = (n: number, year: boolean) => (year ? String(n) : n.toLocaleString('en-US'));

/** A sentence with its number dropped in. */
export function Claim({ text, n, year }: { text: string; n: number | null; year: boolean }) {
  const [a, b] = text.split('{}');
  return <>{a}<strong class="num">{n === null ? '?' : fmt(n, year)}</strong>{b}</>;
}

export const plus = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
export const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;
export const buzz = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
