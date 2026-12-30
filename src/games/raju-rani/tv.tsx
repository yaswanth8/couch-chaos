import { Cushion, plus, Timer, who, type TvScreen } from '../../client/ui.tsx';
import { Chit } from './chit.tsx';
import { ROLES } from './roles.ts';
import type { RajuRaniView } from './server.ts';
import './style.css';

export const RajuRaniTv: TvScreen = ({ s, conn }) => {
  const v = s.view as RajuRaniView;
  const e = v.end;
  const name = (id: string) => who(s, id)?.name ?? 'Someone who left';
  const police = v.row.find((x) => x.role === 'police')!;
  const accuser = e?.by === 'police' ? name(police.id) : 'The room';
  // The thief's chit opens last.
  const secret = v.row.filter((x) => x.suspect && x.id !== e?.donga).map((x) => x.id);
  const wait = (id: string) => (!e || !v.row.find((x) => x.id === id)?.suspect ? 0 : id === e.donga ? 1.5 : 0.2 + secret.indexOf(id) * 0.12);
  const size = `${Math.min(17, (92 - v.row.length) / v.row.length)}rem`;
  return (
    <main class="stage rr-table">
      {!e && <h1><span>Stolen:</span> {v.theft.what}</h1>}
      {e && (
        <header>
          <p class="lead">{e.outcome === 'fled' ? 'The Donga ran out of the door.' : e.outcome === 'off' ? 'Too few suspects were left, so this round is off.'
            : e.accused ? `${accuser} named ${name(e.accused)}.` : 'Nobody was named.'}</p>
          <h1 class="rr-late">{e.outcome === 'caught' ? `Caught! ${name(e.donga)} is the Donga`
            : e.outcome === 'free' ? `${name(e.donga)} got away with it` : `It was ${name(e.donga)}`}</h1>
        </header>
      )}
      {v.phase === 'claim' && <p class="lead">{v.theft.line}</p>}
      <ol class="rr-row" style={{ '--col': size } as any}>
        {v.row.map((x) => {
          const p = who(s, x.id);
          return (
            <li key={x.id} class={e && x.id === e.accused ? 'rr-named' : ''}>
              {v.phase !== 'claim' && (
                <span class={`rr-claim ${x.suspect ? '' : 'none'}`}>{x.suspect && (x.claim ? <>I’m <b>{ROLES[x.claim].name}</b></> : '…')}</span>
              )}
              <span class="rr-who">
                {p ? <Cushion p={p} size="calc(var(--col) * .56)" named /> : <span class="rr-gone">Left</span>}
                {v.picked.includes(x.id) && <Picked />}
              </span>
              <Chit role={x.role} wait={wait(x.id)} tone={x.role === 'donga' ? 'donga' : undefined} />
              {e && <span class="rr-points rr-late">{plus(e.gained[x.id] ?? 0)}
                <small>{e.bets[x.id] === e.donga && x.id !== e.donga ? 'with a right bet' : ''}</small></span>}
            </li>
          );
        })}
      </ol>
      {v.phase === 'claim' && (
        <div class="rr-pile">
          <p>Suspects, unfold your chit and say who you are. It could be one of these, or the Donga.</p>
          <ul>{v.pot.map((k) => <li key={k}><b>{ROLES[k].name}</b><i lang="te">{ROLES[k].te}</i><small>{ROLES[k].means}</small></li>)}</ul>
          <p class="rr-count">{v.claimed} of {v.suspects} have said who they are</p>
        </div>
      )}
      {v.phase === 'accuse' && (
        <section class="rr-tells">
          <h2>{v.policeHere ? `${name(police.id)}, who is it?` : 'The Police is away. The room’s bets decide.'}</h2>
          {v.tells.length ? <ul>{v.tells.map((t, i) => <li key={t} style={{ '--i': i } as any}>{t}</li>)}</ul>
            : <p class="lead">No clues this time. Look at their faces.</p>}
        </section>
      )}
      {!e && <Timer s={s} conn={conn} />}
      <p class="count">Round {v.round} of {v.rounds}</p>
    </main>
  );
};

const Picked = () => (
  <svg class="tick" viewBox="0 0 24 24" aria-label="has decided"><circle cx="12" cy="12" r="12" /><path d="M6.5 12.5l3.7 3.7L17.5 8.5" /></svg>
);
