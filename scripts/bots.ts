/** Fill empty seats with simple computer players:  npm run bots -- 4  (optionally a port after the count) */
import { WebSocket } from 'ws';
import { Connection } from '../src/client/connection.ts';
import { bots } from '../src/games/bots.ts';

const count = Math.max(1, Math.min(8, Number(process.argv[2]) || 3));
const port = Number(process.argv[3]) || 4400;
const NAMES = ['Biscuit', 'Waffles', 'Pickle', 'Mango', 'Noodle', 'Turnip', 'Pepper', 'Dumpling'];

const make = (role: 'tv' | 'phone') => {
  const data = new Map<string, string>();
  return new Connection({
    url: `ws://127.0.0.1:${port}/ws`, role, socket: WebSocket as any,
    storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) },
  });
};
// Bots look at the TV like everyone else.
const tv = make('tv');
tv.start();

for (const name of NAMES.slice(0, count)) {
  const c = make('phone');
  let done = -1;
  const play = () => {
    const s = c.state;
    if (c.refusal) { console.log(`${name} could not join: ${c.refusal}`); c.refusal = null; return; }
    if (!s || s.paused || s.phase === done || tv.state?.phase !== s.phase) return;
    done = s.phase;
    if (s.stage === 'intro') setTimeout(() => void c.cmd({ c: 'ready' }), 1000 + Math.random() * 2000);
    if (s.stage !== 'game' || !s.view) return;
    for (const m of bots[s.gameId!](s, tv.state, Math.random)) {
      setTimeout(() => { if (c.state?.phase === s.phase) void c.act(m.a); }, m.after);
    }
  };
  c.onChange = play;
  c.start();
  c.join(name);
  setInterval(play, 100);
}
console.log(`${count} bots are joining port ${port}. Press Ctrl+C to remove them from the room.`);
