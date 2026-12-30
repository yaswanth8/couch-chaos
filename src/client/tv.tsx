// First, so a game's own styles come later and win.
import './tv.css';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { MAX_PLAYERS, MIN_PLAYERS, type RoomState } from '../shared/protocol.ts';
import { tvScreens } from '../games/tv.ts';
import type { Connection } from './connection.ts';
import { muted, play, setMuted, soundReady, unlockSound } from './sound.ts';
import { Crew, Cushion, ordinal, plus, Timer, useConnection, who } from './ui.tsx';

function App() {
  const conn = useConnection('tv');
  const s = conn.state;
  useSounds(s, conn);
  useKeys(conn);
  useEffect(() => {
    document.documentElement.dataset.game = s && s.stage !== 'lobby' && s.gameId ? s.gameId : 'lobby';
  }, [s?.stage, s?.gameId]);
  if (!s) return <main class="center"><h1>Looking for the server…</h1></main>;
  const Screen = s.gameId ? tvScreens[s.gameId] : undefined;
  return (
    <>
      {conn.status !== 'open' && <div class="banner" role="status">The server stopped. Check the window you started it from.</div>}
      {s.stage === 'lobby' && <Lobby s={s} conn={conn} />}
      {s.stage === 'intro' && <Intro s={s} conn={conn} />}
      {s.stage === 'game' && Screen && s.view && <Screen s={s} conn={conn} />}
      {s.stage === 'results' && <Results s={s} conn={conn} />}
      <Controls s={s} conn={conn} />
      {s.paused && (
        <div class="overlay">
          <h1>Paused</h1>
          <p>{s.paused === 'empty' ? 'Every phone is asleep. Wake one to carry on.' : 'Carry on from here or from the host’s phone.'}</p>
          <button class="big" onClick={() => conn.cmd({ c: 'resume' })}>Carry on</button>
        </div>
      )}
    </>
  );
}

