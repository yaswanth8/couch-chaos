import type { KindId } from './content.ts';
import { kind, SLOTS } from './content.ts';
import type { Scene, Thing as Placed } from './deal.ts';
import { HEX, INK, Thing } from './things.tsx';

/** Wall, the patch the lamp lights, lower wall, curtain. All warm. */
const PAINT = [
  ['#f3b777', '#f9cf98', '#d98a55', '#b8433f'],
  ['#e8a08c', '#f4bda9', '#b9605a', '#345a8f'],
  ['#cdc78a', '#e3dda8', '#8f8c4e', '#a8522f'],
  ['#e7c08f', '#f6d9b2', '#4f7f7c', '#8c4a77'],
];

export function spot(t: Placed, flip: boolean): { x: number; y: number; h: number } {
  const s = SLOTS[t.slot], { h } = kind(t.kind);
  return { x: flip ? 1600 - s.x : s.x, y: s.place === 'wall' ? s.y + h / 2 : s.y, h };
}

const Plank = ({ x, y, w }: { x: number; y: number; w: number }) => (
  <g>
    <path d={`M${x + 50} ${y + 14}v34M${x + w - 50} ${y + 14}v34`} stroke={INK} stroke-width="12" />
    <rect x={x} y={y} width={w} height="18" fill="#7d4029" stroke={INK} stroke-width="5" stroke-linejoin="round" />
  </g>
);

/** `lit` marks objects to point at. The rest of the room dims. */
export function Room({ scene, dark, lit }: { scene: Scene; dark?: boolean; lit?: KindId[] }) {
  const [wall, glow, low, cloth] = PAINT[scene.paint];
  // Back to front: things on the floor stand in front.
  const things = [...scene.things].sort((a, b) => SLOTS[a.slot].y - SLOTS[b.slot].y);
  const spots = lit ? things.filter((t) => lit.includes(t.kind)).map((t) => ({ k: t.kind, ...spot(t, scene.flip) })) : [];
  const id = `ns-mask-${dark ? 'd' : 'l'}-${spots.map((s) => `${s.k}${s.x}`).join('')}`;
  return (
    <svg class={`ns-room ${dark ? 'ns-dark' : ''}`} viewBox="0 0 1600 800" role="img" aria-label={dark ? 'The room, in the dark' : 'A room full of things'}>
      <rect width="1600" height="800" fill={wall} />
      <g transform={scene.flip ? 'translate(1600 0) scale(-1 1)' : undefined}>
        <path d="M568 96L250 660H1110L624 96Z" fill={glow} />
        <rect y="560" width="1600" height="100" fill={low} /><path d="M0 560H1600" stroke={INK} stroke-width="5" />
        <rect y="652" width="1600" height="148" fill="#8a4a2f" />
        <path d="M0 652H1600M0 700H1600M0 752H1600M180 652V700M620 652V700M1240 652V700M400 700V752M900 700V752M1400 700V752" stroke="#6d3722" stroke-width="5" />
        <rect y="638" width="1600" height="18" fill="#fff3dc" stroke={INK} stroke-width="5" />
        <ellipse cx="800" cy="764" rx="330" ry="30" fill={cloth} stroke={INK} stroke-width="5" /><ellipse cx="800" cy="764" rx="270" ry="20" fill="none" stroke="#fff3dc" stroke-width="5" />
        {/* window */}
        <g stroke={INK} stroke-width="5" stroke-linejoin="round">
          <rect x="680" y="60" width="264" height="258" fill="#fff3dc" />
          <rect x="698" y="78" width="228" height="222" fill="#22306e" />
          <path d="M812 78V300M698 186H926" stroke="#fff3dc" stroke-width="12" />
          <path d="M650 48H734Q730 210 664 322H650ZM974 48H890Q894 210 960 322H974Z" fill={cloth} />
          <path d="M636 48H988" stroke-width="13" stroke-linecap="round" />
        </g>
        {/* the lamp that goes out */}
        <path d="M596 0V52" stroke={INK} stroke-width="6" /><circle cx="596" cy="98" r="15" fill="#fff6c8" stroke={INK} stroke-width="5" />
        <path d="M578 50H614L650 96H542Z" fill="#fff3dc" stroke={INK} stroke-width="5" stroke-linejoin="round" />
        <Plank x={62} y={226} w={476} /><Plank x={62} y={428} w={476} /><Plank x={1062} y={392} w={478} />
        {/* cabinet */}
        <g stroke={INK} stroke-width="5" stroke-linejoin="round" fill="#a65b38">
          <path d="M610 690V716M1014 690V716" stroke-width="18" /><rect x="586" y="524" width="452" height="170" />
          <rect x="604" y="540" width="200" height="136" fill="#bb6c44" /><rect x="820" y="540" width="200" height="136" fill="#bb6c44" />
          <circle cx="782" cy="608" r="7" fill="#fff3dc" /><circle cx="842" cy="608" r="7" fill="#fff3dc" /><rect x="574" y="508" width="476" height="20" fill="#7d4029" />
        </g>
        {/* table */}
        <g stroke={INK} stroke-width="5" stroke-linejoin="round">
          <path d="M1142 608H1166L1160 742H1144ZM1392 608H1416L1414 742H1398Z" fill="#7d4029" /><rect x="1118" y="590" width="322" height="22" rx="5" fill="#bb6c44" />
        </g>
      </g>
      {things.map((t) => {
        const p = spot(t, scene.flip);
        return (
          <g key={t.kind} transform={`translate(${p.x} ${p.y})${t.turned ? ` rotate(180 0 ${-p.h / 2})` : ''}`}>
            <Thing k={t.kind} c={HEX[t.colour]} />
          </g>
        );
      })}
      {spots.length > 0 && (
        <>
          <mask id={id}><rect width="1600" height="800" fill="#fff" />{spots.map((s) => <circle key={s.k} cx={s.x} cy={s.y - s.h / 2} r={s.h / 2 + 34} fill="#000" />)}</mask>
          <rect width="1600" height="800" fill="#0d1230" opacity=".66" mask={`url(#${id})`} />
          {spots.map((s) => <circle key={s.k} cx={s.x} cy={s.y - s.h / 2} r={s.h / 2 + 34} fill="none" stroke="#ffd43b" stroke-width="14" />)}
        </>
      )}
      <g class="ns-night" transform={scene.flip ? 'translate(1600 0) scale(-1 1)' : undefined}>
        <rect width="1600" height="800" fill="#0a0e2a" />
        <g fill="#22306e"><rect x="698" y="78" width="108" height="102" /><rect x="818" y="78" width="108" height="102" /><rect x="698" y="192" width="108" height="108" /><rect x="818" y="192" width="108" height="108" /></g>
        <g class="ns-eyes" fill="#ffd43b"><ellipse cx="770" cy="560" rx="15" ry="19" /><ellipse cx="826" cy="560" rx="15" ry="19" /></g>
        <g class="ns-eyes" fill="#0a0e2a"><ellipse cx="774" cy="560" rx="5" ry="14" /><ellipse cx="830" cy="560" rx="5" ry="14" /></g>
      </g>
      {/* the moon stays, whether the lamp is on or not */}
      <g fill="#fff6c8" transform={scene.flip ? 'translate(1600 0) scale(-1 1)' : undefined}>
        <path d="M884 100A32 32 0 1 0 904 152A26 26 0 0 1 884 100Z" /><circle cx="742" cy="118" r="4" /><circle cx="768" cy="226" r="4" /><circle cx="724" cy="262" r="3" /><circle cx="850" cy="250" r="4" />
      </g>
    </svg>
  );
}
