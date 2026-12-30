import { Crew, plus, Timer, type TvScreen } from '../../client/ui.tsx';
import { answers } from './deal.ts';
import { Room } from './room.tsx';
import { say } from './say.ts';
import type { NightShiftView } from './server.ts';
import './style.css';

export const NightShiftTv: TvScreen = ({ s, conn }) => {
  const v = s.view as NightShiftView;
  const count = <p class="count">Night {v.round} of {v.rounds}</p>;
  if (v.reveal && v.pair) {
    const lit = answers(v.reveal.changes);
    return (
      <main class="ns-main ns-reveal">
        <div>{v.reveal.changes.map((c) => <h1 key={c.kind}>{say(c)}</h1>)}</div>
        <div class="ns-pair">
          <figure><Room scene={v.pair.before} lit={lit} /><figcaption>Before</figcaption></figure>
          <figure><Room scene={v.pair.after} lit={lit} /><figcaption>After</figcaption></figure>
        </div>
        <Crew s={s} ids={s.players.filter((p) => p.playing).map((p) => p.id)} done={v.reveal.right} size="4.8rem">
          {(p) => v.watchers.includes(p.id) && <b class="ns-got">{plus(v.reveal!.gained[p.id] ?? 0)}</b>}
        </Crew>
        {count}
      </main>
    );
  }
  if (!v.scene) return null;
  const title = v.phase === 'look' ? 'Learn this room' : v.phase === 'dark' ? 'Lights out' : v.changing > 1 ? 'Two changes. Find one.' : 'What changed?';
  return (
    <main class="ns-main">
      <div class="ns-head">
        <h1>{title}</h1>
        {v.phase === 'find' && <Crew s={s} ids={v.watchers} done={v.answered} size="4rem" />}
        {v.phase === 'look' && v.changing > 1 && <p class="lead">Two things will change this time.</p>}
      </div>
      <Room scene={v.scene} dark={v.phase === 'dark'} />
      {v.phase !== 'dark' && <Timer s={s} conn={conn} />}
      {count}
    </main>
  );
};
