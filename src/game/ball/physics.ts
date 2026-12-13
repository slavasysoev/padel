import {
  backWallHeight,
  centerX,
  courtLength,
  courtWidth,
  netHeight,
  netY,
  sideGlassLength,
  sideWallHeight,
} from '../../config/court.js';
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
  standsRebound,
} from '../../config/physics.js';
import type { Point } from '../../utils/geometry.js';
import { degreesToRadians } from '../../utils/math.js';
import { groundFarY, stands } from '../../config/venue.js';
import { hashRandom } from '../../utils/random.js';
import { courtHalfOf, isBesideCourt, isInSideOpening } from '../geometry.js';
import { CourtWall, PhysicsEventType, type Ball, type PhysicsEvent, type Team } from '../types.js';

const events: PhysicsEvent[] = [];

/**
 * Advances the ball by deltaTime and returns what it hit on the way.
 * The returned list is reused: it is valid only until the next call.
 */
export function stepBall(ball: Ball, deltaTime: number): readonly PhysicsEvent[] {
  // Resetting the length of an empty array costs most of a step: do it only after a collision.
  if (events.length > 0) {
    events.length = 0;
  }
  deltaTime *= ball.pace;
  const previousX = ball.x;
  const previousY = ball.y;
  // Weaker gravity slows the whole flight down, what the spin does included.
  const flightPace = Math.sqrt(ball.gravityScale);
  // Magnus effect: topspin pulls the ball down, backspin holds it up.
  // Math.sqrt here and below: Math.hypot is much slower, and the predictions step the ball a lot.
  const magnus =
    spinEffect.magnus *
    flightPace *
    ball.spin *
    Math.sqrt(ball.velocityX * ball.velocityX + ball.velocityY * ball.velocityY);
  ball.velocityZ -= (gravity * ball.gravityScale * ball.weight + magnus) * deltaTime;
  ball.spin *= 1 - spinEffect.decay * flightPace * deltaTime;
  const speed = Math.sqrt(
    ball.velocityX * ball.velocityX +
      ball.velocityY * ball.velocityY +
      ball.velocityZ * ball.velocityZ,
  );
  const drag = airDrag * speed * deltaTime;
  ball.velocityX -= ball.velocityX * drag;
  ball.velocityY -= ball.velocityY * drag;
  ball.velocityZ -= ball.velocityZ * drag;
  ball.x += ball.velocityX * deltaTime;
  ball.y += ball.velocityY * deltaTime;
  ball.z += ball.velocityZ * deltaTime;

  collideWithNet(ball, previousY);
  collideWithFloor(ball);
  if (ball.isOut) {
    // Past the ends of the court there are no stands.
    if (isBesideCourt(previousX) && ball.y >= 0 && ball.y <= courtLength) {
      collideWithStands(ball, previousX);
    }
    return events;
  }
  if (isBesideCourt(previousX)) {
    collideBesideCourt(ball, previousX);
    return events;
  }
  collideWithSideWalls(ball);
  collideWithBackWalls(ball);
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
  const netImpactSpeed = Math.abs(ball.velocityY);
  const netDirection = Math.sign(netY - previousY);
  if (ball.z > netHeight - netCord.band) {
    clipNetCord(ball, previousY);
  } else {
    ball.y = netY + (previousY < netY ? -netHit.pushOut : netHit.pushOut);
    ball.velocityY = -ball.velocityY * netHit.rebound;
    ball.velocityX *= netHit.dampX;
    if (ball.velocityZ > 0) {
      ball.velocityZ *= netHit.dampUp;
    }
  }
  events.push({
    type: PhysicsEventType.Net,
    courtHalf: courtHalfOf(ball.y),
    netImpactSpeed,
    netDirection,
  });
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
}

