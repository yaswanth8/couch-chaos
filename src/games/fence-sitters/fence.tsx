/** A run of pickets, drawn at 4 units each, with a plank across the front. */
export function Fence({ pickets, plank = true }: { pickets: number; plank?: boolean }) {
  return (
    <svg class="fs-fence" viewBox={`0 0 ${pickets * 4} 13`} aria-hidden="true">
      <path class="fs-rail" d={`M0 9.6H${pickets * 4}`} />
      {Array.from({ length: pickets }, (_, i) => (
        <path key={i} class="fs-picket" d={`M${i * 4 + 0.5} 13V2L${i * 4 + 2} .3L${i * 4 + 3.5} 2V13Z`} />
      ))}
      {plank && <path class="fs-plank" d={`M0 3.1H${pickets * 4}V6.1H0Z`} />}
    </svg>
  );
}

/** Predicted cushions on either side of a post. */
export function Split({ left, of }: { left: number | null; of: number }) {
  const pips = (n: number, from: number) => Array.from({ length: n }, (_, i) => <i key={from + i} class="fs-pip" />);
  return (
    <div class={`fs-split ${left === null ? 'fs-empty' : ''}`} aria-hidden="true">
      <span>{pips(left ?? 0, 0)}</span>
      <Fence pickets={2} plank={false} />
      <span>{pips(left === null ? 0 : of - left, 10)}</span>
    </div>
  );
}
