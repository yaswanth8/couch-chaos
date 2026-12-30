import { Crew, Cushion, plus, Timer, who, type TvScreen } from '../../client/ui.tsx';
import { Muggu } from './muggu.tsx';
import type { PodupuKathaluView } from './server.ts';
import { size } from './size.ts';
import './style.css';

export const PodupuKathaluTv: TvScreen = ({ s, conn }) => {
  const v = s.view as PodupuKathaluView;
  const ids = s.players.filter((p) => p.playing).map((p) => p.id);
  const open = v.phase === 'reveal';
  const right = open ? v.options[v.answer!] : null;
  return (
    <main class="pk-tv">
      <div class="pk-left">
        <div class="pk-ask">
          <p class={`pk-te ${size(v.te)}`} lang="te">{v.te}</p>
          <p class="pk-tl">{v.tl}</p>
          <p class="pk-en">{v.en}</p>
        </div>
        {right ? (
          <div class="pk-reveal">
            <h1>It’s {right.en}</h1>
            <p>{v.source === 'traditional' ? 'A traditional riddle' : 'A new riddle in the old style'}</p>
          </div>
        ) : (
          <ol class="pk-clues">
            {[0, 1].map((i) => (
              <li key={i} class={v.clues[i] ? 'out' : ''}>
                <b>{i + 2}</b><span>{v.clues[i] ?? `Next clue. A right answer drops to ${i ? 100 : 200}.`}</span>
              </li>
            )).slice(0, v.clues.length + 1)}
          </ol>
        )}
        <ul class="pk-options">
          {v.options.map((o, i) => (
            <li key={`${v.n}-${i}`} class={open ? (i === v.answer ? 'right' : 'wrong') : ''}>
              <b lang="te">{o.te}</b>
              <span>{o.tl}</span>
              <strong>{o.en}</strong>
              {v.picks && (
                <div class="pk-pickers">
                  {ids.filter((id) => v.picks![id] === i).map((id) => <Cushion key={id} p={who(s, id)!} size="3.2rem" faded={false} />)}
                </div>
              )}
            </li>
          ))}
        </ul>
        {!open && <Timer s={s} conn={conn} />}
      </div>
      <div class="pk-right">
        <div class="pk-floor">
          <Muggu step={v.clues.length} full={open} />
          {!open && <p class="pk-worth" key={v.worth}><b>{v.worth}</b> if you’re right now</p>}
        </div>
        <Crew s={s} ids={ids} done={open ? [] : v.answered} size="4.6rem">
          {(p) => (open && v.gained?.[p.id] ? <b class="pk-got">{plus(v.gained[p.id])}</b> : null)}
        </Crew>
      </div>
      <p class="count">Riddle {v.n} of {v.of}</p>
    </main>
  );
};
