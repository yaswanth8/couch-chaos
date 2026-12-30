import { useEffect, useReducer } from 'preact/hooks';
import { Cushion, ordinal, plus, who, type TvScreen } from '../../client/ui.tsx';
import type { Connection } from '../../client/connection.ts';
import type { RoomState } from '../../shared/protocol.ts';
import { LANGUAGE } from './content.ts';
import type { CinemaCharadesView } from './server.ts';
import './style.css';

export const CinemaCharadesTv: TvScreen = ({ s, conn }) => {
  const v = s.view as CinemaCharadesView;
  const actor = who(s, v.actor);
  const name = actor?.name ?? 'The actor';
  const f = v.film;
  const seats = s.players.filter((p) => p.playing && p.id !== v.actor);
  return (
    <main class={`cc-house cc-${v.phase}`}>
      <div class="cc-stage">
        <section class="cc-screen">
          {v.phase === 'reveal' && f ? (
            <div class="cc-title">
              <h1 class={f.title.length > 22 ? 'cc-long' : ''}>{f.title}</h1>
              <p class="cc-script" lang={f.lang}>{f.script}</p>
              <p>{f.meaning ? `“${f.meaning}”. ` : ''}{LANGUAGE[f.lang]}, {f.year}</p>
            </div>
          ) : v.phase === 'act' && (
            <>
              <Leader s={s} conn={conn} />
              <div class="cc-clues">
                <h1>What film is {name} acting?</h1>
                <p class="cc-blanks" aria-hidden="true">{Array.from({ length: v.words }, (_, i) => <i key={i} />)}</p>
                <p class="cc-clue">{LANGUAGE[v.lang]}, {v.words} {v.words === 1 ? 'word' : 'words'}</p>
              </div>
            </>
          )}
        </section>
        <Curtain side="left" />
        <Curtain side="right" />
        <svg class="cc-valance" viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true">
          <path class="cc-trim" d={`M0 0H100V5${Array.from({ length: 10 }, (_, i) => `Q${95 - i * 10} 12.6 ${90 - i * 10} 5`).join('')}Z`} />
          <path class="cc-cloth" d={`M0 0H100V4${Array.from({ length: 10 }, (_, i) => `Q${95 - i * 10} 11.4 ${90 - i * 10} 4`).join('')}Z`} />
        </svg>
        {v.phase === 'up' && actor && (
          <div class="cc-next">
            <Cushion p={actor} size="15rem" faded={false} />
            <h1>{actor.name}, you’re up</h1>
            <p class="lead">Your film is on your phone. Everyone else, get ready to type.</p>
          </div>
        )}
      </div>
      <div class="cc-seats">
        {v.phase === 'reveal' && actor && (
          <div class="cc-seat cc-star">
            <Cushion p={actor} size="6.4rem" named />
            <span class="cc-mark">{plus(v.gained?.[actor.id] ?? 0)}</span>
          </div>
        )}
        {seats.map((p) => {
          const place = v.got.indexOf(p.id);
          return (
            <div key={p.id} class={`cc-seat ${place >= 0 ? 'cc-has' : ''}`}>
              <Cushion p={p} size="6.4rem" named />
              <span class="cc-mark">{place < 0 ? (v.phase === 'reveal' ? 'No points' : v.phase === 'act' ? 'Guessing' : '') : v.phase === 'reveal' ? plus(v.gained?.[p.id] ?? 0) : `${ordinal(place + 1)} to get it`}</span>
            </div>
          );
        })}
      </div>
      <p class="count">{v.turn} of {v.turns}</p>
    </main>
  );
};

/** Pleated cloth with a gold hem. It draws aside when the acting starts. */
const Curtain = ({ side }: { side: 'left' | 'right' }) => (
  <svg class={`cc-curtain cc-curtain-${side}`} viewBox="0 0 80 100" preserveAspectRatio="none" aria-hidden="true">
    {Array.from({ length: 8 }, (_, i) => (
      <g key={i}>
        <path class={i % 2 ? 'cc-fold' : 'cc-cloth'} d={`M${i * 10} 0h10.3v96q-5.1 5 -10.3 0z`} />
        <path class="cc-trim" d={`M${i * 10} 92q5.1 5 10.3 0v3q-5.1 5 -10.3 0z`} />
      </g>
    ))}
  </svg>
);

/** The countdown from the start of an old film reel. */
function Leader({ s, conn }: { s: RoomState; conn: Connection }) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const t = setInterval(() => tick(0), 100);
    return () => clearInterval(t);
  }, []);
  const ms = Math.max(0, (s.paused ? s.remaining : (s.deadline ?? 0) - conn.serverNow()) ?? 0);
  const part = Math.min(1, ms / (s.duration || 1));
  const left = Math.ceil(ms / 1000);
  return (
    <div class={`cc-leader ${left <= 10 ? 'cc-low' : ''}`} role="timer" aria-label={`${left} seconds left`}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle class="cc-disc" cx="100" cy="100" r="96" />
        <circle class="cc-pie" cx="100" cy="100" r="48" pathLength={1} stroke-dasharray={`${part} 2`} transform="rotate(-90 100 100)" />
        <path class="cc-cross" d="M100 0V200M0 100H200" />
        <circle class="cc-ring" cx="100" cy="100" r="94" /><circle class="cc-ring" cx="100" cy="100" r="76" />
        <circle class="cc-hub" cx="100" cy="100" r="56" />
        <text x="100" y="104" text-anchor="middle" dominant-baseline="central">{left}</text>
      </svg>
    </div>
  );
}
