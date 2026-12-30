import { FIRST_WHISTLE, SONGS, type Scene } from './scene.ts';

const INK = '#0d3b36', PAPER = '#fffaf0', RED = '#d92d56', YELLOW = '#ffd43b';
/** How long the eye takes to shut. */
const BLINK_MS = 220;
const SKY: Record<Scene['kind'], string> = {
  countdown: '#1b2559', ball: '#bfe3ff', snail: '#d3ecA0', kettle: '#ffd3a1', feels: PAPER, sneeze: '#ffd0dc', lift: '#d9d2f2',
  whistles: '#ffe48a', balloon: '#bfe3ff', piano: '#ffe0bd', song: '#ffd43b', chai: '#f7c9b0', silence: '#e4e0ee', loading: '#d5dde6',
};
const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** What happens, `t` milliseconds in. The eye shuts over it before the end, so the end is never seen. */
export function Picture({ scene, t, line }: { scene: Scene; t: number; line: string }) {
  // The wall does the hiding for the ball.
  const shut = scene.kind === 'ball' ? 0 : clamp((t - scene.hide) / BLINK_MS);
  return (
    <div class="ss-picture" style={{ background: SKY[scene.kind] }}>
      {shut < 1 && (scene.kind === 'song' ? <Lyrics scene={scene} t={t} /> : (
        <svg viewBox="0 0 1000 420" aria-hidden="true">{draw(scene, t, line)}</svg>
      ))}
      {shut > 0 && <Lids shut={shut} />}
    </div>
  );
}

const LASHES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
function Lids({ shut }: { shut: number }) {
  const top = -200 + 340 * shut, low = 440 - 300 * shut;
  return (
    <svg viewBox="0 0 1000 420" preserveAspectRatio="none" role="img" aria-label="The eye is shut">
      <path d={`M-10 440V${low}Q500 ${low + 200} 1010 ${low}V440Z`} fill="#a8e4dc" />
      <path d={`M-10 -10V${top}Q500 ${top + 200} 1010 ${top}V-10Z`} fill="#4fae9f" />
      <path d={`M-10 ${top}Q500 ${top + 200} 1010 ${top}`} fill="none" stroke={INK} stroke-width="14" />
      {LASHES.map((u) => {
        const x = -10 + 1020 * u, y = top + 400 * u * (1 - u);
        return <path key={u} d={`M${x} ${y}l${(u - 0.5) * 90} 62`} stroke={INK} stroke-width="13" stroke-linecap="round" />;
      })}
    </svg>
  );
}

function Lyrics({ scene, t }: { scene: Scene; t: number }) {
  const { words } = SONGS[scene.song!];
  const beat = t / scene.pace;
  const now = t > 0 ? words.findLastIndex(([, b]) => b <= beat) : -1;
  return <p class="ss-lyrics">{words.map(([w], i) => <span key={i} class={`${i === now ? 'now' : ''} ${i === words.length - 1 ? 'last' : ''}`}>{w} </span>)}</p>;
}

const big = (text: string | number, x: number, y: number, size: number, fill = INK) => (
  <text class="ss-big" x={x} y={y} font-size={size} fill={fill} text-anchor="middle" dominant-baseline="central">{text}</text>
);
const puff = (x: number, y: number, r: number) => <path d={`M${x - r} ${y}a${r * .5} ${r * .5} 0 0 1 ${r * .5} ${-r * .55}a${r * .6} ${r * .6} 0 0 1 ${r * 1.1} 0a${r * .5} ${r * .5} 0 0 1 ${r * .4} ${r * .55}z`} fill={PAPER} />;

