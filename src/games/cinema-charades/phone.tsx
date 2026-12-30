import { useEffect, useReducer, useRef, useState } from 'preact/hooks';
import type { Connection } from '../../client/connection.ts';
import { buzz, ordinal, plus, Timer, who, type PhoneScreen } from '../../client/ui.tsx';
import type { RoomState } from '../../shared/protocol.ts';
import { LANGUAGE } from './content.ts';
import { search } from './search.ts';
import type { CinemaCharadesView } from './server.ts';
import './style.css';

const words = (n: number) => `${n} ${n === 1 ? 'word' : 'words'}`;

/** Letters in the longest word. The title is sized so that it never breaks inside a word. */
const longest = (title: string) => Math.max(...title.split(' ').map((w) => w.length));

export const CinemaCharadesPhone: PhoneScreen = ({ s, me, act, conn }) => {
  const v = s.view as CinemaCharadesView;
  const actor = who(s, v.actor)?.name ?? 'They';
  const f = v.film;

  if (v.phase === 'reveal' && f) {
    const got = v.gained?.[me.id] ?? 0;
    const mine = v.actor === me.id;
    return (
      <main class="center">
        <h1>{plus(got)}</h1>
        <p>{mine ? (v.got.length ? `${v.got.length} of them got it.` : 'Nobody got it. Tough film.')
          : got ? `You were ${ordinal(v.got.indexOf(me.id) + 1)} to get it.` : 'You didn’t get this one.'}</p>
        <div class="cc-slip">
          <h2>{f.title}</h2>
          <p class="cc-script" lang={f.lang}>{f.script}</p>
          {f.meaning && <p>{f.meaning}</p>}
        </div>
      </main>
    );
  }
  if (f) {
    return (
      <main class="cc-actor">
        <p>{v.phase === 'up' ? 'You’re up. Stand where everyone can see you.' : 'Act it out. No words, no sounds.'}</p>
        <div class="cc-slip">
          <h1 style={{ '--longest': longest(f.title) } as any}>{f.title}</h1>
          <p class="cc-script" lang={f.lang}>{f.script}</p>
          {f.meaning && <p>It means: {f.meaning}</p>}
          <p>{LANGUAGE[f.lang]}, {f.year}</p>
        </div>
        <p class="cc-count" role="status">{v.phase === 'up' ? 'Keep your phone to yourself.' : v.got.length ? `${v.got.length} got it so far` : 'Nobody has it yet'}</p>
        <Timer s={s} conn={conn} />
      </main>
    );
  }
  const place = v.got.indexOf(me.id);
  if (place >= 0) {
    return (
      <main class="center">
        <h1>You got it</h1>
        <p>You were {ordinal(place + 1)}. Don’t say it out loud, the others are still guessing.</p>
        <Timer s={s} conn={conn} />
      </main>
    );
  }
  return <Guess key={v.turn} s={s} v={v} actor={actor} act={act} conn={conn} />;
};

/** The top half has everything, because the keyboard covers the rest. */
function Guess({ s, v, actor, act, conn }: {
  s: RoomState; v: CinemaCharadesView; actor: string; act: (a: unknown) => Promise<boolean>; conn: Connection;
}) {
  const [typed, setTyped] = useState('');
  const [sending, setSending] = useState(false);
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = setInterval(() => tick(0), 200);
    return () => clearInterval(t);
  }, []);
  const tried = v.me?.tried ?? [];
  const last = tried.length;
  useEffect(() => { if (last) buzz([30, 40, 30]); }, [last]);

  const remaining = s.paused ? s.remaining ?? 0 : (s.deadline ?? 0) - conn.serverNow();
  const wait = v.phase === 'act' && last ? Math.ceil(((v.me?.waitUntil ?? 0) - ((s.duration ?? 0) - remaining)) / 1000) : 0;
  const found = search(typed);
  const closed = v.phase !== 'act' || wait > 0 || sending;
  return (
    <main class="cc-guess">
      <div class="cc-entry">
        <input ref={box} type="text" value={typed} aria-label="Type any bit of the title" placeholder="Any bit of the title"
          autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck={false} enterkeyhint="done" maxLength={60}
          onInput={(e) => setTyped(e.currentTarget.value)} />
        {typed && <button aria-label="Clear" onPointerDown={(e) => e.preventDefault()} onClick={() => { setTyped(''); box.current?.focus(); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" /></svg>
        </button>}
      </div>
      <p class={`cc-say ${wait > 0 ? 'cc-no' : ''}`}>
        <span role="status">{wait > 0 ? `Not that one. Wait ${wait}.` : v.phase === 'up' ? `${actor} is getting up to act` : `${actor} is acting: ${LANGUAGE[v.lang]}, ${words(v.words)}`}</span>
        {/* The keyboard covers the clock below. */}
        {v.phase === 'act' && <b aria-hidden="true">{Math.max(0, Math.ceil(remaining / 1000))}s</b>}
      </p>
      {found.length > 0 ? (
        <ul class="cc-found">
          {found.map((f) => {
            const no = tried.includes(f.id);
            return (
              <li key={f.id}>
                {/* Keeps the keyboard open after a wrong guess. */}
                <button class={no ? 'cc-tried' : ''} disabled={closed || no} onPointerDown={(e) => e.preventDefault()}
                  onClick={() => { buzz(15); setSending(true); void act({ k: 'guess', film: f.id }).then(() => setSending(false)); }}>
                  <b>{f.title}</b>{no ? <span>Not it</span> : f.title.length < 22 && <span class="cc-script" lang={f.lang}>{f.script}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p class="cc-hint">{typed.trim() ? 'No film like that here. Try another bit of the title.' : 'Films show up here as you type. Tap one to guess. Spelling doesn’t matter.'}</p>
      )}
      <Timer s={s} conn={conn} />
    </main>
  );
}
