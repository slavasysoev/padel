import {
  backWallHeight,
  centerX,
  courtLength,
  courtWidth,
  netHeight,
  netY,
  sideGlassLength,
  sideWallHeight,
} from '../config/court.js';
import {
  airDrag,
  backWallRestitution,
  ballRadius,
  floor,
  gravity,
  meshWall,
  netCord,
  netHit,
  prediction,
  sideWallRestitution,
  spinEffect,
} from '../config/physics.js';
import type { Point } from '../utils/geometry.js';
import { degreesToRadians } from '../utils/math.js';
import { hashRandom } from '../utils/random.js';
import { courtHalfOf } from './geometry.js';
import { CourtWall, PhysicsEventType, type Ball, type PhysicsEvent, type Team } from './types.js';

const events: PhysicsEvent[] = [];

/**
 * Advances the ball by deltaTime and returns what it hit on the way.
 * The returned list is reused: it is valid only until the next call.
 */
export function stepBall(ball: Ball, deltaTime: number): readonly PhysicsEvent[] {
  events.length = 0;
  const previousY = ball.y;
  // Magnus effect: topspin pulls the ball down, backspin holds it up.
  const magnus = spinEffect.magnus * ball.spin * Math.hypot(ball.velocityX, ball.velocityY);
  ball.velocityZ -= (gravity * ball.weight + magnus) * deltaTime;
  ball.velocityX += ball.curve * deltaTime;
  ball.spin *= 1 - spinEffect.decay * deltaTime;
  const drag = airDrag * Math.hypot(ball.velocityX, ball.velocityY, ball.velocityZ) * deltaTime;
  ball.velocityX -= ball.velocityX * drag;
  ball.velocityY -= ball.velocityY * drag;
  ball.velocityZ -= ball.velocityZ * drag;
  ball.x += ball.velocityX * deltaTime;
  ball.y += ball.velocityY * deltaTime;
  ball.z += ball.velocityZ * deltaTime;

  collideWithNet(ball, previousY);
  collideWithFloor(ball);
  if (!ball.isOut) {
    collideWithSideWalls(ball);
  }
  if (!ball.isOut) {
    collideWithBackWalls(ball);
  }
  return events;
}

function collideWithNet(ball: Ball, previousY: number): void {
  if (
    ball.isOut ||
    previousY === ball.y ||
    (previousY - netY) * (ball.y - netY) > 0 ||
    ball.z >= netHeight + netCord.band ||
    ball.x < 0 ||
    ball.x > courtWidth
  ) {
    return;
  }
  if (ball.z > netHeight - netCord.band) {
    clipNetCord(ball, previousY);
    return;
  }
  ball.y = netY + (previousY < netY ? -netHit.pushOut : netHit.pushOut);
  ball.velocityY = -ball.velocityY * netHit.rebound;
  ball.velocityX *= netHit.dampX;
  if (ball.velocityZ > 0) {
    ball.velocityZ *= netHit.dampUp;
  }
  events.push({ type: PhysicsEventType.Net, courtHalf: courtHalfOf(ball.y) });
}

/** The ball clips the cord: it pops up, loses speed, and either rolls over or drops back. */
function clipNetCord(ball: Ball, previousY: number): void {
  const isRollingOver = hashRandom(ball.x, ball.z) < netCord.passChance;
  const towardNet = previousY < netY ? -1 : 1;
  ball.velocityY *= isRollingOver ? netCord.keepSpeed : -netCord.keepSpeed;
  ball.velocityX *= netCord.keepSpeed;
  ball.velocityZ = Math.abs(ball.velocityZ) * netCord.keepSpeed + netCord.kick;
  ball.spin = 0;
  ball.y = netY + (isRollingOver ? -towardNet : towardNet) * netHit.pushOut;
  events.push({ type: PhysicsEventType.Net, courtHalf: courtHalfOf(ball.y) });
}

function collideWithFloor(ball: Ball): void {
  if (ball.z >= 0) {
    return;
  }
  ball.z = 0;
  if (ball.velocityZ >= 0) {
    return;
  }
  const impact = -ball.velocityZ;
  // A heavy ball dies on its first bounce; the curve is gone with it.
  const weight = ball.weight;
  ball.weight = 1;
  ball.curve = 0;
  if (impact > floor.minBounceSpeed) {
    // Backspin makes the ball sit low and slow; topspin makes it kick on.
    ball.velocityZ =
      (impact * (floor.restitution + spinEffect.floorBounce * Math.min(0, ball.spin))) / weight;
    const grip = floor.friction + spinEffect.floorGrip * ball.spin;
    ball.velocityX *= grip;
    ball.velocityY *= grip;
    ball.spin *= spinEffect.keptOnBounce;
    if (!ball.isOut) {
      events.push({ type: PhysicsEventType.Floor, courtHalf: courtHalfOf(ball.y) });
    }
  } else {
    ball.velocityZ = 0;
    ball.velocityX *= floor.rollFriction;
    ball.velocityY *= floor.rollFriction;
  }
}

