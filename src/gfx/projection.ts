import { centerX, courtLength, courtWidth } from '../config/court.js';
import { perspective } from '../config/render.js';
import type { Point } from '../utils/geometry.js';

/** World coordinates (meters) → screen pixels. */
export function projectToScreen(x: number, y: number, z: number): Point {
  const depthScale = perspective.farScale + (1 - perspective.farScale) * (y / courtLength);
  return [
    perspective.centerX +
      (x - centerX) * perspective.pixelsPerMeterX * depthScale * (1 + perspective.heightWiden * z),
    perspective.top +
      y * perspective.pixelsPerMeterY -
      z * perspective.pixelsPerMeterY * depthScale,
  ];
}

/**
 * Vertical wall across the court at depth y, from the floor up to `height`.
 * Corners: bottom left, bottom right, top right, top left.
 */
export function crossCourtWall(y: number, height: number): Point[] {
  return [
    projectToScreen(0, y, 0),
    projectToScreen(courtWidth, y, 0),
    projectToScreen(courtWidth, y, height),
    projectToScreen(0, y, height),
  ];
}

/**
 * Vertical wall along the court at lateral position x, between depths fromY and toY.
 * Corners: bottom at fromY, bottom at toY, top at toY, top at fromY.
 */
export function sideWall(x: number, fromY: number, toY: number, height: number): Point[] {
  return [
    projectToScreen(x, fromY, 0),
    projectToScreen(x, toY, 0),
    projectToScreen(x, toY, height),
    projectToScreen(x, fromY, height),
  ];
}
