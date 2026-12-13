// How a player's velocity changes: speeding up, braking and turning with inertia.
import { inertia } from '../../config/players.js';
import { speedScaleOf } from '../abilities/status.js';
import type { Player } from '../types.js';

/** Velocity on the floor, m/s. */
export type Move = { velocityX: number; velocityY: number };
/** Top running speed across (x) and along (y) the court, m/s. */
export type TopSpeed = { speedX: number; speedY: number };

export const standStill: Move = { velocityX: 0, velocityY: 0 };

/**
 * The velocity after running toward `target` for `deltaTime` s: from a standstill to the top
 * speed in `inertia.accelerationTime`, from it to a stop in `inertia.brakingTime`. A change
 * against the current motion — slowing down or turning — is made at the braking rate, so a turn
 * bends the path into an arc.
 */
export function steer(velocity: Move, target: Move, topSpeed: TopSpeed, deltaTime: number): Move {
  // In shares of the top speed the player speeds up and brakes alike in every direction.
  const shareX = velocity.velocityX / topSpeed.speedX;
  const shareY = velocity.velocityY / topSpeed.speedY;
  const changeX = target.velocityX / topSpeed.speedX - shareX;
  const changeY = target.velocityY / topSpeed.speedY - shareY;
  const change = Math.hypot(changeX, changeY);
  const isBraking = changeX * shareX + changeY * shareY < 0;
  const maxChange = deltaTime / (isBraking ? inertia.brakingTime : inertia.accelerationTime);
  if (change <= maxChange) {
    return { velocityX: target.velocityX, velocityY: target.velocityY };
  }
  const fraction = maxChange / change;
  return {
    velocityX: velocity.velocityX + (target.velocityX - velocity.velocityX) * fraction,
    velocityY: velocity.velocityY + (target.velocityY - velocity.velocityY) * fraction,
  };
}

/** The fastest speed toward a spot `distance` m away at which the player can still stop on it, m/s. */
export function arrivalSpeed(distance: number, topSpeed: number): number {
  return Math.sqrt((2 * topSpeed * distance) / inertia.brakingTime);
}

/** The player's top running speed with abilities applied, m/s: a human's across the court. */
export function runSpeedOf(player: Player): number {
  return player.skill.speed * speedScaleOf(player);
}
