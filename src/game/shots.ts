import { powerShot } from '../config/abilities.js';
import { botBehavior, botError, botTraits, type BotTraits } from '../config/bots.js';
import { centerX, netY } from '../config/court.js';
import { backWallRestitution, prediction } from '../config/physics.js';
import {
  bodyHit,
  bump,
  comfortZ,
  selfDefenseDistance,
  hitMaxZ,
  human,
  lunge,
  sweetSpot,
  swingContact,
  swingTime,
} from '../config/players.js';
import {
  bajada,
  bandeja,
  chargeHint,
  chiquita,
  contrapared,
  dejada,
  drive,
  gancho,
  heavyHitStop,
  humanAim,
  lobSpec,
  porCuatro,
  rulo,
  salidaLob,
  shotCalls,
  situationError,
  slice,
  smashSpec,
  vibora,
  type Trajectory,
} from '../config/shots.js';
import { SoundName } from '../config/sounds.js';
import { playSound } from '../audio/effects.js';
import { aimAxes, type Controls } from '../input/controls.js';
import { held } from '../input/keyboard.js';
import { normalNoise, pickByChance } from '../utils/random.js';
import { isRooted, isWhiff, reachOf } from './abilities.js';
import { clipPartner } from './bump.js';
import { isDiveDue, startDive } from './dive.js';
import {
  courtHalfOf,
  distanceFrom,
  distanceToNet,
  forwardOf,
  isBesideCourt,
  isInSideOpening,
  isOnBackhandSide,
  yFromBaseline,
} from './geometry.js';
import { stepBall } from './physics.js';
import { botPower, launchBall, type ShotPlan } from './power.js';
import { registerHit, shout } from './rally.js';
import {
  startShotAbilityFlight,
  rageOf,
  returnErrorScale,
  strokeWithShotAbility,
  takeShotAbility,
} from './shotAbilities.js';
import { ball, displayState, distanceToBall, matchState, rallyState } from './state.js';
import {
  Ability,
  BotState,
  ImpactKind,
  Phase,
  SwingStyle,
  type Ball,
  type Player,
} from './types.js';

/** What a player shouts missing the ball on the shaking court. */
const whiffShout = 'OOPS!';

