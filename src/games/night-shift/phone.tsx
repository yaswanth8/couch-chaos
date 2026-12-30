import { buzz, plus, Timer, type PhoneScreen } from '../../client/ui.tsx';
import { kind } from './content.ts';
import { answers } from './deal.ts';
import { say, the } from './say.ts';
import type { NightShiftView } from './server.ts';
import { Icon } from './things.tsx';
import './style.css';

export const NightShiftPhone: PhoneScreen = ({ s, me, act, conn }) => {
  const v = s.view as NightShiftView;
  if (v.reveal) {
    const got = v.reveal.gained[me.id];
    const right = v.reveal.right.includes(me.id);
    return (
      <main class="center">
        <h1>{got === undefined ? (v.watching ? 'No answer' : 'You’re in next') : right ? plus(got) : 'Not that one'}</h1>
        <div class="ns-answers">{answers(v.reveal.changes).map((k) => <Icon key={k} k={k} />)}</div>
        {v.reveal.changes.map((c) => <p key={c.kind}>{say(c)}.</p>)}
        {v.mine && !right && <p>{`You picked ${the(v.mine).toLowerCase()}.`}</p>}
      </main>
    );
  }
  if (!v.watching) return <main class="center"><h1>You’re in soon</h1><p>You missed this room. Watch the TV, and play from the next one.</p></main>;
  if (v.phase === 'look') return <main class="center"><h1>Look at the TV</h1><p>Learn where everything is, and what colour.</p></main>;
  if (v.phase === 'dark' || !v.choices) return <main class="center"><h1>Lights out</h1><p>Someone is moving about.</p></main>;
  return (
    <main class="ns-find">
      <p role="status">{v.mine ? 'Locked in. Keep it to yourself.' : v.changing > 1 ? 'Two things changed. Tap one.' : 'What changed?'}</p>
      <div class="ns-choices">
        {v.choices.map((k) => (
          <button key={k} data-kind={k} class={`ns-choice ${v.mine === k ? 'ns-on' : v.mine ? 'ns-dim' : ''}`} aria-pressed={v.mine === k} disabled={!!v.mine}
            onClick={() => { buzz(15); void act({ k: 'pick', round: v.round, kind: k }); }}>
            <Icon k={k} /><span>{kind(k).name}</span>
          </button>
        ))}
      </div>
      <Timer s={s} conn={conn} />
    </main>
  );
};
