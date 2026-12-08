// Where a flying ball can be returned, and whether a player gets there in time.
import { botBehavior } from '../../config/bots.js';
import { prediction } from '../../config/physics.js';
import { inertia, reach } from '../../config/players.js';
import { reachOf } from '../abilities/abilities.js';
import { stepBall } from '../ball/physics.js';
import { clamp } from '../../utils/math.js';
import { courtHalfOf, isFlyingIntoOwnGlass } from '../geometry.js';
import { judgeBallEvent, type RallySituation } from '../rules/judge.js';
import { PhysicsEventType, type Ball, type Intercept, type Player, type Team } from '../types.js';
import { runSpeedOf } from './players.js';

/**
 * Simulates the flight of `probe`, moving it, and collects the points where the team can legally
 * return it; null — the hitter's fault (out, glass, net): the ball should be let go.
 */
export function predictIntercepts(
  probe: Ball,
  team: Team,
  situation: RallySituation,
): Intercept[] | null {
  const results: Intercept[] = [];
  for (let step = 0; step < prediction.interceptSteps; step++) {
    for (const event of stepBall(probe, prediction.stepTime)) {
      if (event.type === PhysicsEventType.Floor) {
        situation.bounces++;
      }
      const judgement = judgeBallEvent(event, probe, situation);
      if (judgement.kind === 'fault') {
        return null;
      }
      if (judgement.kind === 'pointForLastHitter') {
        return results;
      }
    }
    const isReachable =
      probe.z >= botBehavior.candidateMinZ && probe.z <= botBehavior.candidateMaxZ;
    if (
      courtHalfOf(probe.y) === team &&
      isReachable &&
      !(situation.isServe && situation.bounces === 0)
    ) {
      results.push({
        x: probe.x,
        y: probe.y,
        z: probe.z,
        time: (step + 1) * prediction.stepTime,
        bounces: situation.bounces,
        isContraparedBall: isFlyingIntoOwnGlass(probe, team),
      });
    }
  }
  return results;
}

/**
 * How much farther the player has to run than they can by the intercept; ≤ 0 — in time. For
 * `delay` s they run on as they do now, and only then set off to it.
 */
export function slackOf(player: Player, intercept: Intercept, delay = 0): number {
  const deltaX = intercept.x - player.velocityX * delay - player.x;
  const deltaY = intercept.y - player.velocityY * delay - player.y;
  const distance = Math.hypot(deltaX, deltaY);
  // Long arms reach farther.
  const distanceToRun = distance - botBehavior.reachSlack - (reachOf(player) - reach);
  const topSpeed = runSpeedOf(player);
  const approach = player.velocityX * deltaX + player.velocityY * deltaY;
  const speedToward = distance > 0 ? approach / distance : 0;
  const runTime = intercept.time - delay - timeToTurn(clamp(speedToward / topSpeed, -1, 1));
  return distanceToRun - topSpeed * Math.max(0, runTime);
}

/**
 * What getting up to the top speed costs a player already running at `share` of it toward the
 * ball, or away from it (below 0), against running at it all along, s.
 */
function timeToTurn(share: number): number {
  if (share >= 0) {
    return ((1 - share) ** 2 * inertia.accelerationTime) / 2;
  }
  // They brake, carried away meanwhile, and set off from a standstill.
  const braking = -share * inertia.brakingTime;
  return braking + (-share * braking) / 2 + inertia.accelerationTime / 2;
}
