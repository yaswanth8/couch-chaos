import { Cushion, plus, Timer, type TvScreen } from '../../client/ui.tsx';
import type { PublicPlayer } from '../../shared/protocol.ts';
import { Fence } from './fence.tsx';
import type { FenceSittersView, Side } from './server.ts';
import './style.css';

/** Where a cushion's top centre is, in rem on a 100 wide stage. */
interface Spot { x: number; y: number; size: number }

/** Along the top of the long fence. */
const perch = (i: number, n: number): Spot => {
  const step = Math.min(11.5, 92 / n);
  return { x: 50 + (i - (n - 1) / 2) * step, y: 31.2, size: 8 };
};
/** On the grass, up to four in a row. */
const lawn = (side: Side, i: number, n: number): Spot => {
  const row = Math.floor(i / 4);
  const inRow = Math.min(4, n - row * 4);
  const middle = side === 'left' ? 20.5 : 79.5;
  return { x: middle + ((i % 4) - (inRow - 1) / 2) * 9, y: n > 4 ? 23 + row * 12.4 : 30, size: n > 4 ? 6.6 : 8 };
};
/** Anyone who never picked stays up on the short fence. */
const stuck = (i: number, n: number): Spot => {
  const row = Math.floor(i / 3);
  const inRow = Math.min(3, n - row * 3);
  return { x: 50 + ((i % 3) - (inRow - 1) / 2) * 7, y: 18.8 - row * 8.6, size: 5.6 };
};

export const FenceSittersTv: TvScreen = ({ s, conn }) => {
  const v = s.view as FenceSittersView;
  const crew = s.players.filter((p) => p.playing);
  const down = !!v.sides && !v.few;
  const on = (side: Side | undefined) => crew.filter((p) => v.sides?.[p.id] === side);
  const spot = (p: PublicPlayer): Spot => {
    if (!down) return perch(crew.indexOf(p), crew.length);
    const side = v.sides![p.id];
    const group = on(side);
    return side ? lawn(side, group.indexOf(p), group.length) : stuck(group.indexOf(p), group.length);
  };
  return (
    <main class={`fs-stage fs-${v.phase} ${down ? 'fs-down' : ''}`}>
      <h1>
        {v.phase === 'guess' ? <>How many of the {v.of} picked “{v.left}”?</>
          : v.few ? 'Almost everyone stayed on the fence' : v.text}
      </h1>
      <div class="fs-signs">
        {(['left', 'right'] as const).map((side) => (
          <div key={side} class={`fs-sign ${v.phase === 'guess' && side === 'left' ? 'on' : ''}`}>
            <b>{v[side]}</b>
            {v.phase === 'reveal' && down && <output>{on(side).length}</output>}
          </div>
        ))}
      </div>
      <Fence pickets={25} />
      <div class="fs-grass" />
      {crew.map((p, i) => {
        const at = spot(p);
        const guess = v.guesses?.[p.id];
        return (
          <div key={p.id} class={`fs-one ${down && !v.sides![p.id] ? 'fs-stuck' : ''}`}
            style={{ left: `${at.x}rem`, top: `${at.y}rem`, '--w': `${at.size}rem`, '--late': `${0.5 + i * 0.2}s` } as any}>
            {v.done.includes(p.id) && <Tick />}
            <Cushion p={p} size={`${at.size}rem`} />
            <span class="fs-name">{p.name}</span>
            {down && v.phase === 'reveal' && (
              <span class="fs-said">{guess === undefined ? 'no guess' : `said ${guess}`} {(v.gained?.[p.id] ?? 0) > 0 && <b>{plus(v.gained![p.id])}</b>}</span>
            )}
          </div>
        );
      })}
      {v.phase === 'reveal' ? <p class="fs-line">{verdict(v, s.players)}</p>
        : v.phase !== 'hop' && <Timer s={s} conn={conn} />}
      <p class="count">{v.round} of {v.rounds}</p>
    </main>
  );
};

const names = (list: string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);

function verdict(v: FenceSittersView, players: PublicPlayer[]) {
  if (v.few) return 'It takes two to split a room. No points this time.';
  const left = Object.values(v.sides!).filter((x) => x === 'left').length;
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? '';
  const exact = Object.keys(v.guesses!).filter((id) => v.guesses![id] === left).map(name).filter(Boolean);
  const alone = v.alone.map(name).filter(Boolean);
  const first = exact.length > 3 ? `${exact.length} people got it exactly.` : exact.length ? `${names(exact)} got it exactly.` : 'Nobody got it exactly.';
  return `${first}${alone.length ? ` ${names(alone)} ${alone.length > 1 ? 'were each' : 'was'} all alone, for 50.` : ''}`;
}

const Tick = () => (
  <svg class="tick" viewBox="0 0 24 24" aria-label="done"><circle cx="12" cy="12" r="12" /><path d="M6.5 12.5l3.7 3.7L17.5 8.5" /></svg>
);
