import { useState } from 'preact/hooks';
import { buzz, Cushion, plus, Timer, who, type PhoneScreen } from '../../client/ui.tsx';
import type { RoomState } from '../../shared/protocol.ts';
import { Chit } from './chit.tsx';
import { ROLES } from './roles.ts';
import type { RajuRaniView } from './server.ts';
import './style.css';

export const RajuRaniPhone: PhoneScreen = ({ s, me, act, conn }) => {
  const v = s.view as RajuRaniView;
  const mine = v.me!;
  const suspect = v.row.some((x) => x.id === me.id && x.suspect);
  const timer = <Timer s={s} conn={conn} />;

  if (v.phase === 'claim') {
    if (!mine.dealt) return <main class="center"><h1>You’re in next round</h1><p>You can bet on the Donga in a moment.</p>{timer}</main>;
    return (
      <main class={`rr-hand ${mine.role && suspect ? '' : 'rr-solo'}`}>
        <button class="rr-unfold" disabled={!!mine.role} aria-label={mine.role ? undefined : 'Unfold your chit'}
          onClick={() => { buzz(15); void act({ k: 'open' }); }}>
          <Chit role={mine.role} cover="Tap to unfold" tone={mine.role === 'donga' ? 'donga' : undefined} />
        </button>
        {!mine.role ? <p class="rr-say">{suspect ? 'Don’t let anyone see it.' : 'Yours isn’t a secret.'}</p>
          : suspect ? (
            <>
              <p class="rr-say">{mine.claim ? `You’re saying ${ROLES[mine.claim].name}. You can still change it.`
                : mine.role === 'donga' ? 'You’re the thief. Who will you say you are?' : 'Who will you say you are?'}</p>
              <div class="rr-pot">
                {v.pot.map((k) => (
                  <button key={k} class={mine.claim === k ? 'on' : ''} aria-pressed={mine.claim === k}
                    onClick={() => { buzz(12); void act({ k: 'claim', role: k }); }}>
                    <b>{ROLES[k].name}</b><small>{ROLES[k].means}{k === mine.role && ', the truth'}</small>
                  </button>
                ))}
              </div>
            </>
          ) : <p class="rr-say">{mine.role === 'police'
            ? 'Watch their faces. One of them is about to lie to you.'
            : 'Everyone can see you’re the king. Help the Police find the thief.'}</p>}
        {timer}
      </main>
    );
  }

  if (v.phase === 'accuse') {
    return mine.role === 'police'
      ? <Accuse key={v.round} s={s} v={v} act={act} timer={timer} />
      : (
        <main class="rr-hand">
          <div class="rr-ask">
            <h1>Who’s the Donga?</h1>
            <p>{mine.role === 'donga' ? 'It’s you. Blame someone. Your bet earns nothing.'
              : v.policeHere ? 'Bet in secret. +30 if you’re right.' : 'The Police is away, so your bets decide.'}</p>
          </div>
          <Suspects s={s} v={v} on={mine.pick} pick={(p) => { buzz(12); void act({ k: 'pick', p }); }} />
          {timer}
        </main>
      );
  }

  const e = v.end!;
  const got = e.gained[me.id] ?? 0;
  const donga = who(s, e.donga)?.name ?? 'The Donga';
  const bet = e.bets[me.id];
  const lines: string[] = [];
  if (e.outcome === 'fled') lines.push('The Donga ran out of the door.');
  else if (e.outcome === 'off') lines.push('Too few suspects were left, so this round is off.');
  else if (mine.role === 'donga') lines.push(e.outcome === 'free' ? 'You got away with it.' : 'You were caught.');
  else {
    lines.push(`${donga} was the Donga.`);
    if (mine.role === 'police') lines.push(e.by !== 'police' ? 'You didn’t name anyone, so the room did.' : e.outcome === 'caught' ? 'You caught them.' : 'They take your 100.');
    else if (bet) lines.push(bet === e.donga ? 'You bet on them: +30.' : `You bet on ${who(s, bet)?.name ?? 'someone else'}.`);
  }
  return (
    <main class="center">
      {mine.role && <Chit role={mine.role} tone={mine.role === 'donga' ? 'donga' : undefined} />}
      <h1>{plus(got)}</h1>
      {lines.map((l) => <p key={l}>{l}</p>)}
    </main>
  );
};

function Suspects({ s, v, on, pick, locked }: {
  s: RoomState; v: RajuRaniView; on: string | null; pick: (id: string) => void; locked?: boolean;
}) {
  const list = v.me!.options;
  return (
    <div class={`rr-suspects ${list.length < 4 ? 'few' : ''}`}>
      {list.map((id) => {
        const p = who(s, id);
        const claim = v.row.find((x) => x.id === id)?.claim;
        return p && (
          <button key={id} class={on === id ? 'on' : ''} aria-pressed={on === id} disabled={locked} onClick={() => pick(id)}>
            <Cushion p={p} size="3.1rem" faded={false} />
            <span><b>{p.name}</b><small>{claim ? `says ${ROLES[claim].name}` : 'said nothing'}</small></span>
          </button>
        );
      })}
    </div>
  );
}

function Accuse({ s, v, act, timer }: { s: RoomState; v: RajuRaniView; act: (a: unknown) => Promise<boolean>; timer: any }) {
  const [aim, setAim] = useState<string | null>(null);
  const done = v.me!.pick;
  const at = done ?? (aim && v.me!.options.includes(aim) ? aim : null);
  const name = at && who(s, at)?.name;
  return (
    <main class="rr-hand">
      <div class="rr-ask">
        <h1>{done ? 'It’s decided' : 'Catch the Donga'}</h1>
        <p>{done ? `You named ${name}. Say nothing yet.` : 'Ask them anything. 100 points if you’re right.'}</p>
      </div>
      <Suspects s={s} v={v} on={at} locked={!!done} pick={(id) => { buzz(12); setAim(id); }} />
      {!done && <button class="big" disabled={!at} onClick={() => { buzz([20, 40, 60]); void act({ k: 'pick', p: at }); }}>{at ? `Arrest ${name}` : 'Pick a suspect'}</button>}
      {timer}
    </main>
  );
}
