import {
  backWallHeight,
  courtLength,
  courtWidth,
  netHeight,
  netY,
  sideWallHeight,
} from '../config/court.js';
import {
  backWallRestitution,
  ballRadius,
  floor,
  gravity,
  netHit,
  prediction,
  shotSolver,
  sideWallRestitution,
} from '../config/physics.js';
import type { Point } from '../utils/geometry.js';
import { courtHalfOf } from './geometry.js';
import type { Ball, PhysEvent } from './types.js';

const events: PhysEvent[] = [];

/**
 * Advances the ball by deltaTime and returns what it hit on the way.
 * The returned list is reused: it is valid only until the next call.
 */
export function stepBall(ball: Ball, deltaTime: number): readonly PhysEvent[] {
  events.length = 0;
  const previousY = ball.y;
  ball.velocityZ -= gravity * deltaTime;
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
    ball.z >= netHeight ||
    ball.x < 0 ||
    ball.x > courtWidth
  ) {
    return;
  }
  ball.y = netY + (previousY < netY ? -netHit.pushOut : netHit.pushOut);
  ball.velocityY = -ball.velocityY * netHit.rebound;
  ball.velocityX *= netHit.dampX;
  if (ball.velocityZ > 0) {
    ball.velocityZ *= netHit.dampUp;
  }
  events.push({ type: 'net', courtHalf: courtHalfOf(ball.y) });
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
  if (impact > floor.minBounceSpeed) {
    ball.velocityZ = impact * floor.restitution;
    ball.velocityX *= floor.friction;
    ball.velocityY *= floor.friction;
    if (!ball.isOut) {
      events.push({ type: 'floor', courtHalf: courtHalfOf(ball.y) });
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
    events.push({ type: 'out', courtHalf: courtHalfOf(ball.y) });
    return;
  }
  ball.x = ball.x < ballRadius ? ballRadius : courtWidth - ballRadius;
  ball.velocityX = -ball.velocityX * sideWallRestitution;
  events.push({ type: 'wall', courtHalf: courtHalfOf(ball.y) });
}

function collideWithBackWalls(ball: Ball): void {
  if (ball.y >= ballRadius && ball.y <= courtLength - ballRadius) {
    return;
  }
  if (ball.z > backWallHeight) {
    ball.isOut = true;
    events.push({ type: 'out', courtHalf: courtHalfOf(ball.y) });
    return;
  }
  ball.y = ball.y < ballRadius ? ballRadius : courtLength - ballRadius;
  ball.velocityY = -ball.velocityY * backWallRestitution;
  events.push({ type: 'wall', courtHalf: courtHalfOf(ball.y) });
}

/** Where the ball will first touch the floor; null if it flies out first. */
export function predictLanding(ball: Ball): Point | null {
  const probe = { ...ball };
  for (let step = 0; step < prediction.landingSteps; step++) {
    for (const event of stepBall(probe, prediction.stepTime)) {
      if (event.type === 'floor') {
        return [probe.x, probe.y];
      }
      if (event.type === 'out') {
        return null;
      }
    }
  }
  return null;
}

export type Velocity = { velocityX: number; velocityY: number; velocityZ: number };

/**
 * Velocity with which the ball from its current point lands at (targetX, targetY),
 * clearing the net by clearance. horizontalSpeed — desired horizontal speed.
 */
export function solveShot(
  ball: Ball,
  targetX: number,
  targetY: number,
  horizontalSpeed: number,
  clearance: number,
): Velocity {
  const deltaX = targetX - ball.x;
  const deltaY = targetY - ball.y;
  const distance = Math.max(shotSolver.minDistance, Math.hypot(deltaX, deltaY));
  let flightTime = distance / horizontalSpeed;
  let velocityX = 0;
  let velocityY = 0;
  let velocityZ = 0;
  for (let iteration = 0; iteration < shotSolver.iterations; iteration++) {
    velocityX = deltaX / flightTime;
    velocityY = deltaY / flightTime;
    velocityZ = ((gravity * flightTime * flightTime) / 2 - ball.z) / flightTime;
    let clearsNet = true;
    if ((ball.y - netY) * (targetY - netY) < 0 && velocityY !== 0) {
      const netTime = (netY - ball.y) / velocityY;
      const heightAtNet = ball.z + velocityZ * netTime - (gravity * netTime * netTime) / 2;
      if (heightAtNet < netHeight + clearance) {
        clearsNet = false;
      }
    }
    if (clearsNet) {
      break;
    }
    flightTime *= shotSolver.timeGrowth;
  }
  return { velocityX, velocityY, velocityZ };
}
