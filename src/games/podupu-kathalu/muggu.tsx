/** A muggu drawn on a swept floor. Each clue adds a ring, and the answer fills it with colour. */
const turn = (n: number, from = 0) => Array.from({ length: n }, (_, i) => from + (i * 360) / n);
const at = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return [r * Math.sin(a), -r * Math.cos(a)].map((x) => Math.round(x * 100) / 100);
};
/** The grid of dots the lines are drawn around. */
const DOTS = [0, 1, 2, 3].flatMap((ring) => (ring ? turn(8, ring % 2 ? 0 : 22.5).map((d) => at(d, ring * 27)) : [[0, 0]]));

const PETAL = 'M0 -20C-15 -32 -15 -50 0 -64C15 -50 15 -32 0 -20Z';
const LOOP = 'M0 -58C-22 -66 -20 -92 0 -92C20 -92 22 -66 0 -58Z';
const LEAF = 'M0 -92C-9 -104 -7 -114 0 -122C7 -114 9 -104 0 -92Z';

export function Muggu({ step, full }: { step: number; full: boolean }) {
  return (
    <svg class={`pk-muggu ${full ? 'full' : ''}`} viewBox="-134 -134 268 268" aria-hidden="true">
      <circle r="132" class="floor" />
      {DOTS.map(([x, y]) => <circle cx={x} cy={y} r="2.4" class="dot" />)}
      <g key="heart" class="line">
        {turn(4, 45).map((d) => <path d="M0 0C-14 -8 -12 -24 0 -26C12 -24 14 -8 0 0Z" transform={`rotate(${d})`} class="f1" />)}
      </g>
      {step >= 1 && <g key="lotus" class="line">{turn(8).map((d) => <path d={PETAL} transform={`rotate(${d})`} class="f2" />)}</g>}
      {step >= 2 && <g key="loops" class="line">{turn(8, 22.5).map((d) => <path d={LOOP} transform={`rotate(${d})`} class="f3" />)}</g>}
      {full && (
        <g key="edge" class="line">
          {turn(16, 11.25).map((d) => <path d={LEAF} transform={`rotate(${d})`} class="f4" />)}
          {turn(8).map((d) => { const [x, y] = at(d, 82); return <circle cx={x} cy={y} r="6" class="f1" />; })}
        </g>
      )}
    </svg>
  );
}
