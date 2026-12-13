import { manaSpec } from '../../config/abilities.js';
import { botBehavior, BotStyle, habit, type Difficulty } from '../../config/bots.js';
import { centerX, courtWidth } from '../../config/court.js';
import {
  celebration,
  ceremony,
  intro,
  serveWalk,
  dive,
  missTime,
  humanPlay,
  netMargin,
  netTouch,
  pairMoment,
  positions,
  sprint,
  stamina,
  strideRate,
  swingTime,
  wallMargin,
} from '../../config/players.js';
import type { Controls } from '../../input/controls.js';
import { clamp, countDown } from '../../utils/math.js';
import { isRooted, noAbilityEffects, speedScaleOf } from '../abilities/status.js';
import { randomLoadout, slotsOf } from '../abilities/loadout.js';
import { advanceCharge, beginCharge, chargeFraction } from '../shots/charge.js';
import { forwardOf, handSignOf, isOnBackhandSide, speedOf, yFromNet } from '../courtGeometry.js';
import { land, slide } from './fall.js';
import { waitingYOf } from './formation.js';
import { isAwaitingHelp, momentSpotOf } from './pairMoments.js';
import { spendStamina } from './stamina.js';
import { Reaction, reactionOf } from './reactions.js';
import {
  arrivalSpeed,
  standStill,
  steer,
  type Move,
  type TopSpeed,
  runSpeedOf,
} from './movement.js';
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
  type Celebration,
  serveState,
} from '../state.js';
import { zoneShiftOf } from './trust.js';
import {
  type Team,
  BotState,
  CourtWall,
  Phase,
  StrokeKind,
  SwingStyle,
  type BotPlayer,
  type HumanPlayer,
  type Intercept,
  type Player,
  type Loadout,
  PlayerKind,
  isHuman,
  PoseKind,
  idleHumanInput,
} from '../types.js';
import { distanceBetween, type Position } from '../../utils/geometry.js';
import { partnerOf, netOpponentOf } from './pair.js';
import { waypointTo, clampToHalf, shortOfNet, touchNet } from './bounds.js';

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
  human = null,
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
    weaknesses: {},
    stamina: 1,
    trust: 1,
    chaseTarget: null,
    abilities: slotsOf(loadout),
    mana: manaSpec.max * manaSpec.startShare,
    armedShot: null,
    silenceRemaining: 0,
    effects: noAbilityEffects(),
    pose: { kind: PoseKind.Upright },
    isTweener: false,
    missRemaining: 0,
  };
  if (human) {
    return {
      ...base,
      kind: PlayerKind.Human,
      controls: human.controls,
      markerNumber: human.number,
      input: idleHumanInput,
      // A human steps on their own only to a near ball after pressing hit, at their usual sideways speed.
      skill: { ...difficulty, speed: humanPlay.speedX },
      swingKeys: { stroke: StrokeKind.Drive, arc: 0 },
      chargeStroke: StrokeKind.Drive,
      chargeElapsed: 0,
      aimSide: 0,
      aimHabit: 0,
    };
  }
  return {
    ...base,
    kind: PlayerKind.Bot,
    skill: { ...difficulty },
    shotHabits: {},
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
  player.pose = { kind: PoseKind.Upright };
  player.bodyHitRemaining = 0;
  player.netTouchRemaining = 0;
  player.wallTouchRemaining = 0;
  player.effects = noAbilityEffects();
  if (!isHuman(player)) {
    player.botState = BotState.Home;
    player.plannedStyle = null;
    player.isDiver = Math.random() < player.skill.diveChance;
  }
}

