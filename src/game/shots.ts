import { botBehavior, botError } from '../config/ai.js';
import { centerX, netY } from '../config/court.js';
import { prediction } from '../config/physics.js';
import { hitMaxZ, human, reach, sweetSpot, swingTime } from '../config/players.js';
import {
  bandeja,
  chargeHint,
  contrapared,
  drive,
  humanAim,
  lobSpec,
  slice,
  smashSpec,
  type Trajectory,
} from '../config/shots.js';
import { playSound } from '../audio/effects.js';
import { aimAxes, type Controls } from '../input/controls.js';
import { held } from '../input/keyboard.js';
import { courtHalfOf, distanceToNet, forwardOf, yFromBaseline } from './geometry.js';
import { stepBall } from './physics.js';
import { botPower, launchBall, type ShotPlan } from './power.js';
import { registerHit } from './rally.js';
import { ball, distanceToBall, matchState, rallyState } from './state.js';
import type { Ball, Player } from './types.js';

export function canHit(player: Player): boolean {
  if (matchState.phase !== 'rally') {
    return false;
  }
  if (player.team === rallyState.lastHitTeam) {
    return false;
  }
  // A serve can't be returned on the fly.
  if (rallyState.isServe && rallyState.bounces === 0) {
    return false;
  }
  if (rallyState.bounces >= 2) {
    return false;
  }
  if (ball.isOut) {
    return false;
  }
  if (courtHalfOf(ball.y) !== player.team) {
    return false;
  }
  if (ball.z > hitMaxZ) {
    return false;
  }
  return distanceToBall(player) < reach;
}

/**
 * Trajectory of a shot hit at height `contactZ`. `arc` is up/down held: 1, 0, −1.
 * A lob with down held goes off the hitter's own glass. A high ball is automatically smashed,
 * or played as a bandeja with slice. Otherwise `arc` picks a high, normal or flat drive.
 */
export function shotTrajectory(
  isLob: boolean,
  arc: number,
  contactZ: number,
  isSlice: boolean,
): Trajectory {
  if (isLob && arc < 0) {
    return contrapared.trajectory;
  }
  if (!isLob && contactZ > smashSpec.minZ) {
    return isSlice ? bandeja : smashSpec.trajectory;
  }
  if (isLob) {
    return isSlice ? { ...lobSpec, spin: slice.spin } : lobSpec;
  }
  let trajectory = drive.normal;
  if (arc > 0) {
    trajectory = drive.high;
  } else if (arc < 0) {
    trajectory = drive.flat;
  }
  if (!isSlice) {
    return trajectory;
  }
  return {
    ...trajectory,
    speedAtZero: trajectory.speedAtZero * slice.driveSpeedScale,
    speedAtFull: trajectory.speedAtFull * slice.driveSpeedScale,
    spin: slice.spin,
  };
}

/**
 * A shot from the ball toward (aimX, aimDepth from the net); the depth sets only the direction.
 * A shot off the own glass aims behind the hitter instead.
 */
function rallyPlan(
  from: Ball,
  player: Player,
  trajectory: Trajectory,
  aimX: number,
  aimDepth: number,
): ShotPlan {
  const depth = trajectory === contrapared.trajectory ? contrapared.aimDepth : aimDepth;
  return {
    from,
    team: player.team,
    aimX,
    aimY: netY + forwardOf(player.team) * depth,
    trajectory,
  };
}

/** The shot a human plays from `from` with the keys held now. */
function humanPlan(
  player: Player,
  controls: Controls,
  from: Ball,
  isLob: boolean,
  aimX: number,
): ShotPlan {
  const arc = aimAxes(controls).y;
  const trajectory = shotTrajectory(isLob, arc, from.z, held(controls.slice) > 0);
  return rallyPlan(from, player, trajectory, aimX, humanAim.depth);
}

/**
 * Hits the ball along the plan with spread `error`. The power sets the launch speed,
 * so where the ball lands follows from the physics.
 */
function strike(
  player: Player,
  isLob: boolean,
  plan: ShotPlan,
  error: number,
  power: number,
): void {
  launchBall(ball, plan, power, error);
  registerHit(player.team, false);
  player.swingHasHit = true;
  if (player.swingRemaining <= 0) {
    player.swingRemaining = swingTime;
    player.swingIsLob = isLob;
  }
  const isOverhead = plan.trajectory === smashSpec.trajectory || plan.trajectory === bandeja;
  playSound(isOverhead ? 'smash' : 'hit');
}

function humanHit(player: Player): void {
  if (!player.controls) {
    return;
  }
  const aim = aimAxes(player.controls);
  const targetX =
    aim.x === 0
      ? centerX + (Math.random() - 1 / 2) * humanAim.randomSpread
      : centerX + aim.x * humanAim.sideX;
  const error =
    human.aimError + Math.abs(distanceToBall(player) - sweetSpot) * human.offCenterError;
  const plan = humanPlan(player, player.controls, ball, player.swingIsLob, targetX);
  strike(player, player.swingIsLob, plan, error, player.power);
}

