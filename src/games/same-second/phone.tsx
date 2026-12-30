import { useEffect, useRef, useState } from 'preact/hooks';
import { buzz, plus, type PhoneScreen } from '../../client/ui.tsx';
import { TOGETHER_BONUS } from './rules.ts';
import type { SameSecondView } from './server.ts';
import './style.css';

const secs = (ms: number) => `${(Math.abs(ms) / 1000).toFixed(2)} s`;

export const SameSecondPhone: PhoneScreen = ({ s, me, act }) => {
  const v = s.view as SameSecondView;
  const [sent, setSent] = useState(false);
  const busy = useRef(false);
  useEffect(() => { busy.current = false; setSent(false); }, [s.phase]);

  if (v.phase === 'reveal') {
    const r = v.reveal!;
    const mine = r.taps.find((t) => t.id === me.id);
    if (!mine) {
      return <main class="center"><h1>{r.missed.includes(me.id) ? 'No tap' : 'You’re in next'}</h1><p>{r.missed.includes(me.id) ? 'The moment went by without you.' : 'You’ll play the next round.'}</p></main>;
    }
    return (
      <main class="center">
        <h1 class="ss-score">{plus(mine.points + (r.together ? TOGETHER_BONUS : 0))}</h1>
        <p class="fact">{r.middle === null ? 'Nobody else tapped, so there was no one to match.'
          : Math.abs(mine.off) <= 30 ? 'Right in the middle.'
            : `${secs(mine.off)} ${mine.off < 0 ? 'before' : 'after'} the middle.`}</p>
        {r.together && <p>That includes {TOGETHER_BONUS} because you all landed together.</p>}
      </main>
    );
  }
  if (!v.playing) return <main class="center"><h1>You’re in next</h1><p>This one started without you. Watch the TV, and keep quiet.</p></main>;

  const ready = v.phase === 'go';
  const done = v.locked || sent;
  const tap = () => {
    if (!ready || done || busy.current) return;
    busy.current = true;
    buzz(20);
    setSent(true);
    void act({ k: 'tap' }).then((ok) => { if (!ok) { busy.current = false; setSent(false); } });
  };
  return (
    <main class="ss-play">
      <p class="ss-order">{done ? 'Don’t let on that you tapped.' : v.tap}</p>
      {/* The press counts, not the release. A click covers keyboards and screen readers. */}
      <button class={`ss-button ${done ? 'down' : ''}`} disabled={!ready || done} onPointerDown={tap} onClick={tap}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M7 7Q50 13 93 7Q88 50 93 93Q50 87 7 93Q12 50 7 7Z" /></svg>
        <span>{done ? 'Tapped' : ready ? 'Tap' : 'Wait'}</span>
      </button>
      <p class="ss-hint">{done ? 'Eyes on the TV.' : ready ? 'You get one tap.' : 'Watch the TV. One tap, no talking.'}</p>
    </main>
  );
};
