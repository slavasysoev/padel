import { botBehavior } from '../../config/bots.js';
import { selfDefenseDistance, swingRemainingAfterContact } from '../../config/players.js';
import { rollWhiff, reachOf } from '../abilities/status.js';
import { botHit, botWantsBall } from '../players/botShots.js';
import { isDiveDue, startDive } from '../players/dive.js';
import { ball, distanceToBall, isTraining, matchState, rallyState } from '../state.js';
import { canHit, humanHit, isBallPlayable, isClimbing, whiff } from './shots.js';
import { isHuman } from '../types.js';

/** Checks whether anyone hit the ball on this substep. */
export function checkHits(): void {
  for (const player of matchState.players) {
    // The bot of the training only feeds the ball.
    if (isTraining() && !isHuman(player)) {
      continue;
    }
    const distance = distanceToBall(player);
    const previousDistance = player.previousDistance;
    player.previousDistance = distance;
    if (isBallPlayable(player) && distance >= reachOf(player) && isDiveDue(player)) {
      startDive(player);
    }
    if (!canHit(player)) {
      continue;
    }
    if (isHuman(player)) {
      if (player.swingRemaining > 0 && !player.swingHasHit) {
        // The racket waits at the contact point for a low ball to climb, unless it flies into the player.
        if (isClimbing(ball) && distance >= selfDefenseDistance) {
          player.swingRemaining = Math.max(player.swingRemaining, swingRemainingAfterContact);
          continue;
        }
        if (rollWhiff(player)) {
          whiff(player);
          continue;
        }
        humanHit(player);
        return;
      }
    } else if (
      rallyState.returningTeam === player.team &&
      // A swing that has missed the ball is not taken again.
      !(player.swingRemaining > 0 && player.swingHasHit) &&
      (distance < botBehavior.hitDistance || distance > previousDistance) &&
      botWantsBall(player)
    ) {
      if (rollWhiff(player)) {
        whiff(player);
        continue;
      }
      botHit(player);
      return;
    }
  }
}
