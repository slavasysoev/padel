import { manaSpec } from '../../config/abilities.js';
import { botBehavior, BotStyle, habit, type Difficulty } from '../../config/bots.js';
import { centerX, courtLength, courtWidth, netY, sideOpening } from '../../config/court.js';
import {
  besideCourtReach,
  celebration,
  ceremony,
  intro,
  serveWalk,
  dive,
  missTime,
  human,
  netMargin,
  netTouch,
  pairMoment,
  positions,
  sprint,
  stamina,
  strideRate,
  swingTime,
  wallMargin,
  wallTouch,
} from '../../config/players.js';
import { aimAxes, arcKeys, chargeKeys, tappedStroke, type Controls } from '../../input/controls.js';
import { tapped } from '../../input/keyboard.js';
import { clamp } from '../../utils/math.js';
import { isRooted, noAbilityEffects, speedScaleOf } from '../abilities/abilities.js';
import { randomLoadout, slotsOf } from '../abilities/loadout.js';
import { advanceCharge, beginCharge, chargeFraction } from '../shots/charge.js';
import {
  distanceFrom,
  forwardOf,
  handSignOf,
  isBesideCourt,
  isOnBackhandSide,
  opponentOf,
  speedOf,
  teams,
  yFromNet,
} from '../geometry.js';
import { land, slide } from './fall.js';
import { waitingYOf } from './formation.js';
import { isAwaitingHelp, momentSpotOf } from './pairMoments.js';
import { spendStamina } from './stamina.js';
import { Reaction, reactionOf } from './reactions.js';
import { arrivalSpeed, standStill, steer, type Move, type TopSpeed } from './movement.js';
import { isBackWall } from '../ball/glass.js';
import { touchNet, touchWall } from '../rules/rally.js';
import {
  aimSwing,
  chargingRallyPlan,
  isAimingShot,
  isOverheadHeight,
  swingStyleOf,
  updateRallyAim,
} from '../shots/shots.js';
import {
  ball,
  currentCelebration,
  matchState,
  rallyState,
  teamPlayers,
  type Celebration,
  serveState,
} from '../state.js';
import { zoneShiftOf } from './trust.js';
import {
  BotState,
  CourtWall,
  Phase,
  StrokeKind,
  SwingStyle,
  type BotPlayer,
  type HumanPlayer,
  type Intercept,
  type Player,
  Team,
  type Loadout,
} from '../types.js';
import type { Position } from '../../utils/geometry.js';

/** A human at the keys: their controls and the number on their marker. */
export type Human = { controls: Controls; number: number };

/** Who a new player is; with no `human` — a bot. */
export type PlayerSetup = {
  team: Team;
  indexInTeam: number;
  difficulty: Difficulty;
  hasPartner: boolean;
  human?: Human | null;
  botStyle?: BotStyle;
  loadout?: Loadout;
};

