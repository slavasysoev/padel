const degreesPerHalfTurn = 180;
export const millisecondsPerSecond = 1000;
/** A full circle, radians. */
export const fullTurn = 2 * Math.PI;

export function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / degreesPerHalfTurn;
}

export function radiansToDegrees(radians: number): number {
  return (radians * degreesPerHalfTurn) / Math.PI;
}

export function linearInterpolation(from: number, to: number, fraction: number): number {
  return from + (to - from) * fraction;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** The item `share` 0..1 of the way along the list; 1 and beyond give the last one. */
export function itemAt<T>(items: readonly T[], share: number): T {
  return items[clamp(Math.floor(share * items.length), 0, items.length - 1)];
}

/** The remainder of the division, from 0 up to `divisor` for negative values too. */
export function modulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

/** Whether a beacon is lit: for `onShare` of every `period` s. */
export function isBeaconOn(time: number, period: number, onShare: number): boolean {
  return modulo(time, period) < period * onShare;
}

/** 0 or 1, switching `fps` times a second: for blinking and bobbing. */
export function blinkFrame(time: number, fps: number): number {
  return Math.floor(time * fps) % 2;
}

/** A timer of `remaining` s run down by `deltaTime`, stopping at 0. */
export function countDown(remaining: number, deltaTime: number): number {
  return Math.max(0, remaining - deltaTime);
}
