import { clamp } from './math.js';

export type Point = [number, number];
export type Position = { x: number; y: number };
export type Position3D = Position & { z: number };
export type Segment = { from: Position; to: Position };

/** Distance on the floor between two spots, heights aside. */
export function distanceBetween(from: Position, to: Position): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

/** The unit direction from one spot toward another and the distance; the same spot counts as 1 away. */
export function directionTo(from: Position, to: Position): Position & { distance: number } {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const distance = Math.hypot(deltaX, deltaY) || 1;
  return { x: deltaX / distance, y: deltaY / distance, distance };
}

/** The spot of the segment nearest to `spot`. */
export function nearestOnSegment({ from, to }: Segment, spot: Position): Position {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const squaredLength = deltaX ** 2 + deltaY ** 2;
  if (squaredLength === 0) {
    return from;
  }
  const along = ((spot.x - from.x) * deltaX + (spot.y - from.y) * deltaY) / squaredLength;
  const fraction = clamp(along, 0, 1);
  return { x: from.x + deltaX * fraction, y: from.y + deltaY * fraction };
}