/** Behind the far wall the ground ends, and the ball falls on. */
function collideWithFloor(ball: Ball): void {
  if (ball.z >= 0 || ball.y < groundFarY) {
    return;
  }
  ball.z = 0;
  if (ball.velocityZ >= 0) {
    return;
  }
  const impact = -ball.velocityZ;
  // A heavy ball dies on its first bounce, a light one kicks up; a curve shot kicks sideways off it.
  const weight = ball.weight;
  ball.weight = 1;
  ball.velocityX += ball.kick;
  ball.kick = 0;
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

/** No wall stops the ball over the side walls or in their opening. */
function isPastSideWalls(ball: Ball): boolean {
  return ball.z > sideWallHeight || isInSideOpening(ball.y, ball.z);
}

/** Over a side wall or through its opening the ball leaves the court, still in play. */
function collideWithSideWalls(ball: Ball): void {
  if (ball.x >= ballRadius && ball.x <= courtWidth - ballRadius) {
    return;
  }
  if (isPastSideWalls(ball)) {
    if (isBesideCourt(ball.x)) {
      events.push({ type: PhysicsEventType.Exit, courtHalf: courtHalfOf(ball.y) });
    }
    return;
  }
  ball.x = ball.x < ballRadius ? ballRadius : courtWidth - ballRadius;
  const impactSpeed = Math.abs(ball.velocityX);
  const isMesh = ball.y > sideGlassLength && ball.y < courtLength - sideGlassLength;
  if (isMesh) {
    bounceOffMesh(ball);
  } else {
    spinOffWall(ball, impactSpeed);
    ball.velocityX = -ball.velocityX * sideWallRestitution;
  }
  events.push({
    type: PhysicsEventType.Wall,
    courtHalf: courtHalfOf(ball.y),
    wallHit: { wall: ball.x < centerX ? CourtWall.Left : CourtWall.Right, impactSpeed },
    isMesh,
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
    isMesh: false,
  });
}

/** The ball flying into the stands past the wall at `previousX`'s side drops in front of them; returns whether it has. */
function collideWithStands(ball: Ball, previousX: number): boolean {
  const outward = previousX < 0 ? -1 : 1;
  const standsX = previousX < 0 ? -stands.firstOffset : courtWidth + stands.firstOffset;
  if ((ball.x - standsX) * outward < 0 || ball.velocityX * outward <= 0) {
    return false;
  }
  ball.x = standsX;
  ball.velocityX = -ball.velocityX * standsRebound;
  ball.velocityY *= standsRebound;
  ball.isOut = true;
  events.push({ type: PhysicsEventType.Stands, courtHalf: courtHalfOf(ball.y) });
  return true;
}

/**
 * The ball beside the court, past the wall at `previousX`'s side, is out of play once it flies
 * into the stands or past the ends of the court, or strikes the outside of the wall: it bounces
 * off it. Over the wall or through the opening it flies back into the court.
 */
function collideBesideCourt(ball: Ball, previousX: number): void {
  if (collideWithStands(ball, previousX)) {
    return;
  }
  const wallX = previousX < 0 ? 0 : courtWidth;
  const outward = previousX < 0 ? -1 : 1;
  const fromWall = (ball.x - wallX) * outward;
  const isPastEnds = ball.y < 0 || ball.y > courtLength;
  const isIntoWall =
    fromWall < ballRadius && ball.velocityX * outward < 0 && !isPastSideWalls(ball);
  if (isIntoWall) {
    ball.x = wallX + outward * ballRadius;
    ball.velocityX = -ball.velocityX * sideWallRestitution;
  }
  if (isPastEnds || isIntoWall) {
    ball.isOut = true;
    events.push({ type: PhysicsEventType.Out, courtHalf: courtHalfOf(ball.y) });
  }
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

export type Velocity = { velocityX: number; velocityY: number; velocityZ: number };

/**
 * Velocity of a ball launched toward the point (aimX, aimY) on the floor plan,
 * at `angle` degrees above the horizontal, with total `speed` under the Earth's gravity: slower
 * where the gravity is weaker, to fly the same arc.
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
  const scaledSpeed = speed * Math.sqrt(ball.gravityScale);
  const horizontalSpeed = scaledSpeed * Math.cos(radians);
  return {
    velocityX: (deltaX / distance) * horizontalSpeed,
    velocityY: (deltaY / distance) * horizontalSpeed,
    velocityZ: scaledSpeed * Math.sin(radians),
  };
}

/**
 * Where the ball hit by `hitter` first bounces; null if it leaves the court or hits a wall before that.
 * The hitter's own glass is allowed, not the mesh: the ball flies on off it.
 */
export function predictBounce(ball: Ball, hitter: Team): Point | null {
  return firstBounce(
    ball,
    (event) => event.type === PhysicsEventType.Wall && (event.courtHalf !== hitter || event.isMesh),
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
      if (
        event.type === PhysicsEventType.Out ||
        event.type === PhysicsEventType.Exit ||
        isStopped(event)
      ) {
        return null;
      }
    }
  }
  return null;
}