export function updatePlayer(player: Player, deltaTime: number): void {
  const wasSwinging = player.swingRemaining > 0;
  player.swingRemaining = countDown(player.swingRemaining, deltaTime);
  player.missRemaining = countDown(player.missRemaining, deltaTime);
  const isSwingOver = wasSwinging && player.swingRemaining <= 0;
  if (isSwingOver && !player.swingHasHit && matchState.phase === Phase.Rally) {
    player.missRemaining = missTime;
  }
  updatePose(player, deltaTime);
  player.bodyHitRemaining = countDown(player.bodyHitRemaining, deltaTime);
  player.netTouchRemaining = countDown(player.netTouchRemaining, deltaTime);
  player.wallTouchRemaining = countDown(player.wallTouchRemaining, deltaTime);
  // Before a training feed everyone waits as placed, as before a serve; in a series they run on.
  const pending = matchState.pendingResult;
  const canMove =
    matchState.phase !== Phase.Serve &&
    !(pending?.kind === 'feed' && pending.isPlaced) &&
    !isRooted(player);
  const afterPoint = currentCelebration();
  const isDashing = player.effects.dashRemaining > 0;
  const { pose } = player;
  const previousSpeed = speedOf(player);
  // The dash keeps its velocity; a player who can't move stops dead.
  if (isDashing) {
    player.effects.dashRemaining = countDown(player.effects.dashRemaining, deltaTime);
  } else if (pose.kind === PoseKind.Dive) {
    pose.remaining = countDown(pose.remaining, deltaTime);
  } else if (pose.kind === PoseKind.Lie) {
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
  if (pose.kind === PoseKind.Dive && pose.remaining <= 0) {
    land(player, pose.direction);
  }
  if (matchState.phase === Phase.Rally) {
    spendStamina(player, distanceBetween(player, previous) * stamina.perMeter);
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

/**
 * Runs the pose's time down, back upright once it is over; one lying in wait for the partner's
 * help doesn't get up on their own. A dive runs down with the flight (see `updatePlayer`).
 */
function updatePose(player: Player, deltaTime: number): void {
  const { pose } = player;
  if (pose.kind === PoseKind.Duck || pose.kind === PoseKind.Bump) {
    pose.remaining = countDown(pose.remaining, deltaTime);
  } else if (pose.kind === PoseKind.Lie) {
    const lieLeft = isAwaitingHelp(player) ? dive.riseTime : 0;
    pose.remaining = Math.max(lieLeft, pose.remaining - deltaTime);
    pose.elapsed += deltaTime;
  } else {
    return;
  }
  if (pose.remaining <= 0) {
    player.pose = { kind: PoseKind.Upright };
  }
}

/** Toward the place for the serve, through the doorway if need be, fast enough to be there in time. */
function walkToPlace(player: Player, deltaTime: number): Move {
  const place = serveState.highFive?.spots.get(player) ?? serveState.places.get(player) ?? player;
  const way = waypointTo(player, place);
  const distance = distanceBetween(player, way);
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
  if (isHuman(player)) {
    return humanInput(player, deltaTime);
  }
  return botMove(player, deltaTime);
}

/** A bot runs equally fast both ways; a human faster along the court (see `humanPlay.speedY`). */
function topSpeedOf(player: Player): TopSpeed {
  if (isHuman(player)) {
    const speedScale = speedScaleOf(player);
    return { speedX: humanPlay.speedX * speedScale, speedY: humanPlay.speedY * speedScale };
  }
  const speed = runSpeedOf(player);
  return { speedX: speed, speedY: speed };
}

/** Stride cycles a second: the faster the player runs, the quicker the steps. */
function strideRateOf(player: Player): number {
  const speedShare = Math.hypot(
    player.velocityX / humanPlay.speedX,
    player.velocityY / humanPlay.speedY,
  );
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

function humanInput(player: HumanPlayer, deltaTime: number): Move {
  const { input } = player;
  if (!player.isCharging && player.swingRemaining <= 0 && input.tappedStroke) {
    beginCharge(player, input.tappedStroke);
    player.aimSide = 0;
  } else if (player.isCharging && advanceCharge(player, deltaTime)) {
    // Hit on key release or at full charge.
    player.isCharging = false;
    player.power = chargeFraction(player);
    player.swingRemaining = swingTime;
    player.swingKeys = { stroke: player.chargeStroke, arc: input.arc };
    // Corrected at the hit, when the real contact point is known.
    const plan = chargingRallyPlan(player);
    player.swingStyle = swingStyleOf(plan.trajectory, player.chaseTarget?.bounces === 0);
    aimSwing(player, plan.from.x, plan.from.y, plan.from.z);
    player.swingHasHit = false;
  }
  // From pressing hit until the contact the arrows only aim the shot: the player steps to a near
  // ball on their own, a far one they should have run to before pressing hit.
  if (isAimingShot(player)) {
    updateRallyAim(player);
    const target = player.chaseTarget;
    // To a high ball there is no help: stepping back under it is up to the human.
    const isAssisted = target !== null && !isOverheadHeight(target.z);
    if (isAssisted && distanceBetween(player, target) <= humanPlay.assistRadius) {
      return moveToChaseSpot(player, target, deltaTime);
    }
    return standStill;
  }
  const aim = input.move;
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
  if (!hitter || !isHuman(hitter) || hitter.team === player.team) {
    return 0;
  }
  return hitter.aimHabit * habit.maxLean;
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
