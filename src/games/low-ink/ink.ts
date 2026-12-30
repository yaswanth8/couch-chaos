/** Ink rules shared by the server and the drawing pad, so the meter on the phone is honest. */
export const GRID = 1000;
/** Length of line in one tank, in grid units. About four and a half times across the page. */
export const TANK = 4500;
/** Touching the page costs this much, so dots aren't free. */
export const DOT_COST = 25;

export function strokeCost(stroke: number[], x: number, y: number): number {
  const n = stroke.length;
  return n ? Math.hypot(x - stroke[n - 2], y - stroke[n - 1]) : 0;
}
