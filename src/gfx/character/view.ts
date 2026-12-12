import type { Position } from '../../utils/geometry.js';
import { degreesToRadians } from '../../utils/math.js';
import type { Fall } from './fall.js';
import { type Vector, point } from './vector.js';
import type { Section } from './spriteCanvas.js';
import { poses } from './poses.js';

/** A point drawn in the sprite, and how much nearer the camera it is than the body's center. */
export type Projected = Position & { depth: number };

/** How high above the players the camera looks from, degrees. */
const viewTiltDegrees = 22;
const viewTilt = degreesToRadians(viewTiltDegrees);
/** A point nearer the camera is drawn lower by this share of how much nearer it is. */
const depthRise = Math.sin(viewTilt);

/** The body, `girth` times a player's, turned to its heading and seen by the camera. */
export class View {
  private readonly cosine: number;
  private readonly sine: number;

  constructor(
    readonly angle: number,
    readonly girth: number,
    private readonly fall: Fall,
  ) {
    this.cosine = Math.cos(angle);
    this.sine = Math.sin(angle);
  }

  get isFallen(): boolean {
    return this.fall.isFallen;
  }

  /** The same body seen with a part of it (the head) turned `yaw` radians further. */
  turnedBy(yaw: number): View {
    return new View(this.angle + yaw, this.girth, this.fall);
  }

  /** A direction of the upright body (a head's feature, an offset), turned as the body has fallen. */
  rotate(vector: Vector): Vector {
    return this.fall.rotate(vector);
  }

  project(vector: Vector): Projected {
    const { across, toward } = this.toCourt(vector);
    return { x: across, y: depthRise * toward - vector.y, depth: toward };
  }

  /** The torso's oval at `center`, `halfWidth` across, turned by `turn` radians beyond the heading. */
  section(center: Vector, turn: number, halfWidth: number): Section {
    const angle = this.angle + turn;
    return {
      ...this.project(center),
      halfWidth:
        this.girth *
        Math.hypot(halfWidth * Math.cos(angle), poses.body.halfDepth * Math.sin(angle)),
    };
  }

  /** The head's surface under a spot of its oval (u right, v down, −1..1): a direction in body space. */
  headSurfaceAt(u: number, v: number): Vector {
    const outward = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    const toward = v * Math.sin(viewTilt) + outward * Math.cos(viewTilt);
    const up = -v * Math.cos(viewTilt) + outward * Math.sin(viewTilt);
    return this.fall.unrotate(
      point(u * this.cosine + toward * this.sine, up, u * this.sine - toward * this.cosine),
    );
  }

  /** Where a point of the head (body space, head radii) shows on its oval, and how much it faces the camera. */
  headSpotOf(feature: Vector): { u: number; v: number; facing: number } {
    const vector = this.fall.rotate(feature);
    const { across, toward } = this.toCourt(vector);
    const facing =
      (toward * Math.cos(viewTilt) + vector.y * Math.sin(viewTilt)) /
      Math.hypot(vector.x, vector.y, vector.z);
    return { u: across, v: toward * Math.sin(viewTilt) - vector.y * Math.cos(viewTilt), facing };
  }

  /** The direction to the camera, in body space. */
  towardCamera(): Vector {
    const level = Math.cos(viewTilt);
    return point(level * this.sine, Math.sin(viewTilt), -level * this.cosine);
  }

  /** Across the screen to the right, and toward the camera. */
  private toCourt(vector: Vector): { across: number; toward: number } {
    return {
      across: vector.x * this.cosine + vector.z * this.sine,
      toward: vector.x * this.sine - vector.z * this.cosine,
    };
  }
}