/**
 * Where the player will likely meet the ball: the first predicted point within reach;
 * if there is none, at their position at the usual contact height.
 */
function expectedContact(player: Player): Ball {
  const probe = { ...ball };
  for (let step = 0; step < prediction.interceptSteps && !probe.isOut; step++) {
    stepBall(probe, prediction.stepTime);
    if (probe.z <= hitMaxZ && Math.hypot(probe.x - player.x, probe.y - player.y) < reach) {
      return probe;
    }
  }
  return { ...ball, x: player.x, y: player.y, z: chargeHint.contactHeight };
}

/** The rally hit the player is charging, from where they will likely meet the ball. */
export function chargingRallyPlan(player: Player, controls: Controls): ShotPlan {
  const aimX = centerX + aimAxes(controls).x * humanAim.sideX;
  return humanPlan(player, controls, expectedContact(player), player.chargeIsLob, aimX);
}

function botHit(player: Player): void {
  const opponents = matchState.players.filter((other) => other.team !== player.team);

  // Lob more often if the opponent is at the net.
  const opponentAtNet = opponents.some(
    (opponent) => distanceToNet(opponent.y) < botBehavior.opponentNearNet,
  );
  // The ball got past the bot and flies into its glass: play it off the glass.
  const isOffOwnGlass =
    ball.velocityY * forwardOf(player.team) < 0 &&
    Math.abs(ball.y - yFromBaseline(player.team, 0)) < botBehavior.contraparedWallDistance;
  const isLob =
    isOffOwnGlass ||
    (ball.z < botBehavior.lobMaxZ &&
      Math.random() < (opponentAtNet ? botBehavior.lobChanceVsNet : botBehavior.lobChance));
  const sliceChance = ball.z > smashSpec.minZ ? botBehavior.bandejaChance : botBehavior.sliceChance;
  const trajectory = shotTrajectory(
    isLob,
    isOffOwnGlass ? -1 : 0,
    ball.z,
    Math.random() < sliceChance,
  );

  // Direction — away from opponents, with some randomness.
  let bestX = centerX;
  let bestScore = -Infinity;
  for (const targetX of botBehavior.targetsX) {
    let gap = Infinity;
    for (const opponent of opponents) {
      gap = Math.min(gap, Math.abs(opponent.x - targetX));
    }
    const score = gap + Math.random() * botBehavior.targetRandom;
    if (score > bestScore) {
      bestScore = score;
      bestX = targetX;
    }
  }

  // Shortened if all opponents are back.
  const allDeep = opponents.every(
    (opponent) => distanceToNet(opponent.y) > botBehavior.opponentAllDeep,
  );
  let depth: number;
  if (isLob) {
    depth = botBehavior.lobDepth + Math.random() * botBehavior.lobDepthRandom;
  } else if (allDeep && Math.random() < botBehavior.dropChance) {
    depth = botBehavior.dropDepth;
  } else {
    depth = botBehavior.depthMin + Math.random() * botBehavior.depthRandom;
  }

  const incomingSpeed = Math.hypot(ball.velocityX, ball.velocityY);
  const error =
    player.aimError *
    (botError.base + Math.abs(distanceToBall(player) - sweetSpot) * botError.offCenter) *
    (botError.speedBase + incomingSpeed / botError.speedDivisor) *
    (rallyState.bounces === 0 ? botError.volley : 1) *
    (1 + rallyState.hits * botError.perRallyHit);
  const plan = rallyPlan(ball, player, trajectory, bestX, depth);
  strike(player, isLob, plan, error, botPower(plan, depth, player.aimError));
}

/** The bot only volleys at the net or if it planned to. */
function botWantsBall(player: Player): boolean {
  if (rallyState.bounces >= 1) {
    return true;
  }
  if (distanceToNet(player.y) < botBehavior.volleyZone) {
    return true;
  }
  return (
    player.botState === 'chase' && player.chaseTarget !== null && player.chaseTarget.bounces === 0
  );
}

/** Checks whether anyone hit the ball on this substep. */
export function checkHits(): void {
  for (const player of matchState.players) {
    const distance = distanceToBall(player);
    const previousDistance = player.previousDistance;
    player.previousDistance = distance;
    if (!canHit(player)) {
      continue;
    }
    if (player.controls) {
      if (player.swingRemaining > 0 && !player.swingHasHit) {
        humanHit(player);
        return;
      }
    } else if (
      rallyState.teamIsReturning[player.team] &&
      (distance < botBehavior.hitDistance || distance > previousDistance) &&
      botWantsBall(player)
    ) {
      botHit(player);
      return;
    }
  }
}
