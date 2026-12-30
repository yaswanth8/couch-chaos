import { useEffect } from 'preact/hooks';
import { buzz, Cushion, plus, Timer, who, type PhoneScreen } from '../../client/ui.tsx';
import type { RoomState } from '../../shared/protocol.ts';
import { Arrow, Sign, WholeTown } from './art.tsx';
import type { BackseatView, Happened } from './server.ts';
import type { Dir } from './town.ts';
import './style.css';

const LABEL: Record<Dir, string> = { up: 'Up', left: 'Left', right: 'Right', down: 'Down' };
const ROWS: Dir[][] = [['up'], ['left', 'right'], ['down']];

export const BackseatDriverPhone: PhoneScreen = ({ s, me, act, conn }) => {
  const v = s.view as BackseatView;
  const boss = who(s, v.navigator)?.name ?? 'The navigator';
  if (v.phase === 'reveal') return <Reveal v={v} id={me.id} boss={boss} />;
  if (v.map) return <Navigator s={s} v={v} timer={<Timer s={s} conn={conn} />} />;
  if (!v.mine.length) {
    return <main class="center"><h1>Hop in</h1><p>You’ll get a direction in a moment.</p><Timer s={s} conn={conn} /></main>;
  }
  const waiting = v.phase === 'brief';
  return (
    <main class="bd-drive">
      <p class="bd-say" aria-live="polite">
        {waiting ? `${boss} has the map. You steer:` : v.last?.by === me.id ? mine(v.last) : v.lost ? 'No navigator! The map is on the TV.' : `Listen to ${boss}`}
      </p>
      <Pads v={v} id={me.id} waiting={waiting} act={act} />
      <Timer s={s} conn={conn} />
    </main>
  );
};

const mine = (h: Happened) => ({
  move: 'Good driving', bump: 'Bump! That’s a building.', parcel: `Parcel! ${plus(h.gained)}`, hole: `Pothole! ${plus(h.gained)}`, home: 'You drove us home!',
})[h.what];

function Pads({ v, id, waiting, act }: { v: BackseatView; id: string; waiting: boolean; act: (a: unknown) => Promise<boolean> }) {
  const { last } = v;
  useEffect(() => {
    if (last?.by === id && last.what !== 'move') buzz(last.what === 'parcel' || last.what === 'home' ? [20, 40, 20] : 70);
  }, [last?.step]);
  const go = (d: Dir) => { if (!waiting) { buzz(12); void act({ k: 'go', d, step: v.step }); } };
  return (
    <div class={`bd-pads ${v.mine.length === 1 ? 'one' : ''}`}>
      {ROWS.map((row) => row.filter((d) => v.mine.includes(d))).filter((row) => row.length).map((row) => (
        <div key={row[0]} class="bd-row">
          {row.map((d) => (
            // On the way down, because every moment counts. A click with no pointer comes from a keyboard.
            <button key={d} class="bd-pad" data-d={d} aria-disabled={waiting} onPointerDown={() => go(d)} onClick={(e) => { if (!e.detail) go(d); }}>
              {last?.by === id && last.d === d && <i key={last.step} class={`bd-flash ${last.what}`} />}
              <Arrow d={d} />
              <b>{LABEL[d]}</b>
              {v.covering.includes(d) && <span>Yours for now</span>}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function Navigator({ s, v, timer }: { s: RoomState; v: BackseatView; timer: any }) {
  return (
    <main class="bd-nav">
      <p class="bd-say">{v.phase === 'brief' ? 'Your secret map. Plan a way home.' : 'Shout the way!'}</p>
      <WholeTown m={v.map!} bump={v.last?.what === 'bump' ? v.last.step : undefined} />
      {v.phase === 'brief' ? (
        <ul class="bd-key">
          {([['parcel', 'Parcel'], ['hole', 'Pothole'], ['home', 'Home']] as const).map(([t, label]) => (
            <li key={t}><svg viewBox="-.5 -.5 1 1" aria-hidden="true"><Sign t={t} /></svg>{label}</li>
          ))}
        </ul>
      ) : (
        <ul class="bd-who">
          {(['left', 'up', 'down', 'right'] as const).map((d) => (
            <li key={d} aria-label={`${LABEL[d]}: ${v.holders[d].map((p) => who(s, p)?.name).join(', ')}`}>
              <Arrow d={d} />
              {v.holders[d].slice(0, 2).map((p) => who(s, p)).map((p) => p && <Cushion key={p.id} p={p} size="1.7rem" />)}
            </li>
          ))}
        </ul>
      )}
      {timer}
    </main>
  );
}

function Reveal({ v, id, boss }: { v: BackseatView; id: string; boss: string }) {
  const got = v.result!.gained[id];
  return (
    <main class="center">
      <h1>{got === undefined ? (v.result!.home ? 'Home!' : 'Out of time') : plus(got)}</h1>
      <p>{v.result!.home ? `${id === v.navigator ? 'You' : boss} got everyone home. That’s 40 each.` : 'The car never made it home.'}</p>
      {id === v.navigator && <p>You also earn half of what your drivers made.</p>}
    </main>
  );
}
