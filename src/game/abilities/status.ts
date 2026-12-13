// What the abilities acting on a player do to them: how fast they run, how far they reach, whether
// they can move and hit; and the time slow on the court.
import { freeze, longArms, secondWind, stomp, timeSlow } from '../../config/abilities.js';
import { reach } from '../../config/players.js';
import { staminaSpeedScale } from '../players/stamina.js';
import { matchState, rallyState, courtEffects } from '../state.js';
import { type Ability, type AbilityEffects, Phase, type Player, PoseKind } from '../types.js';

export function noAbilityEffects(): AbilityEffects {
  return {
    stompRemaining: 0,
    stunRemaining: 0,
    shakenRemaining: 0,
    slowRemaining: 0,
    secondWindRemaining: 0,
    dashRemaining: 0,
    longArmsRemaining: 0,
    berserkRemaining: 0,
    castRemaining: 0,
    castAbility: null,
  };
}

/** The abilities wait until the serve is returned: an armed shot is kept for the hit after it. */
export function areAbilitiesHeld(): boolean {
  return rallyState.isServe;
}

/** A stunned player, one stomping or lying after a dive stays in place and does not hit. */
export function isRooted(player: Player): boolean {
  return (
    player.effects.stunRemaining > 0 ||
    player.effects.stompRemaining > 0 ||
    player.pose.kind === PoseKind.Lie
  );
}

/** A swing of a player on the shaking court may miss the ball. */
export function rollWhiff(player: Player): boolean {
  return player.effects.shakenRemaining > 0 && Math.random() < stomp.whiffChance;
}

/** How fast the game runs: slower in a time slow, which lasts only while the rally does. */
export function timeScale(): number {
  const isSlowed = courtEffects.timeSlowRemaining > 0 && matchState.phase === Phase.Rally;
  return isSlowed ? timeSlow.scale : 1;
}

/**
 * How many times faster than usual the player runs: slower tired or frozen, faster with a second
 * wind and in their own time slow.
 */
export function speedScaleOf(player: Player): number {
  const scale =
    staminaSpeedScale(player) *
    (player.effects.slowRemaining > 0 ? freeze.speedScale : 1) *
    (player.effects.secondWindRemaining > 0 ? secondWind.speedScale : 1);
  return courtEffects.timeSlowCaster === player ? scale / timeScale() : scale;
}

/** How far the player reaches the ball from, m. */
export function reachOf(player: Player): number {
  return player.effects.longArmsRemaining > 0 ? reach * longArms.reachScale : reach;
}

/** The player's ability has acted in this rally. */
export function markAbilityUsed(player: Player, ability: Ability): void {
  const used = rallyState.abilitiesUsed.get(player) ?? new Set();
  rallyState.abilitiesUsed.set(player, used.add(ability));
}
