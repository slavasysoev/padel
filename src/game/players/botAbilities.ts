// When a bot sees sense in using its ability.
import { botAbilityChance, dash, longArms, manaDrain, stomp } from '../../config/abilities.js';
import { formation } from '../../config/bots.js';
import { reach } from '../../config/players.js';
import { isAbilityReady, isFocused, isRooted, useAbility } from '../abilities/abilities.js';
import { distanceToNet, opponentOf } from '../geometry.js';
import { matchState, rallyState, teamPlayers } from '../state.js';
import { Ability, Phase, type Player } from '../types.js';
import { slackOf } from './interception.js';
import { partnerOf, runSpeedOf } from './players.js';

/**
 * An attack is for a ball the bot is in time for, a defense for one it would miss, a stomp for when
 * it makes the opponents miss theirs, a freeze for opponents it works on; a drain needs mana to take,
 * the anthem a partner whose ability is not ready.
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
};

export function botWantsAbility(player: Player): boolean {
  return abilitySense[player.ability](player);
}

/** A bot uses its ready ability when it makes sense, not at once but within a second or so. */
export function updateBotAbilities(deltaTime: number): void {
  if (matchState.phase !== Phase.Rally) {
    return;
  }
  for (const player of matchState.players) {
    if (
      !player.controls &&
      isAbilityReady(player) &&
      !isRooted(player) &&
      botWantsAbility(player) &&
      Math.random() < botAbilityChance * deltaTime
    ) {
      useAbility(player);
    }
  }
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
  return partner?.armedShot === null && !isAbilityReady(partner);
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
    rallyState.shieldRemaining[opponents] > 0 ||
    (rallyState.timeSlowRemaining > 0 && rallyState.timeSlowCaster?.team === opponents);
  return isBreaking || isStunMissed();
}

/** The receiver, in time now, would be late having stood stunned. */
function isStunMissed(): boolean {
  const { receiver } = rallyState;
  if (!receiver?.chaseTarget || isFocused(receiver) || receiver.chaseTarget.time < stomp.windUp) {
    return false;
  }
  const lateness = receiverLateness();
  return lateness <= 0 && lateness + runSpeedOf(receiver) * stomp.stunTime > 0;
}

/** The sooner after the hit the better: the freeze outlasts the opponents' run to the ball. */
function isFreezeWorth(player: Player): boolean {
  return !teamPlayers(opponentOf(player.team)).some(isFocused);
}
