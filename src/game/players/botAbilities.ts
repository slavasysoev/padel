// When a bot sees sense in using its ability.
import {
  botAbilityChance,
  dash,
  gust,
  longArms,
  manaDrain,
  secondWind,
  stomp,
} from '../../config/abilities.js';
import { formation } from '../../config/bots.js';
import { reach } from '../../config/players.js';
import { isAbilityReady, isFocused, useAbility } from '../abilities/abilities.js';
import { isRooted } from '../abilities/status.js';
import { distanceToNet, opponentOf } from '../courtGeometry.js';
import { matchState, rallyState, teamPlayers, courtEffects } from '../state.js';
import { Ability, Phase, type Player, isHuman } from '../types.js';
import { slackOf } from './interception.js';
import { runSpeedOf } from './movement.js';
import { partnerOf } from './pair.js';

/**
 * An attack is for a ball the bot is in time for, a defense for one it would miss, a stomp for when
 * it makes the opponents miss theirs, as a gust is, a silence for opponents with something to silence, a freeze for opponents it works on; a drain needs mana to take,
 * the anthem a partner with no ability ready.
 */
const abilitySense: Record<Ability, (player: Player) => boolean> = {
  [Ability.PowerShot]: isAttackWorth,
  [Ability.CurveShot]: isAttackWorth,
  [Ability.HeavyShot]: (player) => isAttackWorth(player) && areOpponentsDeep(player),
  [Ability.FireBall]: isAttackWorth,
  [Ability.Decoy]: isAttackWorth,
  [Ability.Berserk]: isAttackWorth,
  [Ability.Stomp]: (player) => isBallLeaving(player) && isStompWorth(player),
  [Ability.Freeze]: (player) => isBallLeaving(player) && isFreezeWorth(player),
  [Ability.ManaDrain]: (player) => isBallLeaving(player) && isDrainWorth(player),
  [Ability.TimeSlow]: (player) => isReceiver(player) && receiverLateness() > 0,
  [Ability.Dash]: (player) => isReceiver(player) && isSavedBy(dash.distance),
  [Ability.Shield]: (player) => !isBallLeaving(player) && receiverLateness() > 0,
  [Ability.LongArms]: (player) =>
    isReceiver(player) && isSavedBy(reach * (longArms.reachScale - 1)),
  [Ability.Anthem]: isAnthemWorth,
  [Ability.Bubble]: (player) => !isBallLeaving(player) && receiverLateness() > 0,
  [Ability.SecondWind]: (player) => isReceiver(player) && isSavedBy(secondWindGain(player)),
  [Ability.Silence]: isSilenceWorth,
  [Ability.Gust]: (player) => isBallLeaving(player) && isMissedFarther(gust.distance),
};

/** Those that save a ball or make the opponents miss theirs: there is no later for them. */
const urgentAbilities: ReadonlySet<Ability> = new Set([
  Ability.Stomp,
  Ability.TimeSlow,
  Ability.Dash,
  Ability.Shield,
  Ability.LongArms,
  Ability.Bubble,
  Ability.SecondWind,
  Ability.Gust,
]);

export function botWantsAbility(player: Player, ability: Ability): boolean {
  return abilitySense[ability](player);
}

/** A bot uses a ready ability when it makes sense, not at once (see `botAbilityChance`). */
export function updateBotAbilities(deltaTime: number): void {
  if (matchState.phase !== Phase.Rally) {
    return;
  }
  for (const player of matchState.players) {
    if (isHuman(player) || isRooted(player)) {
      continue;
    }
    const slot = player.abilities.find(
      (candidate) =>
        isAbilityReady(player, candidate) &&
        botWantsAbility(player, candidate.ability) &&
        Math.random() < chanceOf(candidate.ability) * deltaTime,
    );
    if (slot) {
      useAbility(player, slot);
    }
  }
}

function chanceOf(ability: Ability): number {
  return urgentAbilities.has(ability) ? botAbilityChance.urgent : botAbilityChance.other;
}

/** The ball goes to the opponents. */
function isBallLeaving(player: Player): boolean {
  return player.team === rallyState.lastHitTeam;
}

function isAttackWorth(player: Player): boolean {
  return isReceiver(player) && receiverLateness() <= 0;
}

function isDrainWorth(player: Player): boolean {
  return teamPlayers(opponentOf(player.team)).some((opponent) => opponent.mana >= manaDrain.amount);
}

function isAnthemWorth(player: Player): boolean {
  const partner = partnerOf(player);
  return (
    partner?.armedShot === null && !partner.abilities.some((slot) => isAbilityReady(partner, slot))
  );
}

function isReceiver(player: Player): boolean {
  return rallyState.receiver === player;
}

/**
 * How many meters short of the ball its receiver will be; ≤ 0 — in time; NaN, which compares as
 * false, while nobody runs for it.
 */
function receiverLateness(): number {
  const { receiver } = rallyState;
  return receiver?.chaseTarget ? slackOf(receiver, receiver.chaseTarget) : NaN;
}

/** The receiver is late, but not with `distance` m more. */
function isSavedBy(distance: number): boolean {
  const lateness = receiverLateness();
  return lateness > 0 && lateness <= distance;
}

function areOpponentsDeep(player: Player): boolean {
  return teamPlayers(opponentOf(player.team)).every(
    (opponent) => distanceToNet(opponent.y) > formation.deepZone,
  );
}

/** The stomp shatters a shield and ends a time slow, or holds the receiver back long enough to miss. */
function isStompWorth(player: Player): boolean {
  const opponents = opponentOf(player.team);
  const isBreaking =
    courtEffects.shieldRemaining[opponents] > 0 ||
    (courtEffects.timeSlowRemaining > 0 && courtEffects.timeSlowCaster?.team === opponents);
  return isBreaking || isStunMissed();
}

/** The receiver, in time now, would be late having stood stunned. */
function isStunMissed(): boolean {
  const { receiver } = rallyState;
  return (
    receiver?.chaseTarget != null &&
    receiver.chaseTarget.time >= stomp.windUp &&
    isMissedFarther(runSpeedOf(receiver) * stomp.stunTime)
  );
}

/** The receiver, in time now, would be late with `distance` m more to run. */
function isMissedFarther(distance: number): boolean {
  const { receiver } = rallyState;
  const lateness = receiverLateness();
  return receiver !== null && !isFocused(receiver) && lateness <= 0 && lateness + distance > 0;
}

/** How much farther the player would run to the ball with a second wind, m. */
function secondWindGain(player: Player): number {
  return runSpeedOf(player) * (secondWind.speedScale - 1) * (player.chaseTarget?.time ?? 0);
}

function isSilenceWorth(player: Player): boolean {
  return teamPlayers(opponentOf(player.team)).some(
    (opponent) =>
      isFocused(opponent) || opponent.abilities.some((slot) => isAbilityReady(opponent, slot)),
  );
}

/** The sooner after the hit the better: the freeze outlasts the opponents' run to the ball. */
function isFreezeWorth(player: Player): boolean {
  return !teamPlayers(opponentOf(player.team)).some(isFocused);
}
