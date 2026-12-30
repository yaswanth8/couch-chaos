import { useState } from 'preact/hooks';
import { buzz, Claim, fmt, plus, Timer, who, type PhoneScreen } from '../../client/ui.tsx';
import type { Call, DialView, StraightFaceView } from './server.ts';

const CALLS: [Call, string][] = [['high', 'Too high'], ['true', 'True'], ['low', 'Too low']];
const SAID: Record<Call, string> = { high: 'too high', true: 'true', low: 'too low' };

export const StraightFacePhone: PhoneScreen = ({ s, me, act, conn }) => {
  const v = s.view as StraightFaceView;
  if (v.dial && !v.dial.locked) return <Dial key={v.dial.text} d={v.dial} act={act} timer={v.phase === 'dial' && <Timer s={s} conn={conn} />} />;
  if (v.phase === 'dial') {
    return <main class="center"><h1>{v.dial ? 'Locked in' : 'You’re in soon'}</h1><p>{v.dial ? 'Practise your straight face.' : 'You’ll call the first claim.'}</p></main>;
  }
  const c = v.claim!;
  const teller = who(s, c.teller)?.name ?? 'They';
  if (v.phase === 'reveal') {
    const got = c.gained?.[me.id] ?? 0;
    const mine = c.calls?.[me.id];
    return (
      <main class="center">
        <h1>{plus(got)}</h1>
        <p>{c.teller === me.id ? (got ? 'You fooled some of them.' : 'Nobody fell for it.') : mine ? `You said ${SAID[mine]}.` : 'You didn’t call this one.'}</p>
        <p class="fact"><Claim text={c.text} n={c.truth} year={c.year} /></p>
      </main>
    );
  }
  if (c.teller === me.id) {
    return (
      <main class="center">
        <h1>Sell it</h1>
        <p class="fact"><Claim text={c.text} n={c.number} year={c.year} /></p>
        <p>{c.number === c.truth ? 'It’s true. Make them doubt you.' : `The real number is ${fmt(c.truth!, c.year)}. Keep it to yourself.`}</p>
        <Timer s={s} conn={conn} />
      </main>
    );
  }
  return (
    <main class="calls">
      <p class="fact">{teller} says: <Claim text={c.text} n={c.number} year={c.year} /></p>
      {c.canCall ? (
        <div class="call-buttons">
          {CALLS.map(([k, label]) => (
            <button key={k} class={`call ${k} ${c.mine === k ? 'on' : ''}`} aria-pressed={c.mine === k}
              onClick={() => { buzz(15); void act({ k: 'call', v: k }); }}>{label}</button>
          ))}
        </div>
      ) : <p>You’ll call the next one.</p>}
      <Timer s={s} conn={conn} />
    </main>
  );
};

function Dial({ d, act, timer }: { d: DialView; act: (a: unknown) => Promise<boolean>; timer: any }) {
  const [i, setI] = useState(d.options.indexOf(d.truth));
  const [sending, setSending] = useState(false);
  const n = d.options[i];
  const step = (by: number) => { buzz(8); setI(Math.max(0, Math.min(d.options.length - 1, i + by))); };
  return (
    <main class="dial">
      <p>This is true. Only you know it.</p>
      <p class="fact"><Claim text={d.text} n={d.truth} year={d.year} /></p>
      <div class={`readout ${n === d.truth ? '' : 'lie'}`}>
        <span>You’ll tell them</span>
        <output>{fmt(n, d.year)}</output>
        <span>{n === d.truth ? 'The truth' : 'A lie'}</span>
      </div>
      <div class="dial-row">
        <button aria-label="Lower" disabled={i === 0} onClick={() => step(-1)}>−</button>
        <input type="range" min={0} max={d.options.length - 1} value={i} aria-label="Number to tell them"
          aria-valuetext={fmt(n, d.year)} onInput={(e) => setI(Number(e.currentTarget.value))} />
        <button aria-label="Higher" disabled={i === d.options.length - 1} onClick={() => step(1)}>+</button>
      </div>
      <button class="big" disabled={sending} onClick={() => { setSending(true); void act({ k: 'lock', n }).then(() => setSending(false)); }}>
        Tell them this
      </button>
      {timer}
    </main>
  );
}
