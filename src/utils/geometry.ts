export type Point = [number, number];
export type Position = { x: number; y: number };
export type Position3D = Position & { z: number };

/** The unit direction from one spot toward another and the distance; the same spot counts as 1 away. */
export function directionTo(from: Position, to: Position): Position & { distance: number } {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const distance = Math.hypot(deltaX, deltaY) || 1;
  return { x: deltaX / distance, y: deltaY / distance, distance };
}
