import { useEffect, useReducer, useRef } from 'preact/hooks';
import type { Connection } from '../../client/connection.ts';
import type { RoomState } from '../../shared/protocol.ts';
import { SLIP, wordMs, worth } from './rules.ts';
import type { KabaddiView } from './server.ts';

/** Milliseconds into this raid by the server's clock, redrawing as it runs. Zero outside a raid. */
export function useRaidMs(s: RoomState, conn: Connection): number {
  const v = s.view as KabaddiView;
  const on = v.phase === 'raid' && v.stop === null;
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => redraw(0), 100);
    return () => clearInterval(t);
  }, [on]);
  if (v.phase !== 'raid') return 0;
  if (v.stop !== null) return v.stop;
  if (s.paused) return Math.max(0, (s.duration ?? 0) - (s.remaining ?? 0));
  return s.deadline === null ? 0 : Math.max(0, conn.serverNow() - (s.deadline - (s.duration ?? 0)));
}

export const potNow = (v: KabaddiView, ms: number) => (worth(v.breath, ms) + SLIP * v.slips) * (v.double ? 2 : 1);

/** The chant falls apart as the air goes. */
const WORDS = ['kabaddi', 'kabaddiii', 'ka…baddi'];
export const STRAIN = ['Breathing easy', 'Getting tired', 'Running out of air'];

/** Every word so far. A word keeps the shape it was said in. */
export function useChant(v: KabaddiView, ms: number): string[] {
  const said = useRef<{ raid: number; words: string[] }>({ raid: 0, words: [] });
  if (said.current.raid !== v.raid || v.phase === 'ready') said.current = { raid: v.raid, words: [] };
  const { words } = said.current;
  if (v.phase === 'raid') while (words.length < 1 + Math.floor(ms / wordMs(v.breath))) words.push(WORDS[v.strain]);
  return words;
}
