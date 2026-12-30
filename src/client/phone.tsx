// First, so a game's own styles come later and win.
import './phone.css';
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { MIN_PLAYERS, NAME_LIMIT, type PublicPlayer, type RoomState } from '../shared/protocol.ts';
import { phoneScreens } from '../games/phone.ts';
import type { Connection } from './connection.ts';
import { Cushion, ordinal, useConnection } from './ui.tsx';

const REFUSED = {
  full: 'The couch is full. Eight people are already playing.',
  'name-taken': 'Someone here already has that name. Try another.',
  'bad-name': 'Type a name first.',
  unknown: 'Type your name to sit down.',
  kicked: 'You were removed from the couch. You can sit down again.',
};

function App() {
  const conn = useConnection('phone');
  const s = conn.state;
  useEffect(() => {
    document.documentElement.dataset.game = s && s.stage !== 'lobby' && s.gameId ? s.gameId : 'lobby';
  }, [s?.stage, s?.gameId]);

  if (conn.status === 'join') return <Join conn={conn} />;
  if (conn.status === 'replaced') {
    return (
      <main class="center">
        <h1>Open somewhere else</h1>
        <p>Your seat is being used on another page or tab.</p>
        <button class="big" onClick={() => conn.reclaim()}>Play on this one</button>
      </main>
    );
  }
  const me = s?.players.find((p) => p.id === s.you);
  if (!s || !me) return <main class="center"><p>Finding the couch…</p></main>;
  return (
    <>
      {conn.status !== 'open' && <div class="banner" role="status">Reconnecting. Your seat is safe.</div>}
      <Room s={s} me={me} conn={conn} />
      {s.paused && (
        <div class="overlay">
          <h1>Paused</h1>
          {me.host ? <button class="big" onClick={() => conn.cmd({ c: 'resume' })}>Carry on</button> : <p>The host can start it again.</p>}
        </div>
      )}
    </>
  );
}

function Join({ conn }: { conn: Connection }) {
  const [name, setName] = useState(conn.savedName());
  return (
    <main class="center join">
      <h1 class="logo">Couch Chaos</h1>
      <form onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur?.(); conn.join(name); }}>
        <label for="name">Your name</label>
        <input id="name" value={name} maxLength={NAME_LIMIT} autocomplete="off" autocapitalize="words" enterkeyhint="go"
          onInput={(e) => setName(e.currentTarget.value)} />
        {conn.refusal && <p class="problem" role="alert">{REFUSED[conn.refusal]}</p>}
        <button class="big" type="submit">Sit down</button>
      </form>
    </main>
  );
}

function Room({ s, me, conn }: { s: RoomState; me: PublicPlayer; conn: Connection }) {
  const game = s.games.find((g) => g.id === s.gameId);
  if (s.stage === 'lobby') return <Lobby s={s} me={me} conn={conn} />;
  if (s.stage === 'intro' && game) {
    const ready = s.ready.includes(me.id);
    return (
      <main class="intro">
        <h1>{game.name}</h1>
        <ul>{game.howTo.map((l) => <li key={l}>{l}</li>)}</ul>
        <div class="foot">
          <button class="big" disabled={ready} onClick={() => conn.cmd({ c: 'ready' })}>{ready ? 'Waiting for the others' : 'I’m ready'}</button>
          {me.host && <button class="quiet" onClick={() => conn.cmd({ c: 'skip' })}>Start without waiting</button>}
        </div>
      </main>
    );
  }
  if (s.stage === 'results') return <Results s={s} me={me} conn={conn} />;
  const Screen = s.gameId ? phoneScreens[s.gameId] : undefined;
  return (
    <>
      <header class="top">
        <Cushion p={me} size="2.6rem" faded={false} />
        <span class="top-name">{me.name}</span>
        <span class="top-points">{me.points}</span>
        {me.host && <button class="quiet small" onClick={() => conn.cmd({ c: 'pause' })}>Pause</button>}
      </header>
      {Screen && s.view ? <Screen s={s} me={me} conn={conn} act={(a) => conn.act(a)} /> : <main class="center"><p>Dealing you in…</p></main>}
    </>
  );
}

function Lobby({ s, me, conn }: { s: RoomState; me: PublicPlayer; conn: Connection }) {
  const here = s.players.filter((p) => p.on).length;
  const host = s.players.find((p) => p.host);
  return (
    <main class="lobby">
      <div class="seat">
        <Cushion p={me} size={me.host ? '4rem' : '11rem'} faded={false} />
        <h1>{me.name}</h1>
        <p>{me.party ? `${me.party} party points` : 'You’re on the couch.'}</p>
      </div>
      {s.notice && <p class="notice">{s.notice}</p>}
      {me.host ? (
        <section class="pick">
          <h2>{here < MIN_PLAYERS ? `${MIN_PLAYERS - here} more to start` : 'Pick a game'}</h2>
          {s.games.map((g) => (
            <button key={g.id} class="game" disabled={here < MIN_PLAYERS} data-game={g.id} onClick={() => conn.cmd({ c: 'start', game: g.id })}>
              <strong>{g.name}</strong><span>{g.tagline}</span>
            </button>
          ))}
        </section>
      ) : <p class="wait">{host?.name} picks the game.</p>}
    </main>
  );
}

function Results({ s, me, conn }: { s: RoomState; me: PublicPlayer; conn: Connection }) {
  const mine = s.results?.find((r) => r.id === me.id);
  return (
    <main class="center">
      <Cushion p={me} size="9rem" faded={false} />
      {mine ? (
        <>
          <h1>You came {ordinal(mine.place)}</h1>
          <p>{mine.points} points. That’s {mine.party} party points, {me.party} tonight.</p>
        </>
      ) : <h1>You’re in for the next one</h1>}
      {me.host ? <button class="big" onClick={() => conn.cmd({ c: 'lobby' })}>Pick the next game</button>
        : <p>{s.players.find((p) => p.host)?.name} picks what’s next.</p>}
    </main>
  );
}

render(<App />, document.getElementById('app')!);
