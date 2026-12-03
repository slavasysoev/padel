const degreesPerHalfTurn = 180;

export function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / degreesPerHalfTurn;
}

export function radiansToDegrees(radians: number): number {
  return (radians * degreesPerHalfTurn) / Math.PI;
}

export function linearInterpolation(from: number, to: number, fraction: number): number {
  return from + (to - from) * fraction;
}
