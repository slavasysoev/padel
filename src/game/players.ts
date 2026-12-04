import { botBehavior, type Difficulty } from '../config/bots.js';
import { centerX, courtLength, courtWidth, netY } from '../config/court.js';
import {
  celebration,
  human,
  netMargin,
  positions,
  runAcross,
  swingTime,
  wallMargin,
} from '../config/players.js';
import { aimAxes, type Controls } from '../input/controls.js';
import { tapped } from '../input/keyboard.js';
import { clamp } from '../utils/math.js';
import { isRooted, noAbilityEffects, randomAbility, speedScaleOf } from './abilities.js';
import { advanceCharge, beginCharge, chargeFraction } from './charge.js';
import { forwardOf, handSignOf, opponentOf, yFromNet } from './geometry.js';
import { aimSwing, chargingRallyPlan, swingStyleOf } from './shots.js';
import { ball, celebrationOf, matchState, teamPlayers } from './state.js';
import { BotState, Phase, SwingStyle, type Intercept, type Player, type Team } from './types.js';

/** Velocity of a step, m/s. */
type Move = { velocityX: number; velocityY: number };

export function makePlayer(
  team: Team,
  indexInTeam: number,
  controls: Controls | null,
  humanNumber: number,
  difficulty: Difficulty,
  hasPartner: boolean,
): Player {
  const y = yFromNet(team, positions.startFromNet);
  return {
    team,
    indexInTeam,
    x: centerX,
    y,
    homeX: centerX,
    homeY: y,
    controls,
    humanNumber,
    playsHighX: indexInTeam === 1,
    swingRemaining: 0,
    swingIsLob: false,
    swingStyle: SwingStyle.Ground,
    isBackhand: false,
    lungeX: 0,
    lungeY: 0,
    power: 0.5,
    isCharging: false,
    chargeIsLob: false,
    chargeElapsed: 0,
    swingHasHit: false,
    walkAnimationElapsed: 0,
    isMoving: false,
    velocityX: 0,
    velocityY: 0,
    runAcrossElapsed: 0,
    shout: '',
    shoutRemaining: 0,
    previousDistance: Infinity,
    // A human runs on their own only to the ball after pressing hit, at their usual sideways speed.
    speed: controls ? human.speedX : difficulty.speed,
    aimError: difficulty.aimError,
    reactionDelay: difficulty.reactionDelay,
    botState: BotState.Home,
    chaseTarget: null,
    ...randomAbility(hasPartner),
    armedShot: null,
    ...noAbilityEffects(),
  };
}

/** Resets player state before a new rally. */
export function resetForPoint(player: Player): void {
  player.swingRemaining = 0;
  player.isCharging = false;
  player.swingHasHit = false;
  player.isMoving = false;
  player.velocityX = 0;
  player.velocityY = 0;
  player.runAcrossElapsed = 0;
  player.previousDistance = Infinity;
  player.botState = BotState.Home;
  player.chaseTarget = null;
  Object.assign(player, noAbilityEffects());
}

export function updatePlayer(player: Player, deltaTime: number): void {
  player.swingRemaining = Math.max(0, player.swingRemaining - deltaTime);
  const canMove = matchState.phase !== Phase.Serve && !isRooted(player);
  const afterPoint = celebrationOf();
  const isDashing = player.dashRemaining > 0;
  let move: Move | null = null;
  if (isDashing) {
    move = { velocityX: player.velocityX, velocityY: player.velocityY };
    player.dashRemaining = Math.max(0, player.dashRemaining - deltaTime);
  } else if (afterPoint) {
    move = celebrationMove(player, afterPoint.winner, afterPoint.elapsed, deltaTime);
  } else if (player.controls) {
    move = humanInput(player, player.controls, canMove, deltaTime);
  } else if (canMove) {
    move = botMove(player, deltaTime);
  }

  if (move) {
    player.x += move.velocityX * deltaTime;
    player.y += move.velocityY * deltaTime;
    player.isMoving = true;
    player.walkAnimationElapsed += deltaTime;
  } else {
    player.isMoving = false;
  }
  // The dash stops dead at its end.
  const isDashOver = isDashing && player.dashRemaining <= 0;
  player.velocityX = isDashOver ? 0 : (move?.velocityX ?? 0);
  player.velocityY = isDashOver ? 0 : (move?.velocityY ?? 0);
  const isRunningAcross =
    move !== null &&
    Math.abs(move.velocityX) >= Math.max(Math.abs(move.velocityY), runAcross.minSpeed);
  player.runAcrossElapsed = isRunningAcross ? player.runAcrossElapsed + deltaTime : 0;
  clampToHalf(player);
}

/**
 * After a point the winners cheer in place, then walk to their partner to high-five; the losers
 * stand still. After the match, once the winners have cheered, everyone walks to the net to meet
 * the opponent across it.
 */
