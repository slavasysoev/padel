// The hitter's partner ducks under a ball flying over them from behind.
import { gravity } from '../../config/physics.js';
import { bodyHit, duck } from '../../config/players.js';
import { ball, matchState, rallyState } from '../state.js';
import { Phase, type Player } from '../types.js';
import { closestApproach } from './dive.js';
import { isDown } from './fall.js';

/** Whether the ball is about to pass over the player at the height of the head. */
export function isDuckDue(player: Player): boolean {
  const isPartners = player.team === rallyState.lastHitTeam && player !== rallyState.lastHitter;
  if (matchState.phase !== Phase.Rally || !isPartners || isDown(player)) {
    return false;
  }
  const approach = closestApproach(player, ball);
  if (!approach || approach.distance > duck.distance || approach.time > duck.leadTime) {
    return false;
  }
  const { time } = approach;
  const fallen = (gravity * ball.gravityScale * ball.weight * time ** 2) / 2;
  const z = ball.z + ball.velocityZ * time - fallen;
  return z >= bodyHit.height && z <= duck.maxZ;
}

export function updateDucks(): void {
  for (const player of matchState.players) {
    if (isDuckDue(player)) {
      player.duckRemaining = duck.holdTime;
    }
  }
}
