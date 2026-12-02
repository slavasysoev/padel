import { botBehavior, type Difficulty } from '../config/ai.js';
import { centerX, courtLength, courtWidth, netY } from '../config/court.js';
import { human, netMargin, positions, swingTime, wallMargin } from '../config/players.js';
import { aimAxes, type Controls } from '../input/controls.js';
import { tapped } from '../input/keyboard.js';
import { advanceCharge, beginCharge, chargeFraction } from './charge.js';
import { forwardOf, handSignOf, yFromNet } from './geometry.js';
import { ball, matchState } from './state.js';
import type { Player, Team } from './types.js';

type Move = { x: number; y: number; speed: number };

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
    power: 0.5,
    isCharging: false,
    chargeIsLob: false,
    chargeElapsed: 0,
    swingHasHit: false,
    walkAnimationTime: 0,
    isMoving: false,
    previousDistance: Infinity,
    speed: difficulty.speed,
    aimError: difficulty.aimError,
    reactionDelay: difficulty.reactionDelay,
    botState: 'home',
    chaseTarget: null,
  };
}

/** Resets player state before a new rally. */
export function resetForPoint(player: Player): void {
  player.swingRemaining = 0;
  player.isCharging = false;
  player.swingHasHit = false;
  player.isMoving = false;
  player.previousDistance = Infinity;
  player.botState = 'home';
  player.chaseTarget = null;
}

export function updatePlayer(player: Player, deltaTime: number): void {
  player.swingRemaining = Math.max(0, player.swingRemaining - deltaTime);
  const canMove = matchState.phase !== 'serve';
  let move: Move | null = null;
  if (player.controls) {
    move = humanInput(player, player.controls, canMove, deltaTime);
  } else if (canMove) {
    move = botMove(player, deltaTime);
  }

  if (move && (move.x !== 0 || move.y !== 0)) {
    const length = Math.hypot(move.x, move.y);
    player.x += (move.x / length) * move.speed * deltaTime;
    player.y += (move.y / length) * move.speed * deltaTime;
    player.isMoving = true;
    player.walkAnimationTime += deltaTime;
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
    player.swingHasHit = false;
  }
  const aim = aimAxes(controls);
  // "Up" on screen means decreasing y.
  return { x: aim.x, y: -aim.y, speed: human.speed };
}

function botMove(player: Player, deltaTime: number): Move | null {
  let targetX: number;
  let targetY: number;
  if (player.botState === 'chase' && player.chaseTarget) {
    targetX = player.chaseTarget.x - handSignOf(player) * botBehavior.chaseSide;
    targetY = player.chaseTarget.y - forwardOf(player.team) * botBehavior.chaseBehind;
  } else if (player.botState === 'wait') {
    return null;
  } else {
    targetX = player.homeX + (ball.x - centerX) * botBehavior.followBall;
    targetY = player.homeY;
  }
  const deltaX = targetX - player.x;
  const deltaY = targetY - player.y;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance <= botBehavior.arriveTolerance) {
    return null;
  }
  // Don't overshoot the target in one step.
  return { x: deltaX, y: deltaY, speed: Math.min(player.speed, distance / deltaTime) };
}

function clampToHalf(player: Player): void {
  player.x = Math.max(wallMargin, Math.min(courtWidth - wallMargin, player.x));
  if (player.team === 0) {
    player.y = Math.max(netY + netMargin, Math.min(courtLength - wallMargin, player.y));
  } else {
    player.y = Math.max(wallMargin, Math.min(netY - netMargin, player.y));
  }
}
