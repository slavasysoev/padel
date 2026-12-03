import { botBehavior, type Difficulty } from '../config/bots.js';
import { centerX, courtLength, courtWidth, netY } from '../config/court.js';
import { human, netMargin, positions, swingTime, wallMargin } from '../config/players.js';
import { aimAxes, type Controls } from '../input/controls.js';
import { tapped } from '../input/keyboard.js';
import { clamp } from '../utils/math.js';
import { advanceCharge, beginCharge, chargeFraction } from './charge.js';
import { forwardOf, handSignOf, yFromNet } from './geometry.js';
import { aimLunge, chargingRallyPlan, swingStyleOf } from './shots.js';
import { ball, matchState } from './state.js';
import { BotState, Phase, SwingStyle, type Intercept, type Player, type Team } from './types.js';

/** Velocity of a step, m/s. */
type Move = { velocityX: number; velocityY: number };

export function makePlayer(
  team: Team,
  indexInTeam: number,
  controls: Controls | null,
  humanNumber: number,
  difficulty: Difficulty,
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
    previousDistance: Infinity,
    // A human runs on their own only to the ball after pressing hit, at their usual sideways speed.
    speed: controls ? human.speedX : difficulty.speed,
    aimError: difficulty.aimError,
    reactionDelay: difficulty.reactionDelay,
    botState: BotState.Home,
    chaseTarget: null,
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
  player.previousDistance = Infinity;
  player.botState = BotState.Home;
  player.chaseTarget = null;
}

export function updatePlayer(player: Player, deltaTime: number): void {
  player.swingRemaining = Math.max(0, player.swingRemaining - deltaTime);
  const canMove = matchState.phase !== Phase.Serve;
  let move: Move | null = null;
  if (player.controls) {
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
  clampToHalf(player);
}

function humanInput(
  player: Player,
  controls: Controls,
  canMove: boolean,
  deltaTime: number,
): Move | null {
  if (!canMove) {
    player.velocityX = 0;
    player.velocityY = 0;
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
    player.swingStyle = swingStyleOf(plan.trajectory);
    aimLunge(player, plan.from.x, plan.from.y);
    player.swingHasHit = false;
  }
  // From pressing hit until the contact the arrows only aim the shot: the player runs to the ball on their own.
  if (player.isCharging || (player.swingRemaining > 0 && !player.swingHasHit)) {
    const move = player.chaseTarget ? moveToChaseSpot(player, player.chaseTarget, deltaTime) : null;
    player.velocityX = move?.velocityX ?? 0;
    player.velocityY = move?.velocityY ?? 0;
    return move;
  }
  const aim = aimAxes(controls);
  const length = Math.hypot(aim.x, aim.y) || 1;
  // "Up" on screen means decreasing y.
  const targetX = (aim.x / length) * human.speedX;
  const targetY = (-aim.y / length) * human.speedY;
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

/** Runs to the side of the ball (on the hitting-arm side) and slightly behind it. */
function moveToChaseSpot(player: Player, target: Intercept, deltaTime: number): Move | null {
  return moveTo(
    player,
    target.x - handSignOf(player) * botBehavior.chaseSide,
    target.y - forwardOf(player.team) * botBehavior.chaseBehind,
    deltaTime,
  );
}

function moveTo(player: Player, targetX: number, targetY: number, deltaTime: number): Move | null {
  const deltaX = targetX - player.x;
  const deltaY = targetY - player.y;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance <= botBehavior.arriveTolerance) {
    return null;
  }
  // Don't overshoot the target in one step.
  const speed = Math.min(player.speed, distance / deltaTime);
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
