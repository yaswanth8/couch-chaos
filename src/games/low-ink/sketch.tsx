import { GRID, strokeCost } from './ink.ts';

export const LINE = 14;

/** A drawing as vector lines. With `replay` it draws itself in the order it was made. */
export function Sketch({ strokes, replay }: { strokes: number[][]; replay: boolean }) {
  const lengths = strokes.map((s) => {
    let total = 40;
    for (let i = 2; i < s.length; i += 2) total += strokeCost(s.slice(i - 2, i), s[i], s[i + 1]);
    return total;
  });
  const all = lengths.reduce((a, b) => a + b, 0);
  const seconds = Math.min(5, 1.5 + all / 1000);
  let before = 0;
  return (
    <svg class="sketch" viewBox={`0 0 ${GRID} ${GRID}`} fill="none" stroke="currentColor" stroke-width={LINE} stroke-linecap="round" stroke-linejoin="round">
      {strokes.map((s, i) => {
        const delay = (before / all) * seconds;
        before += lengths[i];
        const d = `M${s[0]} ${s[1]}` + (s.length > 2 ? 'L' + s.slice(2).join(' ') : 'l.1 0');
        return <path key={i} d={d} {...(replay ? {
          pathLength: 1, class: 'replay',
          style: { animationDelay: `${delay}s, ${delay}s`, animationDuration: `${(lengths[i] / all) * seconds}s, 1ms` },
        } : {})} />;
      })}
    </svg>
  );
}
