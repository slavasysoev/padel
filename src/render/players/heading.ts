import { modulo, fullTurn } from '../../utils/math.js';
import { headingSteps } from '../../gfx/character/types.js';

/** A heading kept within one turn. */
export function wrapHeading(heading: number): number {
  return modulo(heading, headingSteps);
}

/** The heading of a way across the floor: court x runs to the screen's right, y toward the camera. */
export function headingAlong(deltaX: number, deltaY: number): number {
  return wrapHeading(Math.round((Math.atan2(deltaX, -deltaY) / fullTurn) * headingSteps));
}
