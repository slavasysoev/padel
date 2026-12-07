import type { Position3D } from '../../utils/geometry.js';
import { fullTurn } from '../../utils/math.js';
import { headingSteps } from './types.js';

export type Vector = Position3D;

export function point(x: number, y: number, z: number): Vector {
  return { x, y, z };
}

export function add(first: Vector, second: Vector): Vector {
  return point(first.x + second.x, first.y + second.y, first.z + second.z);
}

export function subtract(first: Vector, second: Vector): Vector {
  return point(first.x - second.x, first.y - second.y, first.z - second.z);
}

export function scaled(vector: Vector, factor: number): Vector {
  return point(vector.x * factor, vector.y * factor, vector.z * factor);
}

export function dot(first: Vector, second: Vector): number {
  return first.x * second.x + first.y * second.y + first.z * second.z;
}

export function cross(first: Vector, second: Vector): Vector {
  return point(
    first.y * second.z - first.z * second.y,
    first.z * second.x - first.x * second.z,
    first.x * second.y - first.y * second.x,
  );
}

/** Of length 1; the zero vector stays zero. */
export function normalized(vector: Vector): Vector {
  const length = Math.hypot(vector.x, vector.y, vector.z);
  return length > 0 ? scaled(vector, 1 / length) : vector;
}

export function mix(from: Vector, to: Vector, fraction: number): Vector {
  return add(from, scaled(subtract(to, from), fraction));
}

/** Turned around the vertical axis by `angle` radians, clockwise seen from above. */
export function turned(vector: Vector, angle: number): Vector {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return point(vector.x * cosine + vector.z * sine, vector.y, vector.z * cosine - vector.x * sine);
}

export function headingAngle(heading: number): number {
  return (heading * fullTurn) / headingSteps;
}
