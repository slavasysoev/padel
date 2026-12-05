export type Point = [number, number];

/** The unit direction from one spot toward another and the distance; the same spot counts as 1 away. */
export function directionTo(
  from: { x: number; y: number },
  to: { x: number; y: number },
): { x: number; y: number; distance: number } {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const distance = Math.hypot(deltaX, deltaY) || 1;
  return { x: deltaX / distance, y: deltaY / distance, distance };
}
