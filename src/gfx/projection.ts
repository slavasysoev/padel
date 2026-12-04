import { centerX, courtLength, courtWidth } from '../config/court.js';
import { camera, screenWidth } from '../config/render.js';
import type { Point } from '../utils/geometry.js';
import { clamp } from '../utils/math.js';

const horizonY = camera.nearBaselineY - (camera.focalLength * camera.height) / camera.distance;

function distanceFromCamera(y: number): number {
  return camera.distance + courtLength - y;
}

/** World coordinates (meters) → screen pixels. */
export function projectToScreen(x: number, y: number, z: number): Point {
  const distance = distanceFromCamera(y);
  return [
    screenWidth / 2 + ((x - centerX) * camera.focalLength) / distance,
    horizonY + (camera.focalLength * (camera.height - z)) / distance,
  ];
}

/** How much smaller things are drawn at depth y than at the near back line (1 there). */
export function depthScale(y: number): number {
  return camera.distance / distanceFromCamera(y);
}

/** Depth scale at y, boosted and kept within the limits: for sprites that must stay readable. */
export function limitedDepthScale(
  y: number,
  limits: { min: number; max: number; boost: number },
): number {
  return clamp(depthScale(y) * limits.boost, limits.min, limits.max);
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

/** A rectangle of the floor between x fromX..toX and y fromY..toY, meters, as screen corners. */
export function floorQuad(fromX: number, fromY: number, toX: number, toY: number): Point[] {
  return [
    projectToScreen(fromX, fromY, 0),
    projectToScreen(toX, fromY, 0),
    projectToScreen(toX, toY, 0),
    projectToScreen(fromX, toY, 0),
  ];
}
