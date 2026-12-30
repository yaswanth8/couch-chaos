import './style.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { buzz, plus, Timer, who, type PhoneScreen } from '../../client/ui.tsx';
import { potNow, STRAIN, useChant, useRaidMs } from './breath.tsx';
import { BREATHS, CROSSING } from './rules.ts';
import type { KabaddiView } from './server.ts';

export const KabaddiPhone: PhoneScreen = (props) => {
  const v = props.s.view as KabaddiView;
  if (v.phase === 'result') return <Result {...props} />;
  // The same screen from the walk-up to the end of the raid, so the button under a thumb is never replaced.
  return v.role === 'raider' ? <Raider key={v.raid} {...props} /> : <Defender key={v.raid} {...props} />;
};

const Raider: PhoneScreen = ({ s, act, conn }) => {
  const v = s.view as KabaddiView;
  const ms = useRaidMs(s, conn);
  const words = useChant(v, ms);
  const [held, setHeld] = useState(false);
  const live = v.phase === 'raid' && v.stop === null;

  // Say what the thumb is doing now, and keep saying it. Repeats are harmless, and a lost or
  // refused message (a pause, a dropped signal, a tap that ended too soon) is put right by the next.
  const say = useRef(() => {});
  say.current = () => {
    if (conn.status !== 'open') return;
    if (v.phase === 'ready' && held) void act({ k: 'press' });
    if (live) void act({ k: held ? 'still' : 'release' });
  };
  useEffect(() => { say.current(); }, [held, s.phase, live]);
  useEffect(() => {
    const t = setInterval(() => say.current(), 300);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!held) return;
    const drop = () => {
      // Sent here too, because a page being hidden may never draw again.
      if (live) void act({ k: 'release' });
      setHeld(false);
    };
    const hidden = () => { if (document.hidden) drop(); };
    document.addEventListener('visibilitychange', hidden);
    addEventListener('pagehide', drop);
    addEventListener('blur', drop);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      removeEventListener('pagehide', drop);
      removeEventListener('blur', drop);
    };
  }, [held, live]);
  useEffect(() => { if (live && v.strain) buzz(v.strain === 2 ? [60, 60, 60] : 40); }, [v.strain]);

  const down = () => { if (!held) { buzz(20); setHeld(true); } };
  const up = () => setHeld(false);
  const on = held && (live || v.phase !== 'raid');
  return (
    <main class="kb kb-raider">
      <div class="kb-say">
        {v.phase === 'raid'
          ? <><output class="kb-pot">{potNow(v, ms)}</output><p>{v.stop !== null ? 'Hold on…' : ms < CROSSING ? 'Heading for the line' : STRAIN[v.strain]}</p></>
          : <><h1>{v.again ? 'Keep it held down' : 'Your raid'}</h1><p>{v.again ? 'That was a tap. Press and don’t let go.' : `${BREATHS[v.breath].name}. ${BREATHS[v.breath].line}`}</p></>}
      </div>
      <button class={`kb-hold ${on ? 'on' : ''} strain${v.strain}`} aria-pressed={on}
        onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } down(); }}
        onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); down(); } }} onKeyUp={up}>
        {live && held
          ? <span key={words.length} class="kb-word" style={{ fontSize: `${Math.min(2.9, 1.5 + words.length * 0.09)}rem` }}>{words.at(-1)}</span>
          : <span class="kb-word">{v.phase === 'set' ? (held ? 'Ready…' : 'Get ready') : v.phase === 'raid' ? 'Running home' : 'Press and hold'}</span>}
      </button>
      <p class="kb-tip">{v.phase === 'raid' ? 'Let go to run home with the points' : 'Hold to raid. Let go to run home.'}</p>
      {v.phase !== 'raid' && <Timer s={s} conn={conn} />}
    </main>
  );
};

const NUMBER = ['', 'One', 'Two', 'Three'];

const Defender: PhoneScreen = ({ s, act, conn }) => {
  const v = s.view as KabaddiView;
  const ms = useRaidMs(s, conn);
  const name = who(s, v.raider)?.name ?? 'They';
  const raid = v.phase === 'raid';
  const open = raid && v.stop === null && ms >= CROSSING && !v.mine;
  const tackle = () => { if (open) { buzz(30); void act({ k: 'tackle' }); } };
  return (
    <main class="kb kb-defender">
      <div class="kb-say">
        {raid
          ? <><output class="kb-pot">{potNow(v, ms)}</output><p>{name}: {STRAIN[v.strain].toLowerCase()}</p></>
          : <><h1>Stop {name}</h1><p>{v.need > 1 ? `${NUMBER[v.need]} tackles at nearly the same moment bring them down.` : 'You’re the only one here. One tackle is enough.'}</p></>}
      </div>
      <button class={`kb-tackle ${open ? 'open' : ''} ${v.mine ?? ''}`} disabled={!open} onPointerDown={tackle} onClick={tackle}>
        {v.stop !== null ? 'Hold on…' : v.mine === 'holding' ? 'You’ve got hold!' : v.mine === 'slipped' ? 'Slipped off' : open ? 'Tackle' : 'Not over the line yet'}
        {v.stop === null && v.mine && <small>{v.mine === 'holding' ? 'Someone help, quick' : `That fed ${name} ${v.double ? 20 : 10} points`}</small>}
      </button>
      <p class="kb-tip">{v.mine ? 'That was your one tackle.' : 'You get one tackle. Pick your moment.'}</p>
    </main>
  );
};

const AIR = { plenty: 'There was plenty of air left.', some: 'There was a bit of air left.', none: 'The air was nearly gone.' };

const Result: PhoneScreen = ({ s, me }) => {
  const v = s.view as KabaddiView;
  const o = v.outcome!;
  const name = who(s, v.raider)?.name ?? 'The raider';
  const mine = o.grabs.find((g) => g.id === me.id);
  const raider = v.role === 'raider';
  if (o.how === 'skipped') {
    return <main class="kb center"><h1>{raider ? 'Skipped' : 'No raid'}</h1><p>{raider ? 'You didn’t press in time. Nothing lost.' : `${name} wasn’t ready. On to the next.`}</p></main>;
  }
  const text = raider
    ? { safe: `Home safe. ${AIR[o.air]}`, caught: `Caught with ${o.pot} points on you.`, burst: `Out of breath, and ${o.pot} points gone.` }[o.how]
    : o.how === 'safe' ? (mine ? 'You slipped off, and they got home.' : `${name} got home with ${o.pot}.`)
      : o.how === 'burst' ? `${name} ran out of breath. Nobody scores.`
        : mine?.hit ? `You brought ${name} down.` : `${name} was caught without you.`;
  return (
    <main class="kb center">
      <h1 class="kb-gain">{plus(raider ? o.gained : mine?.gained ?? 0)}</h1>
      <p>{text}</p>
    </main>
  );
};
