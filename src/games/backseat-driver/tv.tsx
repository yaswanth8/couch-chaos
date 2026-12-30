import { useRef } from 'preact/hooks';
import { Crew, Cushion, plus, Timer, who, type TvScreen } from '../../client/ui.tsx';
import type { RoomState } from '../../shared/protocol.ts';
import { Arrow, Car, Sign, Tile, WholeTown } from './art.tsx';
import type { BackseatView, Happened } from './server.ts';
import type { Dir } from './town.ts';
import './style.css';

const SAID: Record<Happened['what'], string> = {
  move: 'drives on', bump: 'hit a building', parcel: 'got a parcel', hole: 'hit a pothole', home: 'drove us home!',
};

export const BackseatDriverTv: TvScreen = ({ s, conn }) => {
  const v = s.view as BackseatView;
  const boss = who(s, v.navigator);
  const count = <p class="count">Trip {v.trip} of {v.trips}</p>;
  const bump = v.last?.what === 'bump' ? v.last.step : undefined;

  if (v.phase === 'brief') {
    const late = v.putOff && who(s, v.putOff);
    return (
      <main class="bd-stage">
        <div class="bd-boss">
          {boss && <Cushion p={boss} size="20rem" />}
          <h1>{boss?.name ?? 'Someone'} has the map</h1>
          <p class="lead">{late ? `${late.name} is away and will navigate later.` : 'Listen, and press your direction when it’s needed.'}</p>
        </div>
        <div class="side"><Wheel s={s} v={v} /><Timer s={s} conn={conn} /></div>
        {count}
      </main>
    );
  }

  if (v.phase === 'reveal') {
    const gained = v.result!.gained;
    const ids = s.players.filter((p) => p.playing && gained[p.id] !== undefined).map((p) => p.id).sort((a, b) => gained[b] - gained[a]);
    return (
      <main class="bd-stage">
        <div class="bd-frame"><WholeTown m={v.map!} /></div>
        <div class="side">
          <h1>{v.result!.home ? 'Home in time!' : 'Out of time'}</h1>
          <p class="lead">{v.got} of {v.parcels} parcels.{v.result!.home ? ' 40 for everyone.' : ' No bonus for getting home.'}</p>
          <Crew s={s} ids={ids} size="6.5rem">{(p) => <strong class={`bd-got ${gained[p.id] < 0 ? 'less' : ''}`}>{plus(gained[p.id])}</strong>}</Crew>
        </div>
        {count}
      </main>
    );
  }

  const by = v.last && who(s, v.last.by);
  return (
    <main class="bd-stage">
      <div class="bd-frame">{v.map ? <WholeTown m={v.map} bump={bump} /> : v.near && <Headlights key={v.trip} v={v} bump={bump} />}</div>
      <div class="side">
        <h1>{v.lost ? 'Map’s up here!' : `${boss?.name}, shout!`}</h1>
        <p class="lead bd-news">
          {v.lost ? `${boss?.name ?? 'The navigator'}’s phone is away.`
            : by && v.last!.what !== 'move' ? <>{by.name} {SAID[v.last!.what]}{v.last!.gained !== 0 && <b> {plus(v.last!.gained)}</b>}</>
            : 'Find parcels, then get home.'}
        </p>
        <Wheel s={s} v={v} />
        <p class="bd-parcels" aria-label={`${v.got} of ${v.parcels} parcels`}>
          {Array.from({ length: v.parcels }, (_, i) => <svg key={i} class={i < v.got ? 'have' : ''} viewBox="-.5 -.5 1 1"><Sign t="parcel" /></svg>)}
        </p>
        <Timer s={s} conn={conn} />
      </div>
      {count}
    </main>
  );
};

/** The town slides under the car. Squares just left behind stay until they have slid away. */
function Headlights({ v, bump }: { v: BackseatView; bump?: number }) {
  const { car, facing, squares } = v.near!;
  const seen = useRef({ step: -1, now: squares, before: squares });
  if (seen.current.step !== v.step) seen.current = { step: v.step, now: squares, before: seen.current.now };
  const here = new Set(squares.map((q) => `${q.x},${q.y}`));
  const all = [...squares, ...seen.current.before.filter((q) => !here.has(`${q.x},${q.y}`))];
  const pop = v.last && v.last.gained !== 0 ? v.last : null;
  return (
    <svg class="bd-near" viewBox="-2.5 -2.5 5 5" role="img" aria-label="The streets around the car">
      <rect class="bd-block" x="-2.5" y="-2.5" width="5" height="5" />
      <g class="bd-slide" style={{ transform: `translate(${-car[0]}px, ${-car[1]}px)` }}>
        {all.map((q) => <Tile key={`${q.x},${q.y}`} {...q} />)}
      </g>
      <Car x={0} y={0} facing={facing} bump={bump} />
      {pop && <g key={pop.step} class={`bd-pop ${pop.gained < 0 ? 'less' : ''}`}><rect x="-.42" y="-.98" width=".84" height=".46" rx=".23" /><text x="0" y="-.74">{plus(pop.gained)}</text></g>}
    </svg>
  );
}

/** Who steers which way. */
function Wheel({ s, v }: { s: RoomState; v: BackseatView }) {
  return (
    <div class="bd-wheel">
      {(['up', 'left', 'right', 'down'] as Dir[]).map((d) => (
        <section key={d} class={d}>
          {v.last?.d === d && <i key={v.last.step} class="bd-flash" />}
          <Arrow d={d} />
          <div>
            {v.holders[d].map((id) => who(s, id)).map((p) => p && <span key={p.id}><Cushion p={p} size="3.6rem" /><b>{p.name}</b></span>)}
          </div>
        </section>
      ))}
    </div>
  );
}
