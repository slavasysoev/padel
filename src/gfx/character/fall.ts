import { type Vector, headingAngle, point, add, subtract, scaled, cross, dot } from './vector.js';
import type { Tumble } from './types.js';
import { body } from './proportions.js';

/**
 * A body falling over turns about the hips, and sinks by `sink` as it comes to lie; the feet are
 * drawn up toward `tuck` (relative to standing) behind it as they kick up. A hand bracing on the
 * floor is up to `braceReach` from the shoulder, `palmHeight` above the floor.
 */
export const fallLook = {
  sink: 7,
  braceReach: 10,
  palmHeight: 1,
  tuck: [
    { x: 0.5, y: 4, z: -3 },
    { x: 0.5, y: 4, z: -5 },
  ],
};

/** The body turned about the hips toward a horizontal direction, as far as `share` of a quarter turn. */
export class Fall {
  readonly isFallen: boolean;
  private readonly axis: Vector;
  private readonly cosine: number;
  private readonly sine: number;

  constructor(readonly tumble: Tumble) {
    const way = headingAngle(tumble.way);
    const angle = (tumble.share * Math.PI) / 2;
    this.isFallen = tumble.share > 0;
    // The upright body's up (0, 1, 0) turns toward the way (sin, 0, cos).
    this.axis = point(Math.cos(way), 0, -Math.sin(way));
    this.cosine = Math.cos(angle);
    this.sine = Math.sin(angle);
  }

  /** A direction turned. */
  rotate(vector: Vector): Vector {
    return this.turnedBy(vector, this.sine);
  }

  /** What `rotate` turned into `vector`. */
  unrotate(vector: Vector): Vector {
    return this.turnedBy(vector, -this.sine);
  }

  /** A point of the upright body, where it is once fallen. */
  place(vector: Vector): Vector {
    const pivot = point(0, body.hipHeight, 0);
    const swung = add(pivot, this.rotate(subtract(vector, pivot)));
    return point(swung.x, swung.y - fallLook.sink * this.sine, swung.z);
  }

  private turnedBy(vector: Vector, sine: number): Vector {
    return add(
      add(scaled(vector, this.cosine), scaled(cross(this.axis, vector), sine)),
      scaled(this.axis, dot(this.axis, vector) * (1 - this.cosine)),
    );
  }
}

export const upright: Tumble = { share: 0, way: 0, brace: 0, kick: 0, isGrounded: false };
