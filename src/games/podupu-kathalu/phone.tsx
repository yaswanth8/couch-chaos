import { buzz, plus, Timer, type PhoneScreen } from '../../client/ui.tsx';
import type { PodupuKathaluView } from './server.ts';
import { Telugu } from './telugu.tsx';
import './style.css';

export const PodupuKathaluPhone: PhoneScreen = ({ s, me, act, conn }) => {
  const v = s.view as PodupuKathaluView;
  if (v.phase === 'reveal') {
    const got = v.gained?.[me.id] ?? 0;
    const right = v.options[v.answer!];
    const mine = v.mine === null ? null : v.options[v.mine];
    return (
      <main class="center">
        <h1>{got ? plus(got) : mine ? 'Not this time' : 'No answer'}</h1>
        <div class="pk-answer">
          <b lang="te">{right.te}</b>
          <span>{right.tl}</span>
          <strong>{right.en}</strong>
        </div>
        {mine && !got && <p>You said {mine.en}.</p>}
        <p class="pk-again">{v.en}</p>
      </main>
    );
  }
  const latest = v.clues.at(-1);
  return (
    <main class="pk-play">
      <div class="pk-ask">
        <Telugu te={v.te} />
        <p class="pk-tl">{v.tl}</p>
        <p class="pk-en">{v.en}</p>
        {latest && <p class="pk-clue" key={v.clues.length}><b>Clue {v.clues.length + 1}</b> {latest}</p>}
      </div>
      <p class="pk-say" role="status">
        {v.mine !== null ? 'Locked in. Keep it to yourself.' : `Pick one now for ${v.worth}`}
      </p>
      <div class="pk-options">
        {v.options.map((o, i) => (
          <button key={`${v.n}-${i}`} class={v.mine === i ? 'on' : ''} aria-pressed={v.mine === i} disabled={v.mine !== null}
            onClick={() => { buzz(15); void act({ k: 'pick', n: v.n, i }); }}>
            <b lang="te">{o.te}</b>
            <span>{o.en}</span>
          </button>
        ))}
      </div>
      <Timer s={s} conn={conn} />
    </main>
  );
};
