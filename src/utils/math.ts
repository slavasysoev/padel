const degreesPerHalfTurn = 180;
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

/** 0 or 1, switching `fps` times a second: for blinking and bobbing. */
export function blinkFrame(time: number, fps: number): number {
  return Math.floor(time * fps) % 2;
}
