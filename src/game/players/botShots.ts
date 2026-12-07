// The bot's choice of stroke: whether to play the ball, which shot, where to and how precisely.
import { botBehavior, botError, botTraits, trust, type BotTraits } from '../../config/bots.js';
import { centerX } from '../../config/court.js';
import { bodyHit, selfDefenseDistance, sweetSpot } from '../../config/players.js';
import { porCuatro } from '../../config/shots.js';
import { pickByChance } from '../../utils/random.js';
import { botPower } from '../ball/power.js';
import { distanceToNet, isBesideCourt, isFlyingIntoOwnGlass } from '../geometry.js';
import {
  contactAt,
  isClimbing,
  isGanchoContact,
  isOverheadHeight,
  isOverheadStyle,
  overheadKeys,
  rallyPlan,
  shotTrajectory,
  situationErrorScale,
  strike,
  type OverheadStyle,
} from '../shots/shots.js';
import { ball, distanceToBall, isLeftToPartner, matchState, rallyState } from '../state.js';
import { BotState, SwingStyle, type Player } from '../types.js';
import { staminaErrorScale } from './stamina.js';
import { distrustedOf, distrustOf, nervesScale } from './trust.js';

/** A bot's chance of something, with its style's liking for it. */
function chanceOf(player: Player, chance: number, trait: keyof BotTraits): number {
  return chance * botTraits[player.botStyle][trait];
}

/**
 * A bot's overhead stroke at a ball met at `y`, picked at random by the weights of its style; a
 * smash close enough to the net now and then goes for a por 4.
 */
export function botOverheadStyle(player: Player, y: number): OverheadStyle {
  const chances = botBehavior.overheadChances;
  const smashChance = 1 - chances.bandeja - chances.vibora - chances.rulo;
  const weights: [OverheadStyle, number][] = [
    [SwingStyle.Bandeja, chanceOf(player, chances.bandeja, 'bandeja')],
    [SwingStyle.Vibora, chanceOf(player, chances.vibora, 'vibora')],
    [SwingStyle.Rulo, chanceOf(player, chances.rulo, 'rulo')],
    [SwingStyle.Smash, chanceOf(player, smashChance, 'smash')],
  ];
  const total = weights.reduce((sum, [, weight]) => sum + weight, 0);
  const stroke = pickByChance(
    weights.map(([style, weight]) => [style, weight / total] as const),
    SwingStyle.Smash,
  );
  const isPorCuatro =
    stroke === SwingStyle.Smash &&
    distanceToNet(y) < porCuatro.netDistance &&
    Math.random() < chanceOf(player, botBehavior.porCuatroChance, 'porCuatro');
  return isPorCuatro ? SwingStyle.PorCuatro : stroke;
}

/** A bot at the net plays a ball this high and close as a gancho now and then. */
export function botGanchoStyle(player: Player, z: number, y: number): SwingStyle | null {
  const chance = chanceOf(player, botBehavior.ganchoChance, 'gancho');
  if (isGanchoContact(z, distanceToNet(y)) && Math.random() < chance) {
    return SwingStyle.Gancho;
  }
  return null;
}

/** Where along x a bot aims: away from the opponents but toward a distrusted one, somewhat at random. */
export function botTargetX(opponents: Player[]): number {
  const distrusted = distrustedOf(opponents);
  const offBy = (targetX: number): number => (distrusted ? Math.abs(distrusted.x - targetX) : 0);
  const distrustedX = [...botBehavior.targetsX].sort(
    (first, second) => offBy(first) - offBy(second),
  )[0];
  const focus = distrusted ? distrustOf(distrusted) * trust.focusWeight : 0;
  let bestX = centerX;
  let bestScore = -Infinity;
  for (const targetX of botBehavior.targetsX) {
    let gap = Infinity;
    for (const opponent of opponents) {
      gap = Math.min(gap, Math.abs(opponent.x - targetX));
    }
    const bonus = targetX === distrustedX ? focus : 0;
    const score = gap + bonus + Math.random() * botBehavior.targetRandom;
    if (score > bestScore) {
      bestScore = score;
      bestX = targetX;
    }
  }
  return bestX;
}

export function botHit(player: Player): void {
  const opponents = matchState.players.filter((other) => other.team !== player.team);

  // Lob more often if the opponent is at the net.
  const isOpponentAtNet = opponents.some(
    (opponent) => distanceToNet(opponent.y) < botBehavior.opponentNearNet,
  );
  // The ball got past the bot and flies into its glass: play it off the glass.
  const isOffOwnGlass = isFlyingIntoOwnGlass(ball, player.team);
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
    ({ arc, isSlice } = overheadKeys[plannedOverhead ?? botOverheadStyle(player, ball.y)]);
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

  const error =
    player.aimError *
    (botError.base + Math.abs(distanceToBall(player) - sweetSpot) * botError.offCenter) *
    situationErrorScale() *
    staminaErrorScale(player) *
    nervesScale(player);
  const plan = rallyPlan(ball, player, trajectory, botTargetX(opponents), depth);
  strike(player, isLob, plan, error, botPower(plan, depth, player.aimError));
}

/**
 * The bot leaves a ball its partner called, lets a low rising one climb to a comfortable height,
 * and only volleys at the net or if it planned to.
 */
export function botWantsBall(player: Player): boolean {
  // A ball flying into the bot is played whatever the plan.
  if (distanceToBall(player) < selfDefenseDistance && ball.z < bodyHit.height) {
    return true;
  }
  if (isLeftToPartner(player)) {
    return false;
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
