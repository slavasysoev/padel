import { centerX, courtLength } from '../config/court.js';
import { camera, screenWidth } from '../config/render.js';
import { groundFarY } from '../config/venue.js';
import type { Point, Position, Position3D } from '../utils/geometry.js';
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

/** Past the far edge of the ground and seen below it: the ground hides it. */
export function isBehindGround({ x, y, z }: Position3D): boolean {
  return y < groundFarY && projectToScreen(x, y, z)[1] > projectToScreen(x, groundFarY, 0)[1];
}

/** The depth, m, of the floor seen at `screenY`, pixels; of a level `z` m above it, if given. */
export function floorDepthAt(screenY: number, z = 0): number {
  const distance = (camera.focalLength * (camera.height - z)) / (screenY - horizonY);
  return camera.distance + courtLength - distance;
}

/** The point of the floor seen at the pixel, meters: `projectToScreen` turned back. */
export function floorPointAt(screenX: number, screenY: number): Position {
  const y = floorDepthAt(screenY);
  const x = centerX + ((screenX - screenWidth / 2) * distanceFromCamera(y)) / camera.focalLength;
  return { x, y };
}

/** The screen ellipse of a circle of `radius` m lying on the floor around the point. */
export function floorEllipseAt(
  at: Position,
  radius: number,
): { x: number; y: number; radiusX: number; radiusY: number } {
  const [x, y] = projectToScreen(at.x, at.y, 0);
  const radiusX = projectToScreen(at.x + radius, at.y, 0)[0] - x;
  const nearY = projectToScreen(at.x, at.y + radius, 0)[1];
  const farY = projectToScreen(at.x, at.y - radius, 0)[1];
  return { x, y, radiusX, radiusY: (nearY - farY) / 2 };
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
 * A rectangle of the floor between x fromX..toX and y fromY..toY, meters, as screen corners; of a
 * level `z` m above it, if given.
 */
export function floorQuad(fromX: number, fromY: number, toX: number, toY: number, z = 0): Point[] {
  return [
    projectToScreen(fromX, fromY, z),
    projectToScreen(toX, fromY, z),
    projectToScreen(toX, toY, z),
    projectToScreen(fromX, toY, z),
  ];
}

/**
 * An upright rectangle facing the camera at depth `y`.
 * Corners: top left, top right, bottom right, bottom left.
 */
export function frontPanel(
  fromX: number,
  toX: number,
  y: number,
  bottom: number,
  top: number,
): Point[] {
  return [
    projectToScreen(fromX, y, top),
    projectToScreen(toX, y, top),
    projectToScreen(toX, y, bottom),
    projectToScreen(fromX, y, bottom),
  ];
}

/**
 * An upright rectangle along the court at `x`.
 * Corners: top at fromY, top at toY, bottom at toY, bottom at fromY.
 */
export function sidePanel(
  x: number,
  fromY: number,
  toY: number,
  bottom: number,
  top: number,
): Point[] {
  return [
    projectToScreen(x, fromY, top),
    projectToScreen(x, toY, top),
    projectToScreen(x, toY, bottom),
    projectToScreen(x, fromY, bottom),
  ];
}