function celebrationMove(
  player: Player,
  winner: Team,
  elapsed: number,
  deltaTime: number,
): Move | null {
  if (elapsed < celebration.cheerTime) {
    return null;
  }
  if (matchState.phase === Phase.GameOver) {
    const opponent = netOpponentOf(player);
    const meetX = (player.x + opponent.x) / 2;
    return moveTo(
      player,
      meetX,
      yFromNet(player.team, netMargin),
      deltaTime,
      celebration.walkSpeed,
    );
  }
  const partner = partnerOf(player);
  if (player.team !== winner || !partner) {
    return null;
  }
  // Each stops half the high-five distance from the middle between them.
  const deltaX = partner.x - player.x;
  const deltaY = partner.y - player.y;
  const distance = Math.hypot(deltaX, deltaY) || 1;
  const fromMiddle = (distance - celebration.highFiveDistance) / 2;
  return moveTo(
    player,
    player.x + (deltaX / distance) * fromMiddle,
    player.y + (deltaY / distance) * fromMiddle,
    deltaTime,
    celebration.walkSpeed,
  );
}

export function partnerOf(player: Player): Player | undefined {
  return teamPlayers(player.team).find((other) => other !== player);
}

/** The opponent met at the net after the match: the pairs are matched from low x to high x. */
export function netOpponentOf(player: Player): Player {
  const byX = (first: Player, second: Player): number => first.x - second.x;
  const own = teamPlayers(player.team).sort(byX);
  const opponents = teamPlayers(opponentOf(player.team)).sort(byX);
  return opponents[Math.min(own.indexOf(player), opponents.length - 1)];
}

function humanInput(
  player: Player,
  controls: Controls,
  canMove: boolean,
  deltaTime: number,
): Move | null {
  if (!canMove) {
    return null;
  }
  if (!player.isCharging && player.swingRemaining <= 0 && tapped(controls.hitOrLob)) {
    beginCharge(player, !tapped(controls.hit));
  } else if (
    player.isCharging &&
    advanceCharge(player, player.chargeIsLob ? controls.lob : controls.hit, deltaTime)
  ) {
    // Hit on key release or at full charge.
    player.isCharging = false;
    player.power = chargeFraction(player);
    player.swingRemaining = swingTime;
    player.swingIsLob = player.chargeIsLob;
    // Corrected at the hit, when the real contact point is known.
    const plan = chargingRallyPlan(player, controls);
    player.swingStyle = swingStyleOf(plan.trajectory, false);
    aimSwing(player, plan.from.x, plan.from.y);
    player.swingHasHit = false;
  }
  // From pressing hit until the contact the arrows only aim the shot: the player runs to the ball on their own.
  if (player.isCharging || (player.swingRemaining > 0 && !player.swingHasHit)) {
    return player.chaseTarget ? moveToChaseSpot(player, player.chaseTarget, deltaTime) : null;
  }
  const aim = aimAxes(controls);
  const length = Math.hypot(aim.x, aim.y) || 1;
  const speedScale = speedScaleOf(player);
  // "Up" on screen means decreasing y.
  const targetX = (aim.x / length) * human.speedX * speedScale;
  const targetY = (-aim.y / length) * human.speedY * speedScale;
  player.velocityX = approach(
    player.velocityX,
    targetX,
    (human.speedX / human.accelerationTime) * deltaTime,
  );
  player.velocityY = approach(
    player.velocityY,
    targetY,
    (human.speedY / human.accelerationTime) * deltaTime,
  );
  if (player.velocityX === 0 && player.velocityY === 0) {
    return null;
  }
  return { velocityX: player.velocityX, velocityY: player.velocityY };
}

/** Moves `value` toward `target` by at most `maxStep`. */
function approach(value: number, target: number, maxStep: number): number {
  return value + clamp(target - value, -maxStep, maxStep);
}

function botMove(player: Player, deltaTime: number): Move | null {
  if (player.botState === BotState.Chase && player.chaseTarget) {
    return moveToChaseSpot(player, player.chaseTarget, deltaTime);
  }
  if (player.botState === BotState.Wait) {
    return null;
  }
  return moveTo(
    player,
    player.homeX + (ball.x - centerX) * botBehavior.followBall,
    player.homeY,
    deltaTime,
  );
}

/**
 * Runs to the side of the ball and slightly behind it: on the hitting-arm side, unless the
 * player is already on the other side and takes it on the backhand instead of running around it.
 */
function moveToChaseSpot(player: Player, target: Intercept, deltaTime: number): Move | null {
  const isOnBackhandSide = (player.x - target.x) * handSignOf(player) > 0;
  const side = isOnBackhandSide ? 1 : -1;
  return moveTo(
    player,
    target.x + side * handSignOf(player) * botBehavior.chaseSide,
    target.y - forwardOf(player.team) * botBehavior.chaseBehind,
    deltaTime,
  );
}

function moveTo(
  player: Player,
  targetX: number,
  targetY: number,
  deltaTime: number,
  maxSpeed = player.speed * speedScaleOf(player),
): Move | null {
  const deltaX = targetX - player.x;
  const deltaY = targetY - player.y;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance <= botBehavior.arriveTolerance) {
    return null;
  }
  // Don't overshoot the target in one step.
  const speed = Math.min(maxSpeed, distance / deltaTime);
  return { velocityX: (deltaX / distance) * speed, velocityY: (deltaY / distance) * speed };
}

function clampToHalf(player: Player): void {
  player.x = clamp(player.x, wallMargin, courtWidth - wallMargin);
  if (player.team === 0) {
    player.y = clamp(player.y, netY + netMargin, courtLength - wallMargin);
  } else {
    player.y = clamp(player.y, wallMargin, netY - netMargin);
  }
}
