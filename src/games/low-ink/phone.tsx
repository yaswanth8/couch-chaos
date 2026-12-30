import { useEffect, useRef, useState } from 'preact/hooks';
import type { Connection } from '../../client/connection.ts';
import { buzz, plus, Timer, who, type PhoneScreen } from '../../client/ui.tsx';
import { an } from './words.ts';
import { DOT_COST, GRID, strokeCost, TANK } from './ink.ts';
import type { LowInkView } from './server.ts';
import { LINE } from './sketch.tsx';

export const LowInkPhone: PhoneScreen = ({ s, me, act, conn }) => {
  const v = s.view as LowInkView;
  if (v.phase === 'draw') {
    if (!v.draw) return <main class="center"><h1>You’re in soon</h1><p>Everyone is drawing. You’ll guess what they made.</p></main>;
    if (v.draw.done) return <main class="center"><h1>Pen down</h1><p>You saved {v.draw.left}% of your ink. The TV will show if anyone can tell what it is.</p></main>;
    return <Pad key={`${v.round}${v.draw.word}`} word={v.draw.word} saved={v.draw.strokes} conn={conn} timer={<Timer s={s} conn={conn} />} />;
  }
  const d = v.show!;
  const artist = who(s, d.artist)?.name ?? 'Someone';
  if (v.phase === 'reveal') {
    const got = d.gained?.[me.id] ?? 0;
    return (
      <main class="center">
        <h1>{plus(got)}</h1>
        <p>{d.artist === me.id ? (got ? 'They could tell.' : 'Nobody could tell.') : got ? 'You got it.' : 'Not that one.'} It was: {d.options[d.answer!]}.</p>
      </main>
    );
  }
  if (d.artist === me.id) return <main class="center"><h1>That’s yours</h1><p>Don’t give it away. It’s {an(d.options[d.answer!])}.</p><Timer s={s} conn={conn} /></main>;
  return (
    <main class="guess">
      <p>What did {artist} draw?</p>
      <div class="choices">
        {d.options.map((o, i) => (
          <button key={o} class={d.mine === i ? 'on' : ''} aria-pressed={d.mine === i} disabled={!d.canGuess}
            onClick={() => { buzz(15); void act({ k: 'guess', i }); }}>{o}</button>
        ))}
      </div>
      <Timer s={s} conn={conn} />
    </main>
  );
};

/**
 * The drawing pad. Lines appear at once and are sent in the background.
 * `sent` tracks what the server has confirmed, so anything lost on the way goes again.
 */
function Pad({ word, saved, conn, timer }: { word: string; saved: number[][]; conn: Connection; timer: any }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [left, setLeft] = useState(100);
  const [stopping, setStopping] = useState(false);
  const pad = useRef({
    strokes: saved.map((x) => [...x]), sent: saved.map((x) => x.length),
    used: 0, pointer: null as number | null, busy: false, stopped: false,
  }).current;

  const paint = () => {
    const c = canvas.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    const k = c.width / GRID;
    g.clearRect(0, 0, c.width, c.height);
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#1c2a6b';
    g.lineWidth = LINE * k;
    for (const s of pad.strokes) {
      g.beginPath();
      g.moveTo(s[0] * k, s[1] * k);
      if (s.length === 2) g.lineTo(s[0] * k + 0.1, s[1] * k);
      for (let i = 2; i < s.length; i += 2) g.lineTo(s[i] * k, s[i + 1] * k);
      g.stroke();
    }
  };
  const meter = () => setLeft(Math.max(0, Math.round(100 * (1 - pad.used / TANK))));

  const flush = async (): Promise<void> => {
    if (pad.busy) return;
    pad.busy = true;
    try {
      for (let s = 0; s < pad.strokes.length; s++) {
        while ((pad.sent[s] ?? 0) < pad.strokes[s].length) {
          const from = pad.sent[s] ?? 0;
          const p = pad.strokes[s].slice(from, from + 1000);
          const ok = await conn.act({ k: 'ink', s, from, p });
          if (!ok) {
            // Refused while paused, or the server is missing an earlier piece. Go by what it has and try again.
            const has = (conn.state?.view as LowInkView | null)?.draw?.strokes;
            if (has) pad.sent = has.map((x) => x.length);
            return;
          }
          pad.sent[s] = from + p.length;
        }
      }
    } finally { pad.busy = false; }
  };

  useEffect(() => {
    for (const s of pad.strokes) {
      pad.used += DOT_COST;
      for (let i = 2; i < s.length; i += 2) pad.used += strokeCost(s.slice(i - 2, i), s[i], s[i + 1]);
    }
    meter();
    const c = canvas.current!;
    const fit = () => {
      const size = Math.round(c.clientWidth * Math.min(3, devicePixelRatio || 1));
      if (size && c.width !== size) { c.width = c.height = size; }
      paint();
    };
    fit();
    addEventListener('resize', fit);
    const t = setInterval(() => void flush(), 120);
    return () => { removeEventListener('resize', fit); clearInterval(t); };
  }, []);

  const add = (e: PointerEvent, first: boolean) => {
    const box = canvas.current!.getBoundingClientRect();
    const at = (v: number) => Math.max(0, Math.min(GRID, Math.round(v)));
    const x = at(((e.clientX - box.left) / box.width) * GRID);
    const y = at(((e.clientY - box.top) / box.height) * GRID);
    if (first) { pad.strokes.push([]); pad.used += DOT_COST; }
    const s = pad.strokes[pad.strokes.length - 1];
    const cost = strokeCost(s, x, y);
    if (!first && cost < 7) return;
    if (pad.used + cost > TANK) {
      pad.used = TANK;
      // The server ends the drawing when this point overflows its tank too.
      s.push(x, y);
      pad.stopped = true;
      pad.pointer = null;
      buzz([30, 40, 30]);
      return;
    }
    pad.used += cost;
    s.push(x, y);
  };
  const down = (e: PointerEvent) => {
    if (pad.pointer !== null || pad.stopped) return;
    e.preventDefault();
    pad.pointer = e.pointerId;
    canvas.current!.setPointerCapture(e.pointerId);
    add(e, true); paint(); meter();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pad.pointer) return;
    const all = e.getCoalescedEvents?.() ?? [];
    for (const x of all.length ? all : [e]) { if (pad.pointer === null) break; add(x, false); }
    paint(); meter();
  };
  const up = (e: PointerEvent) => { if (e.pointerId === pad.pointer) pad.pointer = null; };

  const stop = async () => {
    pad.stopped = true;
    setStopping(true);
    // Everything drawn must land before the drawing closes.
    for (let i = 0; i < 40 && pad.strokes.some((s, j) => (pad.sent[j] ?? 0) < s.length); i++) {
      await flush();
      await new Promise((r) => setTimeout(r, 50));
    }
    const ok = await conn.act({ k: 'done' });
    if (!ok) { pad.stopped = false; setStopping(false); }
  };

  return (
    <main class="draw">
      <div class="draw-top"><p>Draw this</p><h1>{word}</h1></div>
      <div class="tank" role="meter" aria-label="Ink left" aria-valuenow={left} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ transform: `scaleX(${left / 100})` }} /><span>{left}% ink left</span>
      </div>
      <canvas ref={canvas} class="paper" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <button class="big" disabled={stopping || !pad.strokes.length} onClick={() => void stop()}>
        {pad.strokes.length ? `Stop here and save ${left}%` : 'Start drawing'}
      </button>
      {timer}
    </main>
  );
}
