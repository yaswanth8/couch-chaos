import { buzz, plus, Timer, type PhoneScreen } from '../../client/ui.tsx';
import { Fence, Split } from './fence.tsx';
import type { FenceSittersView, Side } from './server.ts';
import './style.css';

export const FenceSittersPhone: PhoneScreen = ({ s, me, act, conn }) => {
  const v = s.view as FenceSittersView;
  const send = (a: unknown) => { buzz(15); void act(a); };
  if (v.phase === 'side') {
    return (
      <main class="fs-pick">
        <h1>{v.text}</h1>
        <div class="fs-sides">
          <SideButton side="left" v={v} send={send} />
          <Fence pickets={1} plank={false} />
          <SideButton side="right" v={v} send={send} />
        </div>
        <p>{v.mine ? 'You’re in. You can still switch.' : 'Pick your side. It’s a secret.'}</p>
        <Timer s={s} conn={conn} />
      </main>
    );
  }
  if (v.phase === 'guess') {
    return (
      <main class="fs-guess">
        <h1>How many of the {v.of} picked <em>{v.left}</em>?</h1>
        <p>{v.mine === 'left' ? 'That includes you.' : v.mine === 'right' ? `Not you. You picked “${v.right}”.` : 'You didn’t pick a side, but you can guess.'}</p>
        <Split left={v.guess} of={v.of} />
        <div class="fs-numbers">
          {v.options.map((n) => (
            <button key={n} class={v.guess === n ? 'on' : ''} aria-pressed={v.guess === n} onClick={() => send({ k: 'guess', n })}>{n}</button>
          ))}
        </div>
        <Timer s={s} conn={conn} />
      </main>
    );
  }
  if (v.phase === 'hop') return <main class="center"><h1>Off the fence!</h1><p>Look at the TV.</p></main>;
  if (v.few) {
    return <main class="center"><h1>No split</h1><p>It takes two people to split a room. On to the next one.</p></main>;
  }
  const left = Object.values(v.sides ?? {}).filter((x) => x === 'left').length;
  const alone = v.alone.includes(me.id);
  const off = v.guess === null ? null : Math.abs(v.guess - left);
  return (
    <main class="center">
      <h1 class="fs-got">{plus(v.gained?.[me.id] ?? 0)}</h1>
      <p><b>{left} of {v.of}</b> picked “{v.left}”.</p>
      <p>{off === null ? 'You didn’t guess this time.' : off === 0 ? `You said ${v.guess}. Spot on.` : off === 1 ? `You said ${v.guess}. One off.` : `You said ${v.guess}.`}</p>
      {alone && <p>And you were all alone on your side, which is worth 50.</p>}
    </main>
  );
};

function SideButton({ side, v, send }: { side: Side; v: FenceSittersView; send: (a: unknown) => void }) {
  const on = v.mine === side;
  return (
    <button class={`fs-side ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => send({ k: 'side', v: side })}>
      <span>{v[side]}</span>
      {on && <svg class="fs-check" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" /><path d="M6.5 12.5l3.7 3.7L17.5 8.5" /></svg>}
    </button>
  );
}