export function makePlayer(setup: PlayerSetup & { human: Human }): HumanPlayer;
export function makePlayer(setup: PlayerSetup & { human?: null }): BotPlayer;
export function makePlayer(setup: PlayerSetup): Player;
export function makePlayer({
  team,
  indexInTeam,
  difficulty,
  hasPartner,
  human: atKeys = null,
  botStyle = BotStyle.Balanced,
  loadout = randomLoadout(hasPartner),
}: PlayerSetup): Player {
  const y = yFromNet(team, positions.startFromNet);
  const base = {
    team,
    indexInTeam,
    x: centerX,
    y,
    homeX: centerX,
    homeY: y,
    playsHighX: indexInTeam === 1,
    swingRemaining: 0,
    wallTouchRemaining: 0,
    wallTouched: CourtWall.Near,
    swingStyle: SwingStyle.Ground,
    isBackhand: false,
    lungeX: 0,
    lungeY: 0,
    contactZ: 0,
    bodyHitRemaining: 0,
    netTouchRemaining: 0,
    power: 0.5,
    isCharging: false,
    swingHasHit: false,
    stridesRun: 0,
    isMoving: false,
    velocityX: 0,
    velocityY: 0,
    isBraking: false,
    sprintElapsed: 0,
    shout: '',
    shoutRemaining: 0,
    previousDistance: Infinity,
    aimError: difficulty.aimError,
    weaknesses: {},
    reactionDelay: difficulty.reactionDelay,
    stamina: 1,
    trust: 1,
    chaseTarget: null,
    abilities: slotsOf(loadout),
    mana: manaSpec.max * manaSpec.startShare,
    armedShot: null,
    silenceRemaining: 0,
    effects: noAbilityEffects(),
    bumpRemaining: 0,
    diveRemaining: 0,
    lieRemaining: 0,
    lieElapsed: 0,
    fallDirectionX: 0,
    fallDirectionY: 1,
    isKnockedDown: false,
    isOnPartner: false,
    duckRemaining: 0,
    isTweener: false,
    missRemaining: 0,
  };
  if (atKeys) {
    return {
      ...base,
      controls: atKeys.controls,
      humanNumber: atKeys.number,
      // A human steps on their own only to a near ball after pressing hit, at their usual sideways speed.
      speed: human.speedX,
      swingKeys: { stroke: StrokeKind.Drive, arc: 0 },
      chargeStroke: StrokeKind.Drive,
      chargeElapsed: 0,
      aimSide: 0,
      aimHabit: 0,
    };
  }
  return {
    ...base,
    controls: null,
    speed: difficulty.speed,
    misjudgment: difficulty.misjudgment,
    shotHabits: {},
    diveChance: difficulty.diveChance,
    isDiver: false,
    botState: BotState.Home,
    plannedStyle: null,
    botStyle,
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
  player.isBraking = false;
  player.sprintElapsed = 0;
  player.previousDistance = Infinity;
  player.chaseTarget = null;
  player.missRemaining = 0;
  player.bumpRemaining = 0;
  player.diveRemaining = 0;
  player.lieRemaining = 0;
  player.duckRemaining = 0;
  player.bodyHitRemaining = 0;
  player.netTouchRemaining = 0;
  player.wallTouchRemaining = 0;
  player.effects = noAbilityEffects();
  if (!player.controls) {
    player.botState = BotState.Home;
    player.plannedStyle = null;
    player.isDiver = Math.random() < player.diveChance;
  }
}

export function updatePlayer(player: Player, deltaTime: number): void {
  const wasSwinging = player.swingRemaining > 0;
  player.swingRemaining = Math.max(0, player.swingRemaining - deltaTime);
  player.missRemaining = Math.max(0, player.missRemaining - deltaTime);
  const isSwingOver = wasSwinging && player.swingRemaining <= 0;
  if (isSwingOver && !player.swingHasHit && matchState.phase === Phase.Rally) {
    player.missRemaining = missTime;
  }
  player.bumpRemaining = Math.max(0, player.bumpRemaining - deltaTime);
  const lieLeft = player.lieRemaining > 0 && isAwaitingHelp(player) ? dive.riseTime : 0;
  player.lieRemaining = Math.max(lieLeft, player.lieRemaining - deltaTime);
  player.duckRemaining = Math.max(0, player.duckRemaining - deltaTime);
  player.lieElapsed += deltaTime;
  player.bodyHitRemaining = Math.max(0, player.bodyHitRemaining - deltaTime);
  player.netTouchRemaining = Math.max(0, player.netTouchRemaining - deltaTime);
  player.wallTouchRemaining = Math.max(0, player.wallTouchRemaining - deltaTime);
  // Before a training feed everyone waits as placed, as before a serve; in a series they run on.
  const pending = matchState.pendingResult;
  const canMove =
    matchState.phase !== Phase.Serve &&
    !(pending?.kind === 'feed' && pending.isPlaced) &&
    !isRooted(player);
  const afterPoint = currentCelebration();
  const isDashing = player.effects.dashRemaining > 0;
  const isDiving = player.diveRemaining > 0;
  const previousSpeed = speedOf(player);
  // The dash keeps its velocity; a player who can't move stops dead.
  if (isDashing) {
    player.effects.dashRemaining = Math.max(0, player.effects.dashRemaining - deltaTime);
  } else if (isDiving) {
    player.diveRemaining = Math.max(0, player.diveRemaining - deltaTime);
  } else if (player.lieRemaining > 0) {
    slide(player, deltaTime);
  } else if (matchState.phase === Phase.Intro) {
    const spot = introSpotOf(player);
    Object.assign(player, moveTo(player, spot.x, spot.y, deltaTime, intro.speed));
  } else if (matchState.phase === Phase.Walk) {
    // Not inertia: the place has to be reached in time.
    Object.assign(player, walkToPlace(player, deltaTime));
  } else if (afterPoint || canMove) {
    const target = intendedMove(player, afterPoint, deltaTime);
    Object.assign(player, steer(player, target, topSpeedOf(player), deltaTime));
  } else {
    Object.assign(player, standStill);
  }

  const previous = { x: player.x, y: player.y };
  player.x += player.velocityX * deltaTime;
  player.y += player.velocityY * deltaTime;
  player.isMoving = player.velocityX !== 0 || player.velocityY !== 0;
  if (player.isMoving) {
    player.stridesRun += strideRateOf(player) * deltaTime;
  }
  // The dash stops dead at its end.
  if (isDashing && player.effects.dashRemaining <= 0) {
    Object.assign(player, standStill);
  }
  if (isDiving && player.diveRemaining <= 0) {
    land(player);
  }
  if (matchState.phase === Phase.Rally) {
    spendStamina(player, distanceFrom(player, previous.x, previous.y) * stamina.perMeter);
  }
  const speed = speedOf(player);
  player.isBraking = speed < previousSpeed;
  player.sprintElapsed = speed >= sprint.minSpeed ? player.sprintElapsed + deltaTime : 0;
  const speedIntoNet = clampToHalf(player, previous);
  // Leaving the court or coming back through the doorway, a player doesn't brush the net.
  const isByWall = [previous.x, player.x].some(
    (x) => x < wallMargin || x > courtWidth - wallMargin,
  );
  if (speedIntoNet >= netTouch.minSpeed && !isByWall) {
    touchNet(player, speedIntoNet);
  }
}

/** Toward the place for the serve, through the doorway if need be, fast enough to be there in time. */
function walkToPlace(player: Player, deltaTime: number): Move {
  const place =
    serveState.highFive?.spots.get(player) ?? serveState.servePlaces.get(player) ?? player;
  const way = waypointTo(player, place);
  const distance = distanceFrom(player, way.x, way.y);
  if (distance < serveWalk.arriveDistance) {
    return standStill;
  }
  const left = distance + Math.hypot(place.x - way.x, place.y - way.y);
  // From the frame's start, as `left` is: so the speed holds however long the frames are.
  const walkedFor = serveState.walkElapsed - deltaTime;
  const timeLeft = Math.max(deltaTime, serveWalk.arriveTime - walkedFor);
  // Not past the waypoint in one step.
  const speed = Math.min(Math.max(serveWalk.speed, left / timeLeft), distance / deltaTime);
  return {
    velocityX: ((way.x - player.x) / distance) * speed,
    velocityY: ((way.y - player.y) / distance) * speed,
  };
}

/** The velocity the player runs toward: after a point, by the keys or by the bot's plan. */
function intendedMove(player: Player, afterPoint: Celebration | null, deltaTime: number): Move {
  if (afterPoint) {
    return celebrationMove(player, afterPoint.winner, afterPoint.elapsed, deltaTime);
  }
  if (player.controls) {
    return humanInput(player, deltaTime);
  }
  return botMove(player, deltaTime);
}

/** A bot runs equally fast both ways; a human faster along the court (see `human.speedY`). */
function topSpeedOf(player: Player): TopSpeed {
  if (player.controls) {
    const speedScale = speedScaleOf(player);
    return { speedX: human.speedX * speedScale, speedY: human.speedY * speedScale };
  }
  const speed = runSpeedOf(player);
  return { speedX: speed, speedY: speed };
}

/** The player's top running speed with abilities applied, m/s: a human's across the court. */
export function runSpeedOf(player: Player): number {
  return player.speed * speedScaleOf(player);
}

/** Stride cycles a second: the faster the player runs, the quicker the steps. */
function strideRateOf(player: Player): number {
  const speedShare = Math.hypot(player.velocityX / human.speedX, player.velocityY / human.speedY);
  return strideRate.standing + (strideRate.topSpeed - strideRate.standing) * speedShare;
}

/**
 * After a point everyone reacts to it where they are, but for a knee slide toward the net, a
 * partner coming to console, and a moment together (see pairMoments.ts). After the match everyone then walks to the net to meet the opponent
 * across it; then the winners go to lift the trophy.
 */
function celebrationMove(player: Player, winner: Team, elapsed: number, deltaTime: number): Move {
  if (matchState.phase === Phase.GameOver && elapsed >= ceremony.trophyAt) {
    if (player.team !== winner) {
      return standStill;
    }
    const spot = trophySpotOf(player);
    return moveTo(player, spot.x, spot.y, deltaTime, celebration.walkSpeed);
  }
  if (matchState.phase === Phase.GameOver && elapsed >= ceremony.netAt) {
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
  const momentSpot = momentSpotOf(player);
  if (momentSpot) {
    return moveTo(player, momentSpot.x, momentSpot.y, deltaTime, pairMoment.speed);
  }
  const reaction = reactionOf(player, winner);
  const { kneeSlide, consoleDistance, consoleSpeed } = celebration;
  if (reaction === Reaction.KneeSlide && elapsed < kneeSlide.time) {
    const toY = player.y + forwardOf(player.team) * kneeSlide.distance;
    return moveTo(player, player.x, toY, deltaTime, kneeSlide.speed);
  }
  const hitter = rallyState.lastHitter;
  if (reaction === Reaction.Console && hitter) {
    const side = Math.sign(player.x - hitter.x) || 1;
    return moveTo(player, hitter.x + side * consoleDistance, hitter.y, deltaTime, consoleSpeed);
  }
  return standStill;
}

/** Where the player stands in the intro before the match. */
function introSpotOf(player: Player): Position {
  return {
    x: centerX + pairSideOf(player) * intro.apart,
    y: yFromNet(player.team, intro.fromNet),
  };
}

/** Where a winner stands to lift the trophy: the pair side by side in the middle of their half. */
function trophySpotOf(player: Player): Position {
  return {
    x: centerX + pairSideOf(player) * ceremony.apart,
    y: yFromNet(player.team, ceremony.fromNet),
  };
}

/** Where the player stands in their pair side by side, in gaps from its middle. */
function pairSideOf(player: Player): number {
  return partnerOf(player) ? player.indexInTeam - 1 / 2 : 0;
}

/** The player of the pair whose home is on the high-x or the low-x half; the first if neither. */
export function playerOnSide(players: Player[], isHighX: boolean): Player {
  return players.find((player) => player.homeX > centerX === isHighX) ?? players[0];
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

function humanInput(player: HumanPlayer, deltaTime: number): Move {
  const { controls } = player;
  if (!player.isCharging && player.swingRemaining <= 0 && tapped(controls.strokes)) {
    beginCharge(player, tappedStroke(controls));
    player.aimSide = 0;
  } else if (
    player.isCharging &&
    advanceCharge(player, chargeKeys(controls, player.chargeStroke), deltaTime)
  ) {
    // Hit on key release or at full charge.
    player.isCharging = false;
    player.power = chargeFraction(player);
    player.swingRemaining = swingTime;
    player.swingKeys = { stroke: player.chargeStroke, arc: arcKeys(controls) };
    // Corrected at the hit, when the real contact point is known.
    const plan = chargingRallyPlan(player, controls);
    player.swingStyle = swingStyleOf(plan.trajectory, player.chaseTarget?.bounces === 0);
    aimSwing(player, plan.from.x, plan.from.y, plan.from.z);
    player.swingHasHit = false;
  }
  // From pressing hit until the contact the arrows only aim the shot: the player steps to a near
  // ball on their own, a far one they should have run to before pressing hit.
  if (isAimingShot(player)) {
    updateRallyAim(player, controls);
    const target = player.chaseTarget;
    // To a high ball there is no help: stepping back under it is up to the human.
    const isAssisted = target !== null && !isOverheadHeight(target.z);
    if (isAssisted && distanceFrom(player, target.x, target.y) <= human.assistRadius) {
      return moveToChaseSpot(player, target, deltaTime);
    }
    return standStill;
  }
  const aim = aimAxes(controls);
  const length = Math.hypot(aim.x, aim.y) || 1;
  const topSpeed = topSpeedOf(player);
  // "Up" on screen means decreasing y.
  return {
    velocityX: (aim.x / length) * topSpeed.speedX,
    velocityY: (-aim.y / length) * topSpeed.speedY,
  };
}

function botMove(player: BotPlayer, deltaTime: number): Move {
  if (player.botState === BotState.Chase && player.chaseTarget) {
    return moveToChaseSpot(player, player.chaseTarget, deltaTime);
  }
  if (player.botState === BotState.Wait) {
    return standStill;
  }
  // Half the shift of the border keeps the bot in the middle of its side.
  const homeX =
    player.homeX +
    (ball.x - centerX) * botBehavior.followBall +
    zoneShiftOf(player.team) / 2 +
    leanOf(player);
  return moveTo(
    player,
    // A ball beside the court doesn't draw the bot out of it.
    clamp(homeX, wallMargin, courtWidth - wallMargin),
    waitingYOf(player),
    deltaTime,
  );
}

/** How far a bot waiting for a human's shot leans along x to the side they tend to aim at, m. */
function leanOf(player: Player): number {
  const hitter = rallyState.receiver;
  return hitter?.controls && hitter.team !== player.team ? hitter.aimHabit * habit.maxLean : 0;
}

/**
 * Runs to the side of the ball and slightly behind it: on the hitting-arm side, unless the
 * player is already on the other side and takes it on the backhand instead of running around it.
 */
function moveToChaseSpot(player: Player, target: Intercept, deltaTime: number): Move {
  const side = isOnBackhandSide(player, target.x) ? 1 : -1;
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
  maxSpeed = runSpeedOf(player),
): Move {
  // Stops short of the net, not to run into it.
  const target = { x: targetX, y: shortOfNet(player.team, targetY) };
  const way = waypointTo(player, target);
  const deltaX = way.x - player.x;
  const deltaY = way.y - player.y;
  const distance = Math.hypot(deltaX, deltaY);
  const gap =
    distance + Math.hypot(target.x - way.x, target.y - way.y) - botBehavior.arriveTolerance;
  if (gap <= 0) {
    return standStill;
  }
  // Slow down in time to stop as the spot is reached, so that following a spot that creeps
  // along doesn't stop and go; and don't overshoot it in one step.
  const speed = Math.min(maxSpeed, arrivalSpeed(gap, runSpeedOf(player)), distance / deltaTime);
  return { velocityX: (deltaX / distance) * speed, velocityY: (deltaY / distance) * speed };
}

/** -1 — beside the court past the left wall, 1 — past the right one, 0 — in the court. */
function wallSideOf(x: number): number {
  if (!isBesideCourt(x)) {
    return 0;
  }
  return x < 0 ? -1 : 1;
}

/** Each team's doorway, by team: the y range of their half of the side walls' opening, short of the walls' edges. */
const doorways = teams.map((team) => {
  const ends = [yFromNet(team, netMargin), yFromNet(team, sideOpening.halfWidth - wallMargin)];
  return { min: Math.min(...ends), max: Math.max(...ends) };
});

function isInDoorway(player: Player): boolean {
  const doorway = doorways[player.team];
  return player.y >= doorway.min && player.y <= doorway.max;
}

/**
 * Where to run first on the way to `target`: on the other side of a side wall, to the doorway,
 * lined up with it and then through it.
 */
function waypointTo(player: Player, target: Position): Position {
  const playerSide = wallSideOf(player.x);
  const targetSide = wallSideOf(target.x);
  if (playerSide === targetSide) {
    return target;
  }
  const side = playerSide === 0 ? targetSide : playerSide;
  const wallX = side < 0 ? 0 : courtWidth;
  const towardTarget = Math.sign(target.x - wallX);
  const doorway = doorways[player.team];
  const passX = wallX + (isInDoorway(player) ? towardTarget : -towardTarget) * 2 * wallMargin;
  return { x: passX, y: (doorway.min + doorway.max) / 2 };
}

/**
 * Keeps the player on their half, in the court or beside it: from `previous` they pass a side
 * wall only through the doorway, and the net stops them dead. Returns how fast they ran into the
 * net, m/s: 0 if they didn't reach it.
 */
export function clampToHalf(player: Player, previous: Position): number {
  const wallX = previous.x < centerX ? 0 : courtWidth;
  const doorway = doorways[player.team];
  if (Math.abs(previous.x - wallX) < wallMargin) {
    // In the doorway: its edges hold the player.
    player.y = clamp(player.y, doorway.min, doorway.max);
  } else if (
    Math.abs(player.x - wallX) < wallMargin ||
    Math.sign(player.x - wallX) !== Math.sign(previous.x - wallX)
  ) {
    if (!isInDoorway(player)) {
      const awayFromWall = Math.sign(previous.x - wallX);
      player.x = wallX + awayFromWall * wallMargin;
      const wall = wallX === 0 ? CourtWall.Left : CourtWall.Right;
      stopAtWall(player, wall, -player.velocityX * awayFromWall);
    }
  }
  player.x = clamp(player.x, -besideCourtReach, courtWidth + besideCourtReach);
  const isPastNet = shortOfNet(player.team, player.y) !== player.y;
  const reachedY = player.y;
  if (player.team === Team.First) {
    player.y = clamp(player.y, netY + netMargin, courtLength - wallMargin);
  } else {
    player.y = clamp(player.y, wallMargin, netY - netMargin);
  }
  if (!isPastNet && player.y !== reachedY) {
    const wall = player.team === Team.First ? CourtWall.Near : CourtWall.Far;
    stopAtWall(player, wall, -player.velocityY * forwardOf(player.team));
  }
  const speedIntoNet = player.velocityY * forwardOf(player.team);
  if (!isPastNet || speedIntoNet <= 0) {
    return 0;
  }
  player.velocityY = 0;
  return speedIntoNet;
}

/** The wall stops the player running into it at `speed` m/s: the velocity into it is gone. */
function stopAtWall(player: Player, wall: CourtWall, speed: number): void {
  if (speed <= 0) {
    return;
  }
  if (isBackWall(wall)) {
    player.velocityY = 0;
  } else {
    player.velocityX = 0;
  }
  if (speed >= wallTouch.minSpeed) {
    touchWall(player, wall, speed);
  }
}

/** `y` moved back to the team's side of where the net stops a player. */
export function shortOfNet(team: Team, y: number): number {
  const limit = yFromNet(team, netMargin);
  return team === Team.First ? Math.max(y, limit) : Math.min(y, limit);
}