function collideWithSideWalls(ball: Ball): void {
  if (ball.x >= ballRadius && ball.x <= courtWidth - ballRadius) {
    return;
  }
  if (ball.z > sideWallHeight) {
    ball.isOut = true;
    events.push({ type: PhysicsEventType.Out, courtHalf: courtHalfOf(ball.y) });
    return;
  }
  ball.x = ball.x < ballRadius ? ballRadius : courtWidth - ballRadius;
  const impactSpeed = Math.abs(ball.velocityX);
  if (ball.y > sideGlassLength && ball.y < courtLength - sideGlassLength) {
    bounceOffMesh(ball);
  } else {
    spinOffWall(ball, impactSpeed);
    ball.velocityX = -ball.velocityX * sideWallRestitution;
  }
  events.push({
    type: PhysicsEventType.Wall,
    courtHalf: courtHalfOf(ball.y),
    wallHit: { wall: ball.x < centerX ? CourtWall.Left : CourtWall.Right, impactSpeed },
  });
}

function collideWithBackWalls(ball: Ball): void {
  if (ball.y >= ballRadius && ball.y <= courtLength - ballRadius) {
    return;
  }
  if (ball.z > backWallHeight) {
    ball.isOut = true;
    events.push({ type: PhysicsEventType.Out, courtHalf: courtHalfOf(ball.y) });
    return;
  }
  ball.y = ball.y < ballRadius ? ballRadius : courtLength - ballRadius;
  const impactSpeed = Math.abs(ball.velocityY);
  spinOffWall(ball, impactSpeed);
  ball.velocityY = -ball.velocityY * backWallRestitution;
  events.push({
    type: PhysicsEventType.Wall,
    courtHalf: courtHalfOf(ball.y),
    wallHit: { wall: ball.y < netY ? CourtWall.Far : CourtWall.Near, impactSpeed },
  });
}

/** The mesh gives: a weak rebound that wanders, and the spin is gone. */
function bounceOffMesh(ball: Ball): void {
  const wander = 1 + (hashRandom(ball.y, ball.z) * 2 - 1) * meshWall.jitter;
  ball.velocityX = -ball.velocityX * meshWall.restitution * wander;
  ball.velocityY *= meshWall.damp;
  ball.velocityZ *= meshWall.damp;
  ball.spin = 0;
}

/** The spinning ball grips the glass: topspin climbs it, backspin slides down it. */
function spinOffWall(ball: Ball, impact: number): void {
  ball.velocityZ += spinEffect.wallLift * ball.spin * impact;
  ball.spin *= spinEffect.keptOnBounce;
}

/** Where the ball will first touch the floor; null if it flies out first. */
export function predictLanding(ball: Ball): Point | null {
  return firstBounce(ball, () => false);
}

export type Velocity = { velocityX: number; velocityY: number; velocityZ: number };

/**
 * Velocity of a ball launched toward the point (aimX, aimY) on the floor plan,
 * at `angle` degrees above the horizontal, with total `speed`.
 */
export function launchVelocity(
  ball: Ball,
  aimX: number,
  aimY: number,
  angle: number,
  speed: number,
): Velocity {
  const deltaX = aimX - ball.x;
  const deltaY = aimY - ball.y;
  const distance = Math.hypot(deltaX, deltaY) || 1;
  const radians = degreesToRadians(angle);
  const horizontalSpeed = speed * Math.cos(radians);
  return {
    velocityX: (deltaX / distance) * horizontalSpeed,
    velocityY: (deltaY / distance) * horizontalSpeed,
    velocityZ: speed * Math.sin(radians),
  };
}

/**
 * Where the ball hit by `hitter` first bounces; null if it flies out or hits a wall before that.
 * The hitter's own walls are allowed: the ball flies on off them.
 */
export function predictBounce(ball: Ball, hitter: Team): Point | null {
  return firstBounce(
    ball,
    (event) => event.type === PhysicsEventType.Wall && event.courtHalf !== hitter,
  );
}

/** Where a copy of the ball first touches the floor; null if it flies out or `isStopped` ends the flight. */
function firstBounce(ball: Ball, isStopped: (event: PhysicsEvent) => boolean): Point | null {
  const probe = { ...ball };
  for (let step = 0; step < prediction.landingSteps; step++) {
    for (const event of stepBall(probe, prediction.stepTime)) {
      if (event.type === PhysicsEventType.Floor) {
        return [probe.x, probe.y];
      }
      if (event.type === PhysicsEventType.Out || isStopped(event)) {
        return null;
      }
    }
  }
  return null;
}