/** Whether the ball may be played by the player at all, were it within their reach. */
function isBallPlayable(player: Player): boolean {
  if (matchState.phase !== Phase.Rally) {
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
  // Not through a side wall.
  if (isBesideCourt(ball.x) !== isBesideCourt(player.x) && !isInSideOpening(ball.y, ball.z)) {
    return false;
  }
  if (ball.z > hitMaxZ) {
    return false;
  }
  if (isRooted(player) || player.bumpRemaining > 0) {
    return false;
  }
  return true;
}

export function canHit(player: Player): boolean {
  return isBallPlayable(player) && distanceToBall(player) < reachOf(player);
}

/** Where the racket meets the ball, as far as the choice of the shot goes. */
export type Contact = {
  z: number;
  netDistance: number;
  isOffBackGlass: boolean;
  isBesideCourt: boolean;
};

/**
 * Trajectory of a shot hit at `contact`. `arc` is up/down held: 1, 0, −1.
 * A lob from beside the court is a salida lob; otherwise with down held it goes off the hitter's
 * own glass, with up held is a dejada. A high ball is hit overhead (see overheadTrajectory); a
 * lower one at the net with down and slice is a gancho.
 * A high ball come off the own back glass is hit down as a bajada. Down with slice is a chiquita;
 * otherwise `arc` picks a high, normal or flat drive.
 */
export function shotTrajectory(
  isLob: boolean,
  arc: number,
  isSlice: boolean,
  contact: Contact,
): Trajectory {
  if (isLob && contact.isBesideCourt) {
    return salidaLob;
  }
  if (isLob && arc < 0) {
    return contrapared.trajectory;
  }
  if (isLob && arc > 0) {
    return dejada;
  }
  if (isLob) {
    return isSlice ? { ...lobSpec, spin: slice.spin } : lobSpec;
  }
  if (isOverheadHeight(contact.z)) {
    return overheadTrajectory(arc, isSlice, contact.netDistance);
  }
  const isDownSlice = isSlice && arc < 0;
  if (isDownSlice && isGanchoContact(contact.z, contact.netDistance)) {
    return gancho.trajectory;
  }
  if (contact.isOffBackGlass && contact.z >= bajada.minZ) {
    return bajada.trajectory;
  }
  if (isDownSlice) {
    return chiquita;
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
 * A smash, with down held at the net a por 4; with up held a rulo; with slice a bandeja, with
 * down too a víbora.
 */
function overheadTrajectory(arc: number, isSlice: boolean, netDistance: number): Trajectory {
  if (isSlice) {
    return arc < 0 ? vibora.trajectory : bandeja;
  }
  if (arc > 0) {
    return rulo;
  }
  if (arc < 0 && netDistance < porCuatro.netDistance) {
    return porCuatro.trajectory;
  }
  return smashSpec.trajectory;
}

function isGanchoContact(z: number, netDistance: number): boolean {
  return z >= gancho.minZ && netDistance < gancho.netDistance;
}

/** The contact with the ball `at` now, in this rally. */
function contactAt(at: Ball): Contact {
  return {
    z: at.z,
    netDistance: distanceToNet(at.y),
    isOffBackGlass: rallyState.isOffBackGlass,
    isBesideCourt: isBesideCourt(at.x),
  };
}

/**
 * A shot from the ball toward (aimX, aimDepth from the net); the depth sets only the direction.
 * A shot off the own glass aims behind the hitter instead, turned aside so that it comes off
 * the glass toward the target: the glass slows the ball's speed into it but not along it, so
 * past the glass the ball drifts aside `1 / backWallRestitution` times faster.
 */
function rallyPlan(
  from: Ball,
  player: Player,
  trajectory: Trajectory,
  aimX: number,
  aimDepth: number,
): ShotPlan {
  const aimY = netY + forwardOf(player.team) * aimDepth;
  if (trajectory !== contrapared.trajectory) {
    return { from, team: player.team, aimX, aimY, trajectory };
  }
  const glassY = yFromBaseline(player.team, 0);
  const sideSlope =
    (aimX - from.x) / (Math.abs(glassY - from.y) + Math.abs(glassY - aimY) / backWallRestitution);
  const glassAimY = netY + forwardOf(player.team) * contrapared.aimDepth;
  return {
    from,
    team: player.team,
    aimX: from.x + sideSlope * Math.abs(glassAimY - from.y),
    aimY: glassAimY,
    trajectory,
  };
}

/** A human from pressing hit until the contact: the arrows aim the shot instead of running. */
export function isAimingShot(player: Player): boolean {
  return player.isCharging || (player.swingRemaining > 0 && !player.swingHasHit);
}

/** The side last held while aiming; holding it on sharpens the angle, switching sides starts over. */
export function updateRallyAim(player: Player, controls: Controls, deltaTime: number): void {
  const side = aimAxes(controls).x;
  if (side === 0) {
    return;
  }
  if (side !== player.aimSide) {
    player.aimSide = side;
    player.aimHeldTime = 0;
  }
  player.aimHeldTime += deltaTime;
}

/** Where along x a human aims: the center line, or toward `side`, the further the longer it was held. */
export function rallyAimX(side: number, heldTime: number): number {
  const share = Math.min(1, heldTime / humanAim.fullOffsetTime);
  return centerX + side * (humanAim.minOffset + (humanAim.maxOffset - humanAim.minOffset) * share);
}

/** The shot a human plays from `from`: aimed by the side held while aiming, up/down pick the trajectory. */
function humanPlan(player: Player, controls: Controls, from: Ball, isLob: boolean): ShotPlan {
  const trajectory = shotTrajectory(
    isLob,
    aimAxes(controls).y,
    held(controls.slice) > 0,
    contactAt(from),
  );
  const aimX = rallyAimX(player.aimSide, player.aimHeldTime);
  return rallyPlan(from, player, trajectory, aimX, humanAim.depth);
}

/**
 * Hits the ball along the plan with spread `error`. The power sets the launch speed,
 * so where the ball lands follows from the physics. A shot ability changes the hit (see
 * shotAbilities.ts); a racket clipping the partner spreads it wider (see bump.ts).
 */
function strike(
  player: Player,
  isLob: boolean,
  plan: ShotPlan,
  error: number,
  power: number,
): void {
  const style = swingStyleOf(plan.trajectory, rallyState.bounces === 0);
  // A bot keeps its armed shot (or the rage) for a drive or a smash, not a lob.
  const shotAbility = player.controls || !isLob ? takeShotAbility(player) : null;
  const clipScale = clipPartner(player) ? bump.errorScale : 1;
  const rage = rageOf(player);
  const stroke = strokeWithShotAbility(
    shotAbility,
    { plan, power, error: error * returnErrorScale(player) * clipScale },
    rage,
  );
  aimSwing(player, ball.x, ball.y);
  launchBall(ball, stroke.plan, stroke.power, stroke.error);
  if (plan.trajectory === vibora.trajectory) {
    ball.kick = Math.sign(ball.velocityX) * vibora.kick;
  }
  registerHit(player.team, false);
  rallyState.lastShotAbility = shotAbility;
  rallyState.lastRage = rage;
  startShotAbilityFlight(shotAbility, stroke.plan, stroke.power);
  player.swingHasHit = true;
  if (player.swingRemaining <= 0) {
    // A bot that had no time to wind up: the swing shows from the contact on.
    player.swingRemaining = swingTime * (1 - swingContact);
    player.swingIsLob = isLob;
    player.swingStyle = style;
  } else if (!(isOverheadStyle(style) && isOverheadStyle(player.swingStyle))) {
    // The swing began expecting the ball at another height or on the other side of the bounce.
    player.swingStyle = style;
  }
  let impact: ImpactKind = style === SwingStyle.Smash ? ImpactKind.Smash : ImpactKind.Hit;
  let sound: SoundName = isOverheadStyle(style) ? SoundName.Smash : SoundName.Hit;
  if (shotAbility === Ability.PowerShot) {
    impact = ImpactKind.PowerShot;
    sound = SoundName.PowerShot;
  } else if (shotAbility !== null) {
    impact = ImpactKind.AbilityShot;
    sound = SoundName.AbilityShot;
  }
  displayState.hitStopRemaining = Math.max(
    displayState.hitStopRemaining,
    hitStopOf(style, shotAbility),
  );
  const call = shotCalls.get(plan.trajectory);
  if (call && shotAbility === null) {
    shout(player, call);
  }
  displayState.impacts.push({ kind: impact, x: ball.x, y: ball.y, z: ball.z });
  playSound(sound);
}

/** How long the game stands still as the ball is hit, s: a power shot, a smash and a rulo are felt. */
export function hitStopOf(style: SwingStyle, shotAbility: Ability | null): number {
  if (shotAbility === Ability.PowerShot) {
    return powerShot.hitStop;
  }
  return style === SwingStyle.Smash || style === SwingStyle.Rulo ? heavyHitStop : 0;
}

/** The swing on the shaking court passes the ball by; the player may swing again after it. */
function whiff(player: Player): void {
  if (player.swingRemaining <= 0) {
    // A bot that had no time to wind up swings as the ball passes.
    player.swingRemaining = swingTime * (1 - swingContact);
    player.swingStyle = rallyState.bounces === 0 ? SwingStyle.Volley : SwingStyle.Ground;
  }
  aimSwing(player, ball.x, ball.y);
  player.swingHasHit = true;
  shout(player, whiffShout);
}

/**
 * The swing for a shot along `trajectory`: a gancho swings like a víbora; any other drive or lob
 * before the bounce is a volley.
 */
export function swingStyleOf(trajectory: Trajectory, isVolley: boolean): SwingStyle {
  const overhead = overheadStyles.get(trajectory);
  if (overhead) {
    return overhead;
  }
  return isVolley ? SwingStyle.Volley : SwingStyle.Ground;
}

const overheadStyles = new Map<Trajectory, SwingStyle>([
  [smashSpec.trajectory, SwingStyle.Smash],
  [porCuatro.trajectory, SwingStyle.Smash],
  [rulo, SwingStyle.Rulo],
  [bandeja, SwingStyle.Bandeja],
  [vibora.trajectory, SwingStyle.Vibora],
  [gancho.trajectory, SwingStyle.Vibora],
]);

export function isOverheadStyle(style: SwingStyle): style is OverheadStyle {
  return style in overheadKeys;
}

/** A smash or a rulo: the player jumps for it. */
export function isJumpingStyle(style: SwingStyle): boolean {
  return style === SwingStyle.Smash || style === SwingStyle.Rulo;
}

/** A ball this high is hit overhead: a smash, a rulo, a bandeja or a víbora. */
export function isOverheadHeight(z: number): boolean {
  return z > smashSpec.minZ;
}

/** A bot's chance of something, with its style's liking for it. */
function chanceOf(player: Player, chance: number, trait: keyof BotTraits): number {
  return chance * botTraits[player.botStyle][trait];
}

/** A bot's overhead stroke, picked at random by the weights of its style. */
export function botOverheadStyle(player: Player): OverheadStyle {
  const chances = botBehavior.overheadChances;
  const smashChance = 1 - chances.bandeja - chances.vibora - chances.rulo;
  const weights: [OverheadStyle, number][] = [
    [SwingStyle.Bandeja, chanceOf(player, chances.bandeja, 'bandeja')],
    [SwingStyle.Vibora, chanceOf(player, chances.vibora, 'vibora')],
    [SwingStyle.Rulo, chanceOf(player, chances.rulo, 'rulo')],
    [SwingStyle.Smash, chanceOf(player, smashChance, 'smash')],
  ];
  const total = weights.reduce((sum, [, weight]) => sum + weight, 0);
  return pickByChance(
    weights.map(([stroke, weight]) => [stroke, weight / total] as const),
    SwingStyle.Smash,
  );
}

/** A bot at the net plays a ball this high and close as a gancho now and then. */
export function botGanchoStyle(player: Player, z: number, y: number): SwingStyle | null {
  const chance = chanceOf(player, botBehavior.ganchoChance, 'gancho');
  if (isGanchoContact(z, distanceToNet(y)) && Math.random() < chance) {
    return SwingStyle.Vibora;
  }
  return null;
}

type OverheadStyle =
  | typeof SwingStyle.Smash
  | typeof SwingStyle.Rulo
  | typeof SwingStyle.Bandeja
  | typeof SwingStyle.Vibora;

/** The arrow and slice a bot "holds" for each overhead style. */
const overheadKeys: Record<OverheadStyle, { arc: number; isSlice: boolean }> = {
  [SwingStyle.Smash]: { arc: 0, isSlice: false },
  [SwingStyle.Rulo]: { arc: 1, isSlice: false },
  [SwingStyle.Bandeja]: { arc: 0, isSlice: true },
  [SwingStyle.Vibora]: { arc: -1, isSlice: true },
};

/**
 * Aims the swing at a ball at (x, y): a backhand if it is on the side away from the racket arm,
 * and a lunge toward it when it is too far for a comfortable hit.
 */
export function aimSwing(player: Player, x: number, y: number): void {
  const deltaX = x - player.x;
  const deltaY = y - player.y;
  player.isBackhand = isOnBackhandSide(player, x);
  const distance = Math.hypot(deltaX, deltaY);
  if (distance < lunge.minDistance) {
    player.lungeX = 0;
    player.lungeY = 0;
    return;
  }
  const offset = Math.min(lunge.maxOffset, distance - sweetSpot);
  player.lungeX = (deltaX / distance) * offset;
  player.lungeY = (deltaY / distance) * offset;
}

function humanHit(player: Player): void {
  if (!player.controls) {
    return;
  }
  const situation = situationErrorScale();
  const aimShare =
    Math.abs(rallyAimX(player.aimSide, player.aimHeldTime) - centerX) / humanAim.maxOffset;
  const error =
    (human.aimError + Math.abs(distanceToBall(player) - sweetSpot) * human.offCenterError) *
    situation *
    (1 + human.angleRisk * aimShare);
  const power = Math.max(0, player.power + normalNoise() * human.powerError * situation);
  const plan = humanPlan(player, player.controls, ball, player.swingIsLob);
  strike(player, player.swingIsLob, plan, error, power);
}

/** How much harder the ball is to place now: a fast incoming ball, a volley, a long rally. */
function situationErrorScale(): number {
  const incomingSpeed = Math.hypot(ball.velocityX, ball.velocityY);
  return (
    (situationError.speedBase + incomingSpeed / situationError.speedDivisor) *
    (rallyState.bounces === 0 ? situationError.volley : 1) *
    (1 + rallyState.hits * situationError.perRallyHit)
  );
}

/** A ball below `comfortZ` and still rising: the racket lets it climb before meeting it. */
function isClimbing(flying: Ball): boolean {
  return flying.z < comfortZ && flying.velocityZ > 0;
}

/**
 * Where the player will likely meet the ball: the first predicted point within reach that is
 * not still climbing; if there is none, at their position at the usual contact height.
 */
function expectedContact(player: Player): Ball {
  const probe = { ...ball };
  for (let step = 0; step < prediction.interceptSteps && !probe.isOut; step++) {
    stepBall(probe, prediction.stepTime);
    if (
      probe.z <= hitMaxZ &&
      !isClimbing(probe) &&
      distanceFrom(player, probe.x, probe.y) < reachOf(player)
    ) {
      return probe;
    }
  }
  return { ...ball, x: player.x, y: player.y, z: chargeHint.contactHeight };
}

/** The rally hit the player is charging, from where they will likely meet the ball. */
export function chargingRallyPlan(player: Player, controls: Controls): ShotPlan {
  return humanPlan(player, controls, expectedContact(player), player.chargeIsLob);
}

function botHit(player: Player): void {
  const opponents = matchState.players.filter((other) => other.team !== player.team);

  // Lob more often if the opponent is at the net.
  const isOpponentAtNet = opponents.some(
    (opponent) => distanceToNet(opponent.y) < botBehavior.opponentNearNet,
  );
  // The ball got past the bot and flies into its glass: play it off the glass.
  const isOffOwnGlass =
    ball.velocityY * forwardOf(player.team) < 0 &&
    Math.abs(ball.y - yFromBaseline(player.team, 0)) < botBehavior.contraparedWallDistance;
  // An overhead swing begun at the wind-up keeps its choice of stroke.
  const plannedOverhead =
    player.swingRemaining > 0 && isOverheadStyle(player.swingStyle) ? player.swingStyle : null;
  // Shortened if all opponents are back.
  const areOpponentsDeep = opponents.every(
    (opponent) => distanceToNet(opponent.y) > botBehavior.opponentAllDeep,
  );
  let isLob = false;
  let arc = 0;
  let isSlice = Math.random() < chanceOf(player, botBehavior.sliceChance, 'slice');
  let depth = botBehavior.depthMin + Math.random() * botBehavior.depthRandom;
  if (isOffOwnGlass) {
    isLob = true;
    arc = -1;
    depth = botBehavior.contraparedDepth;
  } else if (isBesideCourt(ball.x)) {
    // Beside the court only a lob clears the wall.
    isLob = true;
    depth = botBehavior.lobDepth + Math.random() * botBehavior.lobDepthRandom;
  } else if (plannedOverhead !== null || isOverheadHeight(ball.z)) {
    ({ arc, isSlice } = overheadKeys[plannedOverhead ?? botOverheadStyle(player)]);
    // A smash at the net now and then goes for a por 4.
    if (
      arc === 0 &&
      !isSlice &&
      Math.random() < chanceOf(player, botBehavior.porCuatroChance, 'porCuatro')
    ) {
      arc = -1;
    }
  } else if (
    ball.z < botBehavior.lobMaxZ &&
    Math.random() <
      chanceOf(player, isOpponentAtNet ? botBehavior.lobChanceVsNet : botBehavior.lobChance, 'lob')
  ) {
    isLob = true;
    depth = botBehavior.lobDepth + Math.random() * botBehavior.lobDepthRandom;
  } else if (
    areOpponentsDeep &&
    Math.random() < chanceOf(player, botBehavior.dejadaChance, 'dejada')
  ) {
    isLob = true;
    arc = 1;
    depth = botBehavior.dejadaDepth;
  } else if (
    isOpponentAtNet &&
    Math.random() < chanceOf(player, botBehavior.chiquitaChance, 'chiquita')
  ) {
    arc = -1;
    isSlice = true;
    depth = botBehavior.chiquitaDepth;
  }
  const trajectory = shotTrajectory(isLob, arc, isSlice, contactAt(ball));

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

  const error =
    player.aimError *
    (botError.base + Math.abs(distanceToBall(player) - sweetSpot) * botError.offCenter) *
    situationErrorScale();
  const plan = rallyPlan(ball, player, trajectory, bestX, depth);
  strike(player, isLob, plan, error, botPower(plan, depth, player.aimError));
}

/**
 * The bot lets a low rising ball climb to a comfortable height, and only volleys at the net
 * or if it planned to.
 */
function botWantsBall(player: Player): boolean {
  // A ball flying into the bot is played whatever the plan.
  if (distanceToBall(player) < selfDefenseDistance && ball.z < bodyHit.height) {
    return true;
  }
  if (isClimbing(ball)) {
    return false;
  }
  if (rallyState.bounces >= 1) {
    return true;
  }
  if (distanceToNet(player.y) < botBehavior.volleyZone) {
    return true;
  }
  return (
    player.botState === BotState.Chase &&
    player.chaseTarget !== null &&
    player.chaseTarget.bounces === 0
  );
}

/** Checks whether anyone hit the ball on this substep. */
export function checkHits(): void {
  for (const player of matchState.players) {
    const distance = distanceToBall(player);
    const previousDistance = player.previousDistance;
    player.previousDistance = distance;
    if (isBallPlayable(player) && distance >= reachOf(player) && isDiveDue(player)) {
      startDive(player);
    }
    if (!canHit(player)) {
      continue;
    }
    if (player.controls) {
      if (player.swingRemaining > 0 && !player.swingHasHit) {
        // The racket waits at the contact point for a low ball to climb, unless it flies into the player.
        if (isClimbing(ball) && distance >= selfDefenseDistance) {
          player.swingRemaining = Math.max(player.swingRemaining, swingTime * (1 - swingContact));
          continue;
        }
        if (isWhiff(player)) {
          whiff(player);
          continue;
        }
        humanHit(player);
        return;
      }
    } else if (
      rallyState.teamIsReturning[player.team] &&
      // A swing that has missed the ball is not taken again.
      !(player.swingRemaining > 0 && player.swingHasHit) &&
      (distance < botBehavior.hitDistance || distance > previousDistance) &&
      botWantsBall(player)
    ) {
      if (isWhiff(player)) {
        whiff(player);
        continue;
      }
      botHit(player);
      return;
    }
  }
}