function draw(s: Scene, t: number, line: string) {
  const p = clamp(t / s.pace);
  switch (s.kind) {
    case 'countdown': {
      const left = Math.max(0, s.n - Math.floor(t / s.pace)), beat = (t % s.pace) / s.pace;
      return (
        <>
          <circle cx="500" cy="210" r="172" fill="none" stroke="#3a4a94" stroke-width="22" />
          <circle cx="500" cy="210" r="172" fill="none" stroke={YELLOW} stroke-width="22" pathLength={1}
            stroke-dasharray={`${1 - beat} 2`} transform="rotate(-90 500 210)" />
          {big(left, 500, 218, 230, PAPER)}
        </>
      );
    }
    case 'ball': {
      const r = /pea/.test(line) ? 26 : 46, end = 900 - r;
      const at = (ms: number) => 60 + (end - 60) * (ms / s.pace);
      const wall = at(s.hide) - r, x = at(Math.min(t, s.pace * 0.95));
      const skin = /pea/.test(line) ? '#3f9b45' : /bowling/.test(line) ? '#3a2a6b' : /planet/.test(line) ? '#8a5bd0' : /gulab|meatball/.test(line) ? '#8a4320' : '#ef8a1d';
      return (
        <>
          <rect y="340" width="1000" height="80" fill="#6fb35c" />
          <g transform={`translate(${x} ${340 - r}) rotate(${(x - 60) / r * 57.3})`}>
            <circle r={r} fill={skin} />
            <path d={`M${-r * .6} ${-r * .2}Q0 ${-r * .9} ${r * .6} ${-r * .2}`} fill="none" stroke={PAPER} stroke-width={r * .16} stroke-linecap="round" />
          </g>
          <rect x={wall} y="130" width={900 - wall} height="226" fill="#c4553b" />
          {[0, 1, 2, 3].map((row) => Array.from({ length: 12 }, (_, i) => wall + 18 + i * 92 + (row % 2) * 46).filter((bx) => bx + 74 < 890)
            .map((bx) => <rect key={`${row}${bx}`} x={bx} y={164 + row * 48} width="70" height="26" rx="4" fill="#dd7758" />))}
          <rect x={wall - 12} y="112" width={924 - wall} height="26" rx="6" fill="#8d3424" />
        </>
      );
    }
    case 'snail': {
      const x = 90 + 690 * p, step = Math.sin(t / 260) * 5;
      return (
        <>
          <rect y="330" width="1000" height="90" fill="#7dbb55" />
          <g fill="#2e8b3d"><circle cx="905" cy="285" r="52" /><circle cx="865" cy="305" r="34" /><circle cx="945" cy="305" r="34" /></g>
          <path d="M905 330V255M905 300l-26-22M905 300l26-22" stroke="#c9f0a8" stroke-width="7" fill="none" stroke-linecap="round" />
          <g transform={`translate(${x} 0)`}>
            <path d={`M${-70 - step} 334H${62 + step}Q88 334 84 300L78 262H52L50 300Q30 312 -20 312Q-60 314 ${-70 - step} 334Z`} fill="#f3b27a" />
            <circle cx="-6" cy="262" r="58" fill="#b4513a" />
            <path d="M-6 262a14 14 0 0 1 28 0a28 28 0 0 1 -56 0a42 42 0 0 1 80 -14" fill="none" stroke="#ffd0a3" stroke-width="9" stroke-linecap="round" />
            <path d="M58 266L52 226M74 266L82 226" stroke="#f3b27a" stroke-width="8" stroke-linecap="round" />
            <circle cx="52" cy="224" r="9" fill={INK} /><circle cx="83" cy="224" r="9" fill={INK} />
          </g>
        </>
      );
    }
    case 'kettle': {
      const shake = p * p * 9 * Math.sin(t / 28);
      return (
        <>
          <rect y="356" width="1000" height="64" fill="#8a5a3a" />
          <g transform={`translate(${400 + shake} 0) rotate(${shake * .4} 0 340)`}>
            <path d="M-130 340Q-150 170 0 160Q150 170 130 340Z" fill={RED} />
            <path d="M118 270L200 190L222 206L132 322Z" fill={RED} />
            <path d="M-86 176Q-80 60 0 60Q80 60 86 176" fill="none" stroke={INK} stroke-width="20" />
            <circle cy="146" r="18" fill={INK} />
            <circle cx="-42" cy="250" r="11" fill={INK} /><circle cx="42" cy="250" r="11" fill={INK} />
            <ellipse cy="294" rx={10 + 16 * p} ry={5 + 20 * p} fill={INK} />
          </g>
          {p > .15 && puff(650 + shake, 170 - 20 * p, 24 + 46 * p)}
          {gauge(840, p, 'scream', '#ef8a1d')}
        </>
      );
    }
    case 'feels': return <>{big(s.n, 500, 180, 270)}{big('seconds', 500, 348, 62)}</>;
    case 'sneeze': {
      const n = Math.min(3, Math.floor(t / s.pace)), grow = clamp((t % s.pace) / 200);
      const nose = 34 + 13 * (n ? n - 1 + grow : 0);
      return (
        <>
          <circle cx="260" cy="215" r="160" fill="#f3b27a" />
          <path d={n ? 'M170 170l50 22l-50 18M350 170l-50 22l50 18' : 'M165 190h55M300 190h55'} fill="none" stroke={INK} stroke-width="14" stroke-linecap="round" stroke-linejoin="round" />
          <ellipse cx="260" cy="315" rx={26 + n * 9} ry={8 + n * 11} fill={INK} />
          <circle cx="260" cy="238" r={nose} fill={RED} />
          {['ah', 'aah', 'aaah', 'CHOO'].map((w, i) => (
            <g key={w} opacity={i < n ? 1 : .55}>
              <rect x={470 + (i % 2) * 250} y={70 + (i >> 1) * 150} width="225" height="125" rx="36" fill={i < n ? YELLOW : PAPER} />
              {big(w, 582 + (i % 2) * 250, 134 + (i >> 1) * 150, i === 3 ? 68 : 56)}
            </g>
          ))}
        </>
      );
    }
    case 'lift': {
      const f = Math.min(t / s.pace, s.n), h = 372 / (s.n + 1), y = (k: number) => 396 - h * (k + 1);
      return (
        <>
          <rect x="190" y="18" width="190" height="384" rx="10" fill="#b6a9e0" />
          {Array.from({ length: s.n + 1 }, (_, k) => (
            <g key={k}><path d={`M190 ${y(k) + h}H380`} stroke="#8f7fc7" stroke-width="4" />{big(k || 'G', 150, y(k) + h / 2, k === s.n ? 42 : 27)}</g>
          ))}
          <path d={`M285 18V${y(f)}`} stroke={INK} stroke-width="5" />
          <rect x="225" y={y(f) + 3} width="120" height={h - 5} rx="5" fill={INK} />
          <path d={`M285 ${y(f) + 6}v${h - 11}`} stroke="#8f7fc7" stroke-width="4" />
          <rect x="540" y="80" width="320" height="260" rx="34" fill={INK} />
          {big(Math.floor(f) || 'G', 700, 218, 190, YELLOW)}
        </>
      );
    }
    case 'whistles': {
      const n = t < FIRST_WHISTLE ? 0 : 1 + Math.floor((t - FIRST_WHISTLE) / s.pace);
      const since = n ? (t - FIRST_WHISTLE) % s.pace : Infinity, on = since < 800;
      const jump = on ? 26 + 6 * Math.sin(t / 25) : 0;
      return (
        <>
          <rect y="356" width="1000" height="64" fill="#8a5a3a" />
          <rect x="230" y="190" width="270" height="166" rx="26" fill="#8b98a5" />
          <path d="M222 196Q365 120 508 196Z" fill="#b9c4ce" />
          <rect x="488" y="212" width="190" height="34" rx="17" fill={INK} />
          <rect x="350" y={118 - jump} width="30" height="46" rx="8" fill={INK} />
          {on && <>{puff(330, 84, 46)}{puff(405, 58, 58)}{big('fweee', 590, 100, 74, RED)}</>}
          {[1, 2, 3].map((k) => (
            <g key={k}><circle cx="850" cy={-10 + k * 105} r="42" fill={k <= n ? RED : PAPER} stroke={INK} stroke-width="8" />{big(k, 850, -7 + k * 105, 48, k <= n ? PAPER : INK)}</g>
          ))}
        </>
      );
    }
    case 'balloon': {
      const r = 34 + 122 * p, y = 372 - r;
      return (
        <>
          <rect x="430" y="388" width="140" height="32" rx="8" fill={INK} />
          <path d="M500 390V368" stroke={INK} stroke-width="12" />
          <circle cx="500" cy={y} r={r} fill={RED} />
          <path d={`M${500 - r * .55} ${y - r * .15}A${r * .6} ${r * .6} 0 0 1 ${500 - r * .1} ${y - r * .6}`} fill="none" stroke="#ff9db0" stroke-width={r * .13} stroke-linecap="round" />
          <path d="M491 0H509L500 60Z" fill={INK} /><circle cx="500" cy="4" r="22" fill="#2f7de1" />
        </>
      );
    }
    case 'piano': {
      const y = 40 + 246 * p;
      return (
        <>
          <rect x="70" width="270" height="372" fill="#c4553b" />
          {[30, 140, 250].map((wy) => [110, 225].map((wx) => <rect key={`${wx}${wy}`} x={wx} y={wy} width="75" height="75" fill={wy === 30 && wx === 225 ? INK : '#ffe48a'} />))}
          <rect y="370" width="1000" height="50" fill="#8b8a92" />
          <path d="M560 384l90 22M650 384l-90 22" stroke={YELLOW} stroke-width="11" stroke-linecap="round" />
          <g transform={`translate(605 ${y}) rotate(${Math.sin(t / 300) * 5 * (1 - p)})`}>
            <path d="M-100 -30Q-100 -58 -60 -58Q0 -58 20 -24Q40 -2 100 -2V40H-100Z" fill={INK} />
            <rect x="-104" y="26" width="208" height="24" fill={PAPER} />
            {[-80, -56, -20, 4, 28, 64].map((x) => <rect key={x} x={x} y="26" width="12" height="15" fill={INK} />)}
            <path d="M-84 50v34M84 50v34" stroke={INK} stroke-width="13" />
          </g>
          {p > 0 && <path d={`M540 ${y - 90}v-50M605 ${y - 90}v-80M670 ${y - 70}v-50`} stroke={INK} stroke-width="7" stroke-linecap="round" />}
        </>
      );
    }
    case 'chai': {
      const h = 216 * p;
      return (
        <>
          <rect y="372" width="1000" height="48" fill={PAPER} />
          <path d="M610 0L760 0L740 60Q700 84 640 66L528 40L520 22Z" fill="#8b98a5" />
          {t > 0 && <rect x="512" y="28" width="16" height={332 - h} fill="#a8622d" />}
          <path d={`M${420 + h * -.11} ${362 - h}H${620 + h * .11}L620 362H420Z`} fill="#a8622d" />
          <path d="M392 126L416 366H624L648 126" fill="none" stroke={INK} stroke-width="12" stroke-linejoin="round" stroke-linecap="round" />
          <path d="M340 146H376" stroke={RED} stroke-width="10" stroke-linecap="round" />{big('full', 288, 146, 46, '#a51f43')}
        </>
      );
    }
    case 'silence': return (
      <>
        <path d="M250 60H750Q800 60 800 110V250Q800 300 750 300H420L340 372V300H250Q200 300 200 250V110Q200 60 250 60Z" fill={PAPER} />
        {[380, 500, 620].map((x) => <circle key={x} cx={x} cy="180" r="27" fill={INK} />)}
      </>
    );
    case 'loading': return (
      <>
        <rect x="110" y="236" width="780" height="92" rx="46" fill={PAPER} stroke={INK} stroke-width="12" />
        <rect x="126" y="252" width={Math.max(60, 748 * p)} height="60" rx="30" fill="#2f7de1" />
        {big(`${Math.floor(p * 100)}%`, 500, 130, 140)}
      </>
    );
  }
}

const gauge = (x: number, p: number, label: string, fill: string) => (
  <>
    <rect x={x - 26} y="92" width="52" height="270" rx="26" fill={PAPER} stroke={INK} stroke-width="9" />
    <rect x={x - 15} y={350 - 246 * p} width="30" height={246 * p} rx="15" fill={fill} />
    {big(label, x, 54, 46)}
  </>
);
