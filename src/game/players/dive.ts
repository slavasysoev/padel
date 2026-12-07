// The dive: a ball that will pass just out of the racket's reach is met in a flying dive; the
// player then lies on the floor for a while, unable to move or hit.
import { dive, stamina, sweetSpot } from '../../config/players.js';
import { SoundName } from '../../config/sounds.js';
import { playSound } from '../../audio/effects.js';
import { isRooted, reachOf } from '../abilities/abilities.js';
import { shortOfNet } from './players.js';
import { spendStamina } from './stamina.js';
import { ball, displayState, isLeftToPartner, rallyState } from '../state.js';
import { ImpactKind, type Ball, type Player } from '../types.js';
import type { Position } from '../../utils/geometry.js';

/** Where the ball's flight comes nearest to a point, how near, and in how many seconds. */
export type Approach = { x: number; y: number; distance: number; time: number };

/** Null if the ball is not flying toward the point's side of its path any more (or not at all). */
export function closestApproach(from: Position, flying: Ball): Approach | null {
  const speed = Math.hypot(flying.velocityX, flying.velocityY);
  if (speed === 0) {
    return null;
  }
  const directionX = flying.velocityX / speed;
  const directionY = flying.velocityY / speed;
  const along = (from.x - flying.x) * directionX + (from.y - flying.y) * directionY;
  if (along <= 0) {
    return null;
  }
  const x = flying.x + directionX * along;
  const y = flying.y + directionY * along;
  return { x, y, distance: Math.hypot(from.x - x, from.y - y), time: along / speed };
}

/**
 * A willing player dives for a ball low enough that will pass them at a distance only a dive
 * covers, and soon enough for the dive to meet it.
 */
export function isDiveDue(player: Player): boolean {
  if (player.diveRemaining > 0 || isRooted(player) || player.bumpRemaining > 0) {
    return false;
  }
  if (ball.z > dive.maxZ) {
    return false;
  }
  const approach = closestApproach(player, ball);
  return (
    isWilling(player) &&
    approach !== null &&
    approach.distance > reachOf(player) &&
    approach.distance <= dive.reach &&
    approach.time <= dive.time
  );
}

/** A human dives with a swing under way, a bot if it has it in mind for this point. */
function isWilling(player: Player): boolean {
  if (player.controls) {
    return player.swingRemaining > 0 && !player.swingHasHit;
  }
  return player.isDiver && rallyState.returningTeam === player.team && !isLeftToPartner(player);
}

/** The player flies toward the ball's closest pass, stopping a comfortable distance from it. */
export function startDive(player: Player): void {
  const approach = closestApproach(player, ball);
  if (!approach) {
    return;
  }
  const deltaX = approach.x - player.x;
  // Not into the net: a dive that loses the point is no help.
  const deltaY = shortOfNet(player.team, approach.y) - player.y;
  const distance = Math.hypot(deltaX, deltaY);
  const length = Math.min(dive.distance, distance - sweetSpot);
  if (length <= 0) {
    return;
  }
  const speed = length / dive.time;
  spendStamina(player, stamina.dive);
  player.diveRemaining = dive.time;
  player.velocityX = (deltaX / distance) * speed;
  player.velocityY = (deltaY / distance) * speed;
  player.diveDirectionX = deltaX / distance;
  player.diveDirectionY = deltaY / distance;
  displayState.impacts.push({ kind: ImpactKind.Dash, x: player.x, y: player.y, z: 0 });
  playSound(SoundName.Dash);
}
