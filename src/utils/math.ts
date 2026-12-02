/** Linear interpolation: `from` at fraction 0, `to` at fraction 1. */
export function lerp(from: number, to: number, fraction: number): number {
  return from + (to - from) * fraction;
}
