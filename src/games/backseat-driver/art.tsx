import { useRef } from 'preact/hooks';
import type { Square, TownMap } from './server.ts';
import type { Dir } from './town.ts';

const TURN: Record<Dir, number> = { up: 0, right: 90, down: 180, left: 270 };

/** Every square is one unit wide, with its middle at x, y. */
export function Tile({ x, y, t }: { x: number; y: number; t: Square }) {
  if (t === 'wall') {
    // A roof or a tree, always the same one in the same place.
    const kind = Math.abs(x * 7 + y * 13 + x * y) % 4;
    return kind === 0
      ? <circle class="bd-tree" cx={x} cy={y} r=".27" />
      : <g transform={`translate(${x} ${y}) rotate(${kind === 1 ? 90 : 0})`}><rect class="bd-roof" x="-.32" y="-.25" width=".64" height=".5" rx=".06" /><path class="bd-ridge" d="M-.32 0H.32" /></g>;
  }
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect class="bd-road" x="-.51" y="-.51" width="1.02" height="1.02" />
      <Sign t={t} />
    </g>
  );
}

export function Sign({ t }: { t: Square }) {
  if (t === 'parcel') {
    return <g class="bd-parcel"><rect x="-.3" y="-.26" width=".6" height=".56" rx=".05" /><path d="M0-.26V.3M-.3-.02H.3" /><path d="M0-.26C-.22-.5-.3-.28 0-.26C.3-.28 .22-.5 0-.26" /></g>;
  }
  if (t === 'hole') return <path class="bd-hole" d="M-.33-.05L-.2-.25L.02-.2L.2-.3L.35-.08L.28.14L.33.26L.05.24L-.12.32L-.22.18L-.36.16Z" />;
  if (t === 'home') return <g class="bd-home"><circle r=".47" /><path d="M-.33 0L0-.32L.33 0H.23V.28H-.23V0Z" /><path class="bd-door" d="M-.07 .28V.06H.07V.28Z" /></g>;
  return null;
}

/** Glides to wherever it is told, and turns the short way round. */
export function Car({ x, y, facing, bump }: { x: number; y: number; facing: Dir; bump?: number }) {
  const angle = useRef(TURN[facing]);
  angle.current += ((TURN[facing] - angle.current) % 360 + 540) % 360 - 180;
  return (
    <g class="bd-car" style={{ transform: `translate(${x}px, ${y}px)` }}>
      <g class="bd-turn" style={{ transform: `rotate(${angle.current}deg)` }}>
        <g key={bump} class={bump ? 'bd-bump' : ''}>
          <path class="bd-tyre" d="M-.27-.2V-.06M.27-.2V-.06M-.27.12V.26M.27.12V.26" />
          <rect class="bd-body" x="-.25" y="-.38" width=".5" height=".76" rx=".15" />
          <path class="bd-glass" d="M-.17-.1Q0-.2 .17-.1L.14.03H-.14ZM-.14.2H.14L.16.28H-.16Z" />
          <path class="bd-lamp" d="M-.15-.33H-.09M.09-.33H.15" />
        </g>
      </g>
    </g>
  );
}

/** The whole town. */
export function WholeTown({ m, bump }: { m: TownMap; bump?: number }) {
  return (
    <svg class="bd-town" viewBox={`-.7 -.7 ${m.w + 0.4} ${m.h + 0.4}`} role="img" aria-label="Map of the town">
      <rect class="bd-block" x="-.7" y="-.7" width={m.w + 0.4} height={m.h + 0.4} rx=".35" />
      {m.squares.map((t, i) => <Tile key={i} x={i % m.w} y={Math.floor(i / m.w)} t={t} />)}
      {m.trail && <polyline class="bd-trail" points={m.trail.map((p) => p.join()).join(' ')} />}
      {m.trail && <circle class="bd-from" cx={m.trail[0][0]} cy={m.trail[0][1]} r=".2" />}
      <Car x={m.car[0]} y={m.car[1]} facing={m.facing} bump={bump} />
    </svg>
  );
}

export function Arrow({ d }: { d: Dir }) {
  return <svg class="bd-arrow" viewBox="0 0 24 24" aria-hidden="true"><path transform={`rotate(${TURN[d]} 12 12)`} d="M12 2.5L21.5 12.5H16V21H8V12.5H2.5Z" /></svg>;
}
