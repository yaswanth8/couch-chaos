import type { ComponentChildren } from 'preact';
import { kind, type Colour, type KindId } from './content.ts';

/** One hand for everything: a thick navy line, flat fills, and one colour that can change. */
export const INK = '#1d1a3e';
const PALE = '#fff3dc', METAL = '#b9c3d9', LEAF = '#3a9a5e', WOOD = '#9a5a33', FIRE = '#ff9a3c', GLASS = '#d5ecf5';
export const HEX: Record<Colour, string> = {
  red: '#df3646', blue: '#2c63d6', green: '#178358', yellow: '#ffd02e', pink: '#ff9cc8', white: '#fffaf0',
};
/** On phones everything has this colour, which no object in the room has. */
export const PLAIN = '#a9b8e6';

/** A thick coloured line with an outline. For handles and stems. */
const Tube = ({ d, c, w = 11 }: { d: string; c: string; w?: number }) => (
  <g fill="none"><path d={d} stroke-width={w + 10} /><path d={d} stroke={c} stroke-width={w} /></g>
);
const dot = (x: number, y: number, r = 5) => <circle cx={x} cy={y} r={r} fill={INK} stroke="none" />;

const draw: Record<KindId, (c: string) => ComponentChildren> = {
  teapot: (c) => <>
    <Tube d="M-44 -76C-86 -88 -82 -26 -42 -24" c={c} />
    <path d="M36 -20C66 -26 60 -62 82 -84L62 -92C50 -76 48 -62 34 -58Z" fill={c} />
    <ellipse cx="-2" cy="-46" rx="52" ry="42" fill={c} /><path d="M-32 -4H28" />
    <path d="M-36 -80Q-2 -106 32 -80Z" fill={PALE} /><circle cx="-2" cy="-103" r="9" fill={c} />
    <path d="M-36 -48Q-34 -66 -20 -72" stroke={PALE} />
  </>,
  mug: (c) => <>
    <Tube d="M24 -76H34C58 -76 58 -28 34 -28H24" c={c} />
    <path d="M-50 -98H30V-16Q30 -4 18 -4H-38Q-50 -4 -50 -16Z" fill={c} /><path d="M-48 -66H28V-38H-48Z" fill={PALE} />
  </>,
  cooker: (c) => <>
    <path d="M44 -66H76" stroke-width="18" /><path d="M-52 -50H-68" stroke-width="16" />
    <path d="M-54 -66H48V-18Q48 -4 34 -4H-40Q-54 -4 -54 -18Z" fill={c} />
    <path d="M-58 -66Q-56 -90 -3 -90Q50 -90 52 -66Z" fill={METAL} />
    <path d="M-14 -90V-108H8V-90Z" fill={INK} /><path d="M-36 -44V-22" stroke={PALE} />
  </>,
  lamp: (c) => <>
    <path d="M0 -70V-14" stroke-width="12" /><path d="M-34 -4Q-34 -20 0 -20Q34 -20 34 -4Z" fill={WOOD} />
    <path d="M-28 -142H28L52 -66H-52Z" fill={c} /><path d="M-46 -84H46" stroke={PALE} />
  </>,
  cactus: (c) => <>
    <Tube d="M-18 -70H-38V-100" c={LEAF} w={16} /><Tube d="M18 -82H38V-112" c={LEAF} w={16} />
    <path d="M-21 -46V-116Q-21 -138 0 -138Q21 -138 21 -116V-46Z" fill={LEAF} />
    <path d="M-7 -112V-104M7 -92V-84M-7 -76V-68" stroke={PALE} stroke-width="4" />
    <circle cx="0" cy="-138" r="8" fill={HEX.pink} />
    <path d="M-34 -40H34L26 -4H-26Z" fill={c} /><path d="M-42 -54H42V-36H-42Z" fill={c} />
  </>,
  books: (c) => <>
    <path d="M-66 -34H62V-4H-66Z" fill={c} /><path d="M-54 -66H66V-34H-54Z" fill={PALE} /><path d="M-60 -98H48V-66H-60Z" fill={c} />
    <path d="M-46 -34V-4M44 -34V-4M46 -66V-34M-42 -98V-66M30 -98V-66" /><path d="M-24 -19H18M-20 -50H22M-20 -82H10" stroke-width="6" />
  </>,
  radio: (c) => <>
    <path d="M44 -96L62 -136" /><circle cx="62" cy="-136" r="4" fill={INK} /><Tube d="M-40 -96V-112H24V-96" c={METAL} w={6} />
    <rect x="-68" y="-94" width="136" height="90" rx="14" fill={c} />
    <circle cx="-28" cy="-49" r="29" fill={PALE} /><circle cx="-28" cy="-49" r="11" fill={INK} />
    <rect x="16" y="-78" width="38" height="20" fill={PALE} /><circle cx="24" cy="-34" r="8" fill={PALE} /><circle cx="48" cy="-34" r="8" fill={PALE} />
  </>,
  flowers: (c) => <>
    <path d="M0 -60L-34 -108M0 -60V-120M0 -60L36 -106" stroke={INK} stroke-width="11" /><path d="M0 -60L-34 -108M0 -60V-120M0 -60L36 -106" stroke={LEAF} />
    {[[-36, -106], [0, -122], [38, -104]].map(([x, y]) => (
      <g key={x} transform={`translate(${x} ${y})`}>
        {[0, 72, 144, 216, 288].map((r) => <circle key={r} cx="0" cy="-12" r="9" fill={PALE} transform={`rotate(${r})`} />)}
        <circle r="8" fill={FIRE} />
      </g>
    ))}
    <path d="M-20 -72H20L16 -58Q42 -40 30 -4H-30Q-42 -40 -16 -58Z" fill={c} /><path d="M-32 -26H32" stroke={PALE} />
  </>,
  candle: (c) => <>
    <Tube d="M34 -14C60 -14 54 -42 32 -34" c={METAL} w={6} />
    <path d="M-20 -92H20V-16H-20Z" fill={c} /><path d="M-20 -78Q-12 -52 -4 -76Q4 -64 12 -78" stroke={PALE} />
    <path d="M0 -92V-102" /><path d="M0 -138Q22 -112 0 -99Q-22 -112 0 -138Z" fill={FIRE} />
    <path d="M-46 -18H40L30 -4H-36Z" fill={METAL} />
  </>,
  teddy: (c) => <>
    <circle cx="-30" cy="-128" r="14" fill={c} /><circle cx="30" cy="-128" r="14" fill={c} />
    <ellipse cx="-44" cy="-50" rx="12" ry="19" fill={c} transform="rotate(28 -44 -50)" /><ellipse cx="44" cy="-50" rx="12" ry="19" fill={c} transform="rotate(-28 44 -50)" />
    <ellipse cx="0" cy="-40" rx="38" ry="36" fill={c} /><ellipse cx="0" cy="-38" rx="20" ry="20" fill={PALE} />
    <circle cx="0" cy="-102" r="38" fill={c} /><ellipse cx="0" cy="-90" rx="17" ry="13" fill={PALE} />
    {dot(-15, -110)}{dot(15, -110)}{dot(0, -95, 6)}
    <circle cx="-30" cy="-16" r="14" fill={PALE} /><circle cx="30" cy="-16" r="14" fill={PALE} />
  </>,
  robot: (c) => <>
    <path d="M0 -122V-136" /><circle cx="0" cy="-138" r="7" fill={FIRE} />
    <path d="M-40 -56H-56V-30M40 -56H56V-30" stroke-width="12" />
    <rect x="-28" y="-20" width="20" height="16" fill={METAL} /><rect x="8" y="-20" width="20" height="16" fill={METAL} />
    <rect x="-38" y="-70" width="76" height="52" rx="6" fill={c} /><rect x="-22" y="-56" width="44" height="20" fill={PALE} /><path d="M-10 -46H10" />
    <rect x="-44" y="-122" width="88" height="50" rx="10" fill={c} />
    <circle cx="-19" cy="-101" r="11" fill={PALE} /><circle cx="19" cy="-101" r="11" fill={PALE} />{dot(-19, -101)}{dot(19, -101)}<path d="M-14 -83H14" />
  </>,
  camera: (c) => <>
    <path d="M-24 -82L-14 -102H22L32 -82Z" fill={METAL} /><rect x="-56" y="-92" width="22" height="12" fill={INK} />
    <rect x="-66" y="-82" width="132" height="78" rx="12" fill={c} />
    <circle cx="4" cy="-43" r="32" fill={PALE} /><circle cx="4" cy="-43" r="19" fill={INK} /><circle cx="-3" cy="-50" r="5" fill={PALE} stroke="none" />
    <rect x="-56" y="-70" width="18" height="12" fill={PALE} />
  </>,
  fish: (c) => <>
    <path d="M-36 -108H36Q30 -98 44 -88Q62 -72 62 -48Q62 -22 38 -4H-38Q-62 -22 -62 -48Q-62 -72 -44 -88Q-30 -98 -36 -108Z" fill={GLASS} />
    <path d="M-57 -70H57Q62 -60 62 -48Q62 -22 38 -4H-38Q-62 -22 -62 -48Q-62 -60 -57 -70Z" fill="#86c9e8" />
    <path d="M18 -38L42 -56V-20Z" fill={c} /><ellipse cx="-4" cy="-38" rx="30" ry="19" fill={c} />{dot(-19, -43, 4)}<path d="M2 -48Q8 -38 2 -28" stroke-width="4" />
    <path d="M-42 -108H42" stroke-width="9" />
  </>,
  cat: (c) => <>
    <Tube d="M30 -12C74 -12 58 -66 50 -72" c={c} />
    <path d="M-38 -4Q-44 -76 0 -76Q46 -76 40 -4Z" fill={c} />
    <path d="M-38 -142L-14 -128H14L38 -142L42 -98Q38 -68 0 -68Q-38 -68 -42 -98Z" fill={c} />
    {dot(-17, -104, 6)}{dot(17, -104, 6)}<path d="M-6 -92H6L0 -86Z" fill={INK} /><path d="M-24 -90L-54 -96M-24 -84L-52 -80M24 -90L54 -96M24 -84L52 -80" stroke-width="3.5" />
    <path d="M-12 -4V-28M12 -4V-28" />
  </>,
  duck: (c) => <>
    <path d="M-62 -62Q-46 -46 -20 -52H14Q62 -50 58 -26Q54 -4 14 -4H-20Q-66 -4 -62 -62Z" fill={c} />
    <path d="M50 -86L66 -78Q60 -66 40 -70Z" fill={FIRE} /><circle cx="20" cy="-80" r="33" fill={c} />
    {dot(30, -88, 6)}<path d="M-28 -34Q-10 -12 12 -34" fill={PALE} />
  </>,
  globe: (c) => <>
    <path d="M0 -24V-8" stroke-width="12" /><path d="M-34 -4Q-30 -16 0 -16Q30 -16 34 -4Z" fill={WOOD} />
    <path d="M30 -138A60 60 0 0 1 24 -26" fill="none" stroke-width="9" />
    <circle cx="-4" cy="-82" r="46" fill={c} />
    <path d="M-30 -110Q-10 -124 4 -114Q10 -98 -8 -94Q-12 -78 -26 -84Q-40 -96 -30 -110ZM10 -88Q32 -96 34 -78Q26 -50 12 -52Q2 -70 10 -88Z" fill={LEAF} />
  </>,
  phone: (c) => <>
    <path d="M-34 -80H34L62 -18Q64 -4 50 -4H-50Q-64 -4 -62 -18Z" fill={c} />
    <circle cx="0" cy="-41" r="25" fill={PALE} />{[0, 60, 120, 180, 240, 300].map((a) => <circle key={a} cx={15 * Math.cos(a / 57.3)} cy={-41 + 15 * Math.sin(a / 57.3)} r="3.5" fill={INK} stroke="none" />)}
    <path d="M-68 -70Q-72 -108 0 -108Q72 -108 68 -70H36V-84Q0 -92 -36 -84V-70Z" fill={c} />
  </>,
  toaster: (c) => <>
    <path d="M-44 -78V-104Q-52 -122 -28 -122H-14Q6 -122 -2 -104V-78Z" fill="#e0a257" /><path d="M8 -78V-100Q0 -118 24 -118H34Q56 -118 48 -100V-78Z" fill="#e0a257" />
    <path d="M58 -56H68" stroke-width="12" /><path d="M-62 -14V-62Q-62 -84 -40 -84H36Q58 -84 58 -62V-14Z" fill={c} />
    <path d="M-68 -14H64V-4H-68Z" fill={METAL} /><path d="M-40 -48H20M-40 -34H20" stroke={PALE} /><circle cx="40" cy="-42" r="7" fill={PALE} />
  </>,
  trophy: (c) => <>
    <Tube d="M-34 -120H-56C-60 -84 -40 -76 -26 -76M34 -120H56C60 -84 40 -76 26 -76" c={c} w={6} />
    <path d="M-10 -56H10V-28H-10Z" fill={c} /><path d="M-40 -136H40Q42 -52 0 -52Q-42 -52 -40 -136Z" fill={c} />
    <path d="M0 -120L6 -106L21 -105L10 -95L13 -80L0 -88L-13 -80L-10 -95L-21 -105L-6 -106Z" fill={PALE} stroke-width="3.5" />
    <path d="M-34 -30H34V-4H-34Z" fill={WOOD} />
  </>,
  piggy: (c) => <>
    <path d="M-64 -58Q-80 -66 -70 -78" fill="none" />
    <path d="M-38 -24H-16V-4H-38ZM14 -24H36V-4H14Z" fill={c} /><path d="M12 -92L34 -108L38 -80Z" fill={c} />
    <ellipse cx="-4" cy="-54" rx="60" ry="42" fill={c} /><rect x="46" y="-66" width="24" height="28" rx="8" fill={c} />
    {dot(30, -66, 6)}{dot(62, -57, 3)}{dot(62, -47, 3)}<path d="M-28 -84H4" stroke-width="8" />
    <circle cx="-12" cy="-103" r="9" fill={FIRE} />
  </>,
  apple: (c) => <>
    <path d="M0 -88Q0 -108 10 -116" fill="none" stroke-width="8" /><path d="M8 -98Q22 -120 44 -108Q34 -90 8 -98Z" fill={LEAF} />
    <path d="M0 -84Q-48 -104 -48 -54Q-46 -4 -18 -4Q-6 -4 0 -9Q6 -4 18 -4Q46 -4 48 -54Q48 -104 0 -84Z" fill={c} /><path d="M-32 -60Q-32 -76 -20 -78" stroke={PALE} />
  </>,
  gift: (c) => <>
    <path d="M0 -92C-44 -92 -40 -136 0 -98C40 -136 44 -92 0 -92Z" fill={PALE} />
    <path d="M-46 -64H46V-4H-46Z" fill={c} /><path d="M-54 -92H54V-64H-54Z" fill={c} /><path d="M-11 -92H11V-4H-11Z" fill={PALE} />
  </>,
  cake: (c) => <>
    <path d="M0 -84V-104" stroke-width="10" /><path d="M0 -126Q12 -112 0 -105Q-12 -112 0 -126Z" fill={FIRE} />
    <path d="M-52 -50H52V-12H-52Z" fill="#e0a257" /><path d="M-52 -76Q-52 -86 -42 -86H42Q52 -86 52 -76V-46Q39 -28 26 -46Q13 -24 0 -46Q-13 -28 -26 -46Q-39 -24 -52 -46Z" fill={c} />
    <path d="M-66 -12H66L56 -3H-56Z" fill={METAL} />{[-30, 30].map((x) => <circle key={x} cx={x} cy="-88" r="9" fill={HEX.red} />)}
  </>,
  clock: (c) => <>
    <circle cx="0" cy="-65" r="60" fill={c} /><circle cx="0" cy="-65" r="42" fill={PALE} />
    <path d="M0 -100V-94M0 -36V-30M-35 -65H-29M29 -65H35" /><path d="M0 -65V-88M0 -65L18 -54" stroke-width="7" />
  </>,
  picture: (c) => <>
    <rect x="-68" y="-112" width="136" height="108" fill={c} /><rect x="-50" y="-94" width="100" height="72" fill={GLASS} />
    <circle cx="26" cy="-74" r="11" fill={FIRE} /><path d="M-50 -22V-40L-20 -74L4 -44L18 -56L50 -28V-22Z" fill={LEAF} />
  </>,
  mirror: (c) => <>
    <ellipse cx="0" cy="-70" rx="50" ry="66" fill={c} /><ellipse cx="0" cy="-70" rx="34" ry="50" fill={GLASS} /><path d="M-14 -72L10 -98M-8 -50L18 -78" stroke="#fff" stroke-width="7" />
  </>,
  calendar: (c) => <>
    <rect x="-52" y="-118" width="104" height="114" fill={PALE} /><path d="M-52 -118H52V-84H-52Z" fill={c} /><path d="M-26 -128V-108M26 -128V-108" stroke-width="9" />
    {[-66, -46, -26].flatMap((y) => [-33, -11, 11, 33].map((x) => <rect key={`${x}${y}`} x={x - 6} y={y - 5} width="12" height="11" stroke="none" fill={x === 11 && y === -46 ? HEX.red : METAL} />))}
  </>,
  hat: (c) => <>
    <path d="M-38 -26Q-36 -84 -14 -84Q0 -74 14 -84Q36 -84 38 -26Z" fill={c} /><path d="M-38 -42H38V-22H-38Z" fill={PALE} />
    <path d="M-70 -22Q0 -34 70 -22Q56 -4 0 -4Q-56 -4 -70 -22Z" fill={c} />
  </>,
  pan: (c) => <>
    <path d="M0 -92V-138" stroke-width="22" /><path d="M0 -136V-134" stroke={PALE} stroke-width="8" />
    <circle cx="0" cy="-52" r="48" fill={c} /><circle cx="0" cy="-52" r="34" fill="#4a4870" />
    <path d="M-20 -52Q-22 -74 0 -72Q24 -74 20 -52Q24 -34 2 -34Q-22 -32 -20 -52Z" fill="#fffaf0" stroke-width="3" /><circle cx="0" cy="-54" r="9" fill={FIRE} stroke="none" />
  </>,
  racket: (c) => <>
    <Tube d="M-16 -66L0 -44L16 -66" c={c} w={5} /><path d="M0 -44V-10" stroke-width="20" /><path d="M0 -42V-12" stroke={FIRE} stroke-width="9" />
    <ellipse cx="0" cy="-104" rx="38" ry="44" fill={c} /><ellipse cx="0" cy="-104" rx="25" ry="31" fill={PALE} />
    <path d="M-12 -130V-78M0 -134V-74M12 -130V-78M-23 -116H23M-25 -104H25M-23 -92H23" stroke-width="2.5" />
  </>,
  kite: (c) => <>
    <path d="M0 -44Q-22 -34 0 -24Q22 -14 4 -4" fill="none" /><path d="M0 -146L50 -100L0 -42L-50 -100Z" fill={c} /><path d="M0 -146L50 -100H0ZM0 -42L-50 -100H0Z" fill={PALE} />
    <path d="M-20 -40L-4 -32L-20 -22ZM12 -40L-4 -32L12 -22Z" fill={FIRE} stroke-width="4" />
  </>,
  chair: (c) => <>
    <path d="M-44 -90V-8M44 -90V-8M-28 -84V-30M28 -84V-30" stroke-width="13" />
    <path d="M-50 -200Q0 -212 50 -200V-124H-50Z" fill={c} /><path d="M-20 -186V-140M0 -188V-140M20 -186V-140" stroke={PALE} stroke-width="8" />
    <path d="M-42 -124V-100M42 -124V-100" stroke-width="13" /><path d="M-52 -104H52L58 -76H-58Z" fill={c} />
  </>,
  guitar: (c) => <>
    <path d="M-9 -186H9V-90H-9Z" fill={WOOD} /><path d="M-15 -220H15L11 -184H-11Z" fill={INK} /><path d="M-22 -212H22M-20 -198H20" stroke-width="7" />
    <path d="M0 -122Q36 -126 36 -96Q36 -80 30 -74Q50 -62 50 -38Q50 -4 0 -4Q-50 -4 -50 -38Q-50 -62 -30 -74Q-36 -80 -36 -96Q-36 -126 0 -122Z" fill={c} />
    <circle cx="0" cy="-72" r="16" fill={INK} /><path d="M-18 -30H18" stroke-width="9" /><path d="M-4 -182V-30M4 -182V-30" stroke={PALE} stroke-width="2" />
  </>,
  suitcase: (c) => <>
    <Tube d="M-28 -114V-138H28V-114" c={METAL} w={6} /><rect x="-78" y="-114" width="156" height="104" rx="12" fill={c} />
    <path d="M-48 -114V-10M48 -114V-10" stroke-width="12" /><path d="M-48 -114V-10M48 -114V-10" stroke={PALE} stroke-width="4" />
    <circle cx="0" cy="-62" r="20" fill={PALE} /><path d="M0 -73L3 -65L11 -65L5 -59L7 -51L0 -56L-7 -51L-5 -59L-11 -65L-3 -65Z" fill={HEX.red} stroke="none" />
    <path d="M-52 -6V-4M52 -6V-4" stroke-width="16" />
  </>,
  plant: (c) => <>
    <path d="M0 -60V-150" stroke-width="9" />
    {[[-62, 74], [62, 74], [-34, 84], [34, 84], [0, 90]].map(([r, l]) => (
      <g key={r} transform={`translate(0 ${r === 0 ? -122 : Math.abs(r) > 50 ? -92 : -108}) rotate(${r})`}>
        <path d={`M0 0Q-30 ${-l / 2} 0 ${-l}Q30 ${-l / 2} 0 0Z`} fill={LEAF} /><path d={`M0 -8V${-l + 22}`} stroke-width="3.5" />
      </g>
    ))}
    <path d="M-40 -58H40L30 -4H-30Z" fill={c} /><path d="M-48 -76H48V-54H-48Z" fill={c} />
  </>,
  ball: (c) => <>
    <circle cx="0" cy="-68" r="63" fill={PALE} />
    <path d="M0 -131A63 63 0 0 1 55 -99Q30 -100 6 -72Q14 -106 0 -131ZM63 -62A63 63 0 0 1 24 -10Q26 -44 6 -66Q38 -76 63 -62ZM-26 -11A63 63 0 0 1 -63 -62Q-34 -74 -4 -66Q-28 -44 -26 -11ZM-55 -99A63 63 0 0 1 -30 -123Q-24 -92 -2 -72Q-28 -96 -55 -99Z" fill={c} />
    <circle cx="1" cy="-69" r="10" fill={INK} />
  </>,
  boots: (c) => <>
    {[-76, 4].map((x) => (
      <g key={x} transform={`translate(${x} 0)`}>
        <path d="M4 -116H44V-56Q70 -54 72 -14H4Z" fill={c} /><path d="M0 -122H48V-102H0Z" fill={PALE} /><path d="M2 -14H72V-4H2Z" fill={INK} />
      </g>
    ))}
  </>,
  fan: (c) => <>
    <path d="M0 -80V-14" stroke-width="15" /><path d="M-44 -4Q-40 -22 0 -22Q40 -22 44 -4Z" fill={c} />
    <circle cx="0" cy="-144" r="65" fill={PALE} />
    {[0, 120, 240].map((r) => <path key={r} d="M0 -144Q-30 -168 -14 -196Q24 -200 0 -144Z" fill={c} transform={`rotate(${r} 0 -144)`} />)}
    <circle cx="0" cy="-144" r="65" fill="none" stroke-width="8" /><circle cx="0" cy="-144" r="13" fill={INK} />
  </>,
  umbrella: (c) => <>
    <path d="M0 -92V-26Q0 -6 18 -6Q34 -6 34 -24" fill="none" stroke-width="13" /><path d="M0 -168V-184" stroke-width="9" />
    <path d="M-80 -86Q-74 -168 0 -170Q74 -168 80 -86Q66 -102 52 -86Q38 -104 25 -86Q12 -104 0 -86Q-12 -104 -25 -86Q-38 -104 -52 -86Q-66 -102 -80 -86Z" fill={c} />
    <path d="M-25 -88Q-22 -140 0 -168Q22 -140 25 -88Q12 -104 0 -86Q-12 -104 -25 -88Z" fill={PALE} />
  </>,
  bucket: (c) => <>
    <path d="M-58 -96Q0 -182 58 -96" fill="none" stroke-width="7" /><path d="M-14 -139H14" stroke-width="15" />
    <path d="M-60 -92H60L44 -4H-44Z" fill={c} /><ellipse cx="0" cy="-94" rx="62" ry="13" fill="#86c9e8" /><path d="M-52 -50H52" stroke={PALE} />
  </>,
  backpack: (c) => <>
    <Tube d="M-18 -152C-18 -176 18 -176 18 -152" c={METAL} w={5} />
    <rect x="-66" y="-76" width="26" height="60" rx="9" fill={PALE} /><rect x="40" y="-76" width="26" height="60" rx="9" fill={PALE} />
    <path d="M-50 -4V-104Q-50 -154 0 -154Q50 -154 50 -104V-4Z" fill={c} />
    <rect x="-34" y="-62" width="68" height="46" rx="8" fill={PALE} /><path d="M-34 -46H34M12 -46V-36" /><path d="M-30 -92H30" stroke-width="7" />
  </>,
  drum: (c) => <>
    <path d="M-66 -84V-24Q-60 -4 0 -4Q60 -4 66 -24V-84Z" fill={c} /><path d="M-62 -70L-38 -14L-12 -66L12 -10L38 -66L62 -22" fill="none" stroke={PALE} />
    <ellipse cx="0" cy="-86" rx="68" ry="19" fill={PALE} /><path d="M-54 -122L-4 -88M54 -122L4 -88" stroke-width="9" /><circle cx="-4" cy="-88" r="6" fill={FIRE} /><circle cx="4" cy="-88" r="6" fill={FIRE} />
  </>,
};

/** Must sit inside an svg. The base is at 0,0. */
export const Thing = ({ k, c }: { k: KindId; c: string }) => (
  <g stroke={INK} stroke-width="5" stroke-linejoin="round" stroke-linecap="round" fill="none">{draw[k](c)}</g>
);

export function Icon({ k, c = PLAIN }: { k: KindId; c?: string }) {
  const { w, h } = kind(k);
  return <svg class="ns-icon" viewBox={`${-w / 2 - 6} ${-h - 6} ${w + 12} ${h + 12}`} aria-hidden="true"><Thing k={k} c={c} /></svg>;
}
