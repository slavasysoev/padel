import { botBehavior, botError } from '../config/ai.js';
import { centerX, netY } from '../config/court.js';
import { hitMaxZ, human, reach, sweetSpot, swingTime } from '../config/players.js';
import { drive, humanAim, lobSpec, powerSpec, shotNoise, smashSpec } from '../config/shots.js';
import { playSound } from '../audio/effects.js';
import { aimAxes } from '../input/controls.js';
import { normalNoise } from '../utils/random.js';
import { courtHalfOf, distanceToNet, forwardOf } from './geometry.js';
import { solveShot } from './physics.js';
import { powerErrorScale, powerLobDepthScale, powerSpeedScale } from './power.js';
import { registerHit } from './rally.js';
import { ball, distanceToBall, matchState, rallyState } from './state.js';
import type { Player } from './types.js';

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

/** Hit toward a point (targetX, depth from the net) with spread `error`. A high ball is automatically smashed. */
function strike(
  player: Player,
  isLob: boolean,
  targetX: number,
  depth: number,
  error: number,
  power: number,
): void {
  const isSmash = !isLob && ball.z > smashSpec.minZ;
  const speedScale = powerSpeedScale(power);
  error *= powerErrorScale(power);
  if (isLob) {
    depth = (lobSpec.depth + Math.random() * lobSpec.depthRandom) * powerLobDepthScale(power);
  }
  targetX += normalNoise() * error;
  const targetY =
    netY + forwardOf(player.team) * depth + normalNoise() * error * shotNoise.depthMultiplier;

  let speed: number;
  let clearance: number;
  if (isLob) {
    speed = Math.hypot(targetX - ball.x, targetY - ball.y) / lobSpec.flightTime;
    clearance = lobSpec.netClearance;
  } else if (isSmash) {
    speed = smashSpec.speed * speedScale;
    clearance = smashSpec.netClearance;
  } else {
    speed = (drive.speed + Math.random() * drive.speedRandom) * speedScale;
    clearance = drive.netClearance;
  }
  const velocity = solveShot(ball, targetX, targetY, speed, clearance);
  ball.velocityX = velocity.velocityX;
  ball.velocityY = velocity.velocityY;
  ball.velocityZ = velocity.velocityZ + normalNoise() * error * shotNoise.liftMultiplier;

  registerHit(player.team, false);
  player.swingHasHit = true;
  if (player.swingRemaining <= 0) {
    player.swingRemaining = swingTime;
    player.swingIsLob = isLob;
  }
  playSound(isSmash ? 'smash' : 'hit');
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
  let depth = humanAim.normal;
  if (aim.y > 0) {
    depth = humanAim.deep;
  } else if (aim.y < 0) {
    depth = humanAim.short;
  }
  const error =
    human.aimError + Math.abs(distanceToBall(player) - sweetSpot) * human.offCenterError;
  strike(player, player.swingIsLob, targetX, depth, error, player.power);
}

function botHit(player: Player): void {
  const opponents = matchState.players.filter((other) => other.team !== player.team);

  // Lob more often if the opponent is at the net.
  const opponentAtNet = opponents.some(
    (opponent) => distanceToNet(opponent.y) < botBehavior.opponentNearNet,
  );
  const isLob =
    ball.z < botBehavior.lobMaxZ &&
    Math.random() < (opponentAtNet ? botBehavior.lobChanceVsNet : botBehavior.lobChance);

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
  const depth =
    allDeep && Math.random() < botBehavior.dropChance
      ? botBehavior.dropDepth
      : botBehavior.depthMin + Math.random() * botBehavior.depthRandom;

  const incomingSpeed = Math.hypot(ball.velocityX, ball.velocityY);
  const error =
    player.aimError *
    (botError.base + Math.abs(distanceToBall(player) - sweetSpot) * botError.offCenter) *
    (botError.speedBase + incomingSpeed / botError.speedDivisor) *
    (rallyState.bounces === 0 ? botError.volley : 1) *
    (1 + rallyState.hits * botError.perRallyHit);
  strike(
    player,
    isLob,
    bestX,
    depth,
    error,
    powerSpec.botMin + Math.random() * powerSpec.botRandom,
  );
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
