import { useEffect, useReducer } from 'preact/hooks';
import type { Connection } from '../../client/connection.ts';
import { Cushion, plus, Timer, who, type TvScreen } from '../../client/ui.tsx';
import type { RoomState } from '../../shared/protocol.ts';
import { Picture } from './picture.tsx';
import { spread, TOGETHER_BONUS } from './rules.ts';
import type { Kind, Scene } from './scene.ts';
import type { SameSecondView } from './server.ts';
import './style.css';

const REALLY: Record<Kind, string> = {
  countdown: 'Zero was at', ball: 'It rolled out at', snail: 'Lunch began at', kettle: 'It screamed at', feels: 'The clock says',
  sneeze: 'The choo was at', lift: 'The doors opened at', whistles: 'The third whistle was at', balloon: 'It popped at', piano: 'It landed at',
  song: 'The word was at', chai: 'The glass was full at', silence: '', loading: 'It hit 100% at',
};
const secs = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

export const SameSecondTv: TvScreen = ({ s, conn }) => {
  const v = s.view as SameSecondView;
  return (
    <main class="stage ss-stage">
      {v.reveal ? <Reveal r={v.reveal} s={s} scene={v.scene!} /> : (
        <>
          <p class="ss-line">{v.line}</p>
          <Moving key={v.round} s={s} conn={conn} scene={v.scene!} line={v.line} />
          <h1 class="ss-tap">{v.tap}</h1>
          {/* No timer once it starts: it would be a clock to count by. */}
          {v.phase === 'setup' ? <Timer s={s} conn={conn} /> : <p class="ss-quiet">No talking, no humming, no counting out loud.</p>}
        </>
      )}
      <p class="count">{v.round} of {v.rounds}</p>
    </main>
  );
};

function Moving({ s, conn, scene, line }: { s: RoomState; conn: Connection; scene: Scene; line: string }) {
  const [, frame] = useReducer((n: number) => n + 1, 0);
  const go = s.phaseName === 'go';
  useEffect(() => {
    if (!go) return;
    let id = requestAnimationFrame(function next() { frame(0); id = requestAnimationFrame(next); });
    return () => cancelAnimationFrame(id);
  }, [go]);
  const left = s.paused ? s.remaining! : s.deadline! - conn.serverNow();
  return <Picture scene={scene} line={line} t={go ? Math.max(0, s.duration! - left) : 0} />;
}

/** The timeline is this many rem wide. */
const WIDE = 90, GAP = 9.8, SWEEP_S = 2.4;

function Reveal({ r, s, scene }: { r: NonNullable<SameSecondView['reveal']>; s: RoomState; scene: Scene }) {
  const missed = r.missed.map((id) => who(s, id)?.name).filter(Boolean);
  const noTap = missed.length > 0 && <p class="ss-missed">No tap from {missed.join(', ')}.</p>;
  if (!r.taps.length) return <><h1 class="huge">Nobody tapped</h1><p class="lead">The moment came and went. Very relaxed of you.</p></>;
  const first = r.taps[0].ms, last = r.taps.at(-1)!.ms;
  // The taps set the scale. If the real moment is far from all of them, it waits at the edge with an arrow.
  const room = Math.max(1500, last - first) * 0.4;
  const far = r.moment === null ? 0 : r.moment > last + room ? 1 : r.moment < first - room ? -1 : 0;
  const all = [first, last, ...(r.moment === null || far ? [] : [r.moment])];
  const lo = Math.min(...all), hi = Math.max(...all), span = Math.max(1500, hi - lo);
  const x = (ms: number) => 6 + (WIDE - 12) * ((ms - (lo + hi) / 2) / span + 0.5);
  const real = far ? (far > 0 ? WIDE - 1 : 1) : x(r.moment ?? 0);
  const seats = spread(r.taps.map((t) => x(t.ms)), GAP, 5, WIDE - 5);
  const label = (at: number) => Math.min(WIDE - 12, Math.max(12, at));
  const late = (at: number) => `${(at / WIDE) * SWEEP_S}s`;
  return (
    <>
      <h1>{r.together ? 'Same second!' : r.middle === null ? 'One lonely tap' : `${((last - first) / 1000).toFixed(1)} seconds apart`}</h1>
      <p class="lead">{r.together ? `All within half a second. ${plus(TOGETHER_BONUS)} each, already added.`
        : r.middle === null ? 'There was nobody to match, so no points.' : 'Closest to the middle tap scores most.'}</p>
      <div class={`ss-timeline ${r.together ? 'together' : ''}`}>
        <svg viewBox={`0 0 ${WIDE} 32`} aria-hidden="true">
          <path class="ss-axis" d={`M0 22H${WIDE}`} />
          {r.taps.map((t, i) => (
            <g key={t.id} class="ss-stalk" style={{ animationDelay: late(x(t.ms)) }}>
              <path d={`M${seats[i]} 13.6V15.6L${x(t.ms)} 20.5V22`} /><circle cx={x(t.ms)} cy="22" r=".75" />
            </g>
          ))}
          {r.moment !== null && <path class="ss-really" d={far ? `M${real - far} 30.2H${real}M${real - far} 29.2L${real} 30.2L${real - far} 31.2` : `M${real} 22V28.6`} />}
          {r.middle !== null && <path class="ss-middle" d={`M${x(r.middle)} 20V24.5`} />}
        </svg>
        <i class="ss-sweep" />
        {r.taps.map((t, i) => {
          const p = who(s, t.id);
          return p && (
            <div key={t.id} class="ss-tapper" style={{ left: `${seats[i]}rem`, animationDelay: late(x(t.ms)) }}>
              <em>{plus(t.points + (r.together ? TOGETHER_BONUS : 0))}</em>
              <Cushion p={p} size="7.8rem" named faded={false} />
            </div>
          );
        })}
        {r.middle !== null && <b class="ss-mark" style={{ left: `${label(x(r.middle))}rem` }}>The middle, {secs(r.middle)}</b>}
        {r.moment !== null && <span class="ss-truth" style={{ left: `${label(real)}rem` }}>{REALLY[scene.kind]} {secs(r.moment)}</span>}
      </div>
      {noTap}
    </>
  );
}
