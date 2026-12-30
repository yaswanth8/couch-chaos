import { Crew, Cushion, plus, Timer, who, type TvScreen } from '../../client/ui.tsx';
import type { LowInkView } from './server.ts';
import { an } from './words.ts';
import { Sketch } from './sketch.tsx';

export const LowInkTv: TvScreen = ({ s, conn }) => {
  const v = s.view as LowInkView;
  if (v.phase === 'draw') {
    const ids = Object.keys(v.artists);
    return (
      <main class="stage">
        <h1>Draw, but not too much</h1>
        <p class="lead">Drawing {v.round} of {v.rounds}. The less ink you use, the more it’s worth.</p>
        <Crew s={s} ids={ids} done={ids.filter((id) => v.artists[id].done)} size="8rem">
          {(p) => <span class="vial" aria-label={`${v.artists[p.id].left}% ink left`}><i style={{ transform: `scaleY(${v.artists[p.id].left / 100})` }} /></span>}
        </Crew>
        <Timer s={s} conn={conn} />
      </main>
    );
  }
  const d = v.show!;
  const artist = who(s, d.artist);
  const open = v.phase === 'reveal';
  return (
    <main class="stage gallery">
      <figure>
        <div class="sheet"><Sketch key={`${v.round}-${v.turn}`} strokes={d.strokes} replay /></div>
        <figcaption>
          {artist && <Cushion p={artist} size="4.5rem" faded={false} />}
          <b>{artist?.name}</b><span>{d.left}% ink left</span>
          {open && <em>{plus(d.gained?.[d.artist] ?? 0)}</em>}
        </figcaption>
      </figure>
      <div class="side">
        <h1>{open ? `It’s ${an(d.options[d.answer!])}` : 'What is it?'}</h1>
        <ul class="options">
          {d.options.map((o, i) => (
            <li key={o} class={open ? (i === d.answer ? 'right' : 'wrong') : ''}>
              <b>{o}</b>
              {open && <span class="pickers">{Object.entries(d.picks!).filter(([, x]) => x === i).map(([id]) => {
                const p = who(s, id);
                return p && <Cushion key={id} p={p} size="3.4rem" faded={false} />;
              })}</span>}
            </li>
          ))}
        </ul>
        {!open && <Crew s={s} ids={s.players.filter((p) => p.playing && p.id !== d.artist).map((p) => p.id)} done={d.guessed} size="4.6rem" />}
        {!open && <Timer s={s} conn={conn} />}
      </div>
      <p class="count">{v.turn} of {v.turns}</p>
    </main>
  );
};
