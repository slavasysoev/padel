// How a bot picks its shot: it plays each one it could hit in its mind, spread included, and takes
// the one that leaves the opponents worst off.
import {
  botBehavior,
  botTraits,
  shotValue,
  type Tactic,
  tactics,
  trust,
  weakness,
  type BotTraits,
} from '../../config/bots.js';
import { netY } from '../../config/court.js';
import { hitMaxZ } from '../../config/players.js';
import { clamp } from '../../utils/math.js';
import { normalNoise } from '../../utils/random.js';
import { launchBall, misjudgedPower, powerToDepth, type ShotPlan } from '../ball/power.js';
import { distanceToNet, opponentOf } from '../geometry.js';
import { contactAt, kickOff, rallyPlan, shotTrajectory } from '../shots/shots.js';
import { matchState, teamPlayers } from '../state.js';
import type { Ball, Challenge, Intercept, Player } from '../types.js';
import { predictIntercepts, slackOf } from './interception.js';
import { distrustedOf, distrustOf } from './trust.js';
import { weaknessToShot } from './weaknesses.js';

/** A shot a bot can hit: the keys it "holds", the depths to aim at and the trait that likes it. */
export type ShotOption = {
  isLob: boolean;
  arc: number;
  isSlice: boolean;
  depths: readonly number[];
  trait: keyof BotTraits | null;
};

export type ShotChoice<T extends ShotOption> = { option: T; plan: ShotPlan; power: number };

/**
 * The best of the options for the player hitting the ball at `from` with spread `error`, over all
 * the targets across the court. The worse the player's judgement, the more it is off.
 */
export function chooseShot<T extends ShotOption>(
  player: Player,
  from: Ball,
  options: readonly T[],
  error: number,
): ShotChoice<T> {
  const opponents = teamPlayers(opponentOf(player.team));
  let best: ShotChoice<T> | null = null;
  let bestValue = -Infinity;
  for (const option of options) {
    const trajectory = shotTrajectory(option.isLob, option.arc, option.isSlice, contactAt(from));
    const preference = option.trait ? preferenceFor(player, option.trait) : 0;
    for (const aimX of botBehavior.targetsX) {
      const target = nearestTo(opponents, aimX);
      for (const depth of option.depths) {
        const plan = rallyPlan(from, player, trajectory, aimX, depth);
        const power = powerToDepth(plan, depth, shotValue.powerSearchSteps);
        const value =
          valueOf(player, opponents, plan, power, error) +
          preference +
          focusOn(opponents, aimX) +
          weaknessToShot(target, option.trait, depth) * weakness.shotValue +
          normalNoise() * player.misjudgment;
        if (value > bestValue) {
          bestValue = value;
          best = { option, plan, power };
        }
      }
    }
  }
  if (!best) {
    throw new Error('No shot to choose from');
  }
  return best;
}

function nearestTo(players: Player[], x: number): Player {
  return players.reduce((nearest, player) =>
    Math.abs(player.x - x) < Math.abs(nearest.x - x) ? player : nearest,
  );
}

function tacticOf(player: Player): (typeof tactics)[Tactic] {
  return tactics[matchState.tactics[player.team]];
}

/** What the player's style and the team's tactic add to a shot, less what playing it too often takes off. */
function preferenceFor(player: Player, trait: keyof BotTraits): number {
  const liking = botTraits[player.botStyle][trait] - 1 + (tacticOf(player).traits[trait] ?? 1) - 1;
  return liking * shotValue.liking - (player.shotHabits[trait] ?? 0) * shotValue.repetition;
}

/** The player has hit the shot or the serve `played`, out of the `options` it could have been. */
export function learnHabit(
  player: Player,
  played: { trait: Challenge | null },
  options: readonly { trait: Challenge | null }[],
): void {
  for (const { trait } of options) {
    if (trait) {
      const habit = player.shotHabits[trait] ?? 0;
      const target = trait === played.trait ? 1 : 0;
      player.shotHabits[trait] = habit + (target - habit) * shotValue.habitRate;
    }
  }
}

/** The chance to win the point with the shot, roughly: the mean over a few hits with its spread. */
function valueOf(
  player: Player,
  opponents: Player[],
  plan: ShotPlan,
  power: number,
  error: number,
): number {
  const { fault } = tacticOf(player);
  let sum = 0;
  for (let sample = 0; sample < shotValue.samples; sample++) {
    const probe = { ...plan.from };
    launchBall(probe, plan, misjudgedPower(power, player.aimError), error);
    kickOff(probe, plan.trajectory);
    const intercepts = predictIntercepts(probe, opponentOf(player.team), {
      lastHitTeam: player.team,
      bounces: 0,
      isServe: false,
      isNetTouched: false,
    });
    sum += intercepts ? flightValue(opponents, intercepts) : fault;
  }
  return sum / shotValue.samples;
}

/** What a ball in is worth when the opponents meet it where it suits them best; 1 — they can't. */
function flightValue(opponents: Player[], intercepts: Intercept[]): number {
  let value = 1;
  for (const opponent of opponents) {
    for (const intercept of intercepts) {
      const slack = slackOf(opponent, intercept, opponent.reactionDelay);
      if (slack <= 0) {
        value = Math.min(value, returnedValue(opponent, intercept, slack));
      }
    }
  }
  return value;
}

/**
 * Worth more the harder the opponent has to run and the farther back from the net, less the higher
 * and the closer to it they meet the ball.
 */
function returnedValue(opponent: Player, intercept: Intercept, slack: number): number {
  const stretch = clamp(1 + slack / shotValue.easySlack, 0, 1);
  const height = clamp(intercept.z / hitMaxZ, 0, 1);
  const netDistance = distanceToNet(intercept.y) / netY;
  const retreat = Math.max(0, netDistance - distanceToNet(opponent.y) / netY);
  return (
    shotValue.returned +
    shotValue.stretch * stretch +
    shotValue.retreat * retreat -
    shotValue.threat * height * (1 - netDistance)
  );
}

/** What aiming at x adds for a distrusted opponent standing nearest to that target. */
function focusOn(opponents: Player[], aimX: number): number {
  const distrusted = distrustedOf(opponents);
  if (!distrusted) {
    return 0;
  }
  const offBy = (targetX: number): number => Math.abs(distrusted.x - targetX);
  const isNearest = botBehavior.targetsX.every((targetX) => offBy(aimX) <= offBy(targetX));
  return isNearest ? distrustOf(distrusted) * trust.focusValue : 0;
}