function Lobby({ s, conn }: { s: RoomState; conn: Connection }) {
  const [help, setHelp] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const here = s.players.filter((p) => p.on).length;
  const seats = Array.from({ length: MAX_PLAYERS }, (_, i) => s.players.find((p) => p.seat === i));
  return (
    <main class="lobby">
      <section class="invite">
        <h1 class="logo">Couch Chaos</h1>
        {s.join && (
          <div class="ticket">
            <div class="qr" dangerouslySetInnerHTML={{ __html: s.join.qr }} />
            <div>
              <p class="lead">Scan to sit down</p>
              <p class="url">{s.join.url.replace('http://', '')}</p>
              <button class="link" onClick={() => setHelp(!help)}>{help ? 'Close help' : 'Phone can’t open it?'}</button>
            </div>
          </div>
        )}
      </section>
      {help && s.join ? (
        <section class="shelf help">
          <h2>If a phone can’t open the page</h2>
          <ol>
            <li>Put the phone on the same Wi-Fi as this laptop. Guest networks often block this.</li>
            <li>If Windows asks about Node.js, allow it on private networks.</li>
            {s.join.addresses.length > 1 && <li>Try another address, then scan again:</li>}
          </ol>
          {s.join.addresses.length > 1 && (
            <div class="addresses">
              {s.join.addresses.map((a) => (
                <button key={a.url} class={a.url === s.join!.url ? 'on' : ''} onClick={() => conn.cmd({ c: 'address', url: a.url })}>
                  {a.url.replace('http://', '')} <span>{a.label}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section class="shelf">
          <h2>{here < MIN_PLAYERS ? `${MIN_PLAYERS} phones needed to play` : 'Pick a game here or on the host’s phone'}</h2>
          <div class="games">
            {s.games.map((g) => (
              <button key={g.id} class="game" data-game={g.id} disabled={here < MIN_PLAYERS} onClick={() => conn.cmd({ c: 'start', game: g.id })}>
                <strong>{g.name}</strong>
                <span>{g.tagline}</span>
                <small>About {g.minutes} minutes</small>
              </button>
            ))}
          </div>
          {s.notice && <p class="notice" role="status">{s.notice}</p>}
        </section>
      )}
      <section class="couch" aria-label="Players">
        <div class="couch-back" />
        <div class="couch-seats">
          {seats.map((p, i) => (
            <div key={p?.id ?? i} class={`couch-seat ${p ? 'taken' : ''}`}>
              {p && (
                <button class="sitter" title={`Remove ${p.name}`} onClick={() => setRemoving(removing === p.id ? null : p.id)}>
                  <Cushion p={p} size="8.4rem" />
                </button>
              )}
            </div>
          ))}
        </div>
        <div class="couch-base">
          {seats.map((p, i) => (
            <div key={i} class="label">
              {p && removing === p.id
                ? <button class="remove" onClick={() => { void conn.cmd({ c: 'kick', player: p.id }); setRemoving(null); }}>Remove?</button>
                : p && <><b>{p.name}</b><span>{!p.on ? 'away' : p.party ? `${p.party} pts` : p.host ? 'host' : ''}</span></>}
            </div>
          ))}
        </div>
        <i class="arm left" /><i class="arm right" /><i class="leg left" /><i class="leg right" />
      </section>
    </main>
  );
}

function Intro({ s, conn }: { s: RoomState; conn: Connection }) {
  const g = s.games.find((x) => x.id === s.gameId)!;
  return (
    <main class="intro">
      <h1>{g.name}</h1>
      <ul>{g.howTo.map((l) => <li key={l}>{l}</li>)}</ul>
      <Crew s={s} ids={s.players.map((p) => p.id)} done={s.ready} />
      <Timer s={s} conn={conn} />
    </main>
  );
}

function Results({ s, conn }: { s: RoomState; conn: Connection }) {
  const rows = s.results ?? [];
  const tonight = [...s.players].sort((a, b) => b.party - a.party);
  return (
    <main class="results">
      <h1>{rows[0] && who(s, rows[0].id)
        ? rows.filter((r) => r.place === 1).length > 1 ? 'It’s a tie' : `${who(s, rows[0].id)!.name} wins`
        : 'That’s the game'}</h1>
      <ol class="board">
        {rows.map((r) => {
          const p = who(s, r.id);
          return p && (
            <li key={r.id} class={r.place === 1 ? 'first' : ''}>
              <span class="place">{ordinal(r.place)}</span>
              <Cushion p={p} size="4.4rem" />
              <b>{p.name}</b>
              <span>{r.points}</span>
              <em>{plus(r.party)}</em>
            </li>
          );
        })}
      </ol>
      <aside>
        <h2>Party points tonight</h2>
        <ol>{tonight.map((p) => <li key={p.id}><b>{p.name}</b><span>{p.party}</span></li>)}</ol>
        <button class="big" onClick={() => conn.cmd({ c: 'lobby' })}>Pick the next game</button>
      </aside>
    </main>
  );
}

function Controls({ s, conn }: { s: RoomState; conn: Connection }) {
  const [, redraw] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const playing = s.stage === 'game' || s.stage === 'intro';
  const full = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
  return (
    <nav class="controls">
      {playing && !s.paused && <button onClick={() => conn.cmd({ c: 'pause' })}>Pause</button>}
      {playing && <button onClick={() => conn.cmd({ c: 'skip' })}>Skip ahead</button>}
      {playing && (leaving
        ? <button class="warn" onClick={() => { setLeaving(false); void conn.cmd({ c: 'lobby' }); }}>End this game?</button>
        : <button onClick={() => { setLeaving(true); setTimeout(() => setLeaving(false), 4000); }}>Quit game</button>)}
      <button onClick={() => { const on = soundReady() && !muted; unlockSound(); setMuted(on); setTimeout(() => redraw((n) => n + 1), 80); }}>
        {soundReady() && !muted ? 'Sound off' : 'Sound on'}
      </button>
      <button onClick={full}>Full screen</button>
    </nav>
  );
}

function useKeys(conn: Connection) {
  useEffect(() => {
    const unlock = () => unlockSound();
    addEventListener('pointerdown', unlock);
    const key = (e: KeyboardEvent) => {
      unlockSound();
      if (e.repeat || e.target instanceof HTMLButtonElement) return;
      if (e.key === ' ') { e.preventDefault(); void conn.cmd({ c: conn.state?.paused ? 'resume' : 'pause' }); }
      if (e.key === 'ArrowRight') void conn.cmd({ c: 'skip' });
    };
    addEventListener('keydown', key);
  }, []);
}

function useSounds(s: RoomState | null, conn: Connection) {
  const last = useRef({ phase: -1, players: 0, tick: -1 });
  useEffect(() => {
    if (!s) return;
    const l = last.current;
    if (l.phase >= 0) {
      if (s.players.length > l.players) play.sit();
      else if (s.phase !== l.phase) {
        if (s.stage === 'results') play.win();
        else if (s.phaseName === 'flash') play.flash();
        else if (s.phaseName === 'reveal') play.reveal();
        else if (s.stage === 'game' && s.phaseName !== 'ready' && s.phaseName !== 'snap') play.next();
      }
    }
    l.phase = s.phase;
    l.players = s.players.length;
  }, [s?.phase, s?.players.length]);
  useEffect(() => {
    if (!s || s.paused || s.deadline === null || (s.duration ?? 0) < 15_000) return;
    const t = setInterval(() => {
      const left = Math.ceil((s.deadline! - conn.serverNow()) / 1000);
      if (left > 0 && left <= 5 && left !== last.current.tick) play.tick();
      last.current.tick = left;
    }, 100);
    return () => clearInterval(t);
  }, [s?.deadline, s?.paused]);
}

render(<App />, document.getElementById('app')!);
