/** Two players can't tell 30 ms apart, so that still counts as exact. */
const EXACT_MS = 30;
const ZERO_MS = 3000;
export const TOGETHER_MS = 500;
export const TOGETHER_BONUS = 50;

/** The middle tap. With an even number, halfway between the middle two. Null when nobody has anyone to match. */
export function middle(times: number[]): number | null {
  if (times.length < 2) return null;
  const t = [...times].sort((a, b) => a - b), i = t.length >> 1;
  return t.length % 2 ? t[i] : (t[i - 1] + t[i]) / 2;
}

/** 100 on the dot, 50 at three quarters of a second, nothing from 3 seconds. Steepest near the middle. */
export function closeness(off: number): number {
  const d = Math.max(0, Math.abs(off) - EXACT_MS);
  return Math.max(0, Math.round(100 * (1 - Math.sqrt(d / (ZERO_MS - EXACT_MS)))));
}

/** Moves points apart so none are closer than `gap`, staying as near as possible to where they were. `xs` is sorted. */
export function spread(xs: number[], gap: number, lo: number, hi: number): number[] {
  const blocks: { sum: number; from: number; n: number }[] = [];
  const at = (b: { sum: number; n: number }) => Math.min(hi, Math.max(lo + (b.n - 1) * gap / 2, b.sum / b.n));
  xs.forEach((x, i) => {
    blocks.push({ sum: x, from: i, n: 1 });
    for (;;) {
      const b = blocks.at(-1)!, a = blocks.at(-2);
      if (!a || at(b) - at(a) >= ((a.n + b.n) / 2) * gap) break;
      blocks.splice(-2, 2, { sum: a.sum + b.sum, from: a.from, n: a.n + b.n });
    }
  });
  const out = blocks.flatMap((b) => Array.from({ length: b.n }, (_, k) => at(b) + (k - (b.n - 1) / 2) * gap));
  // Push back from the right edge.
  for (let i = out.length - 1, edge = hi; i >= 0; i--, edge = out[i + 1] - gap) out[i] = Math.min(out[i], edge);
  return out;
}
