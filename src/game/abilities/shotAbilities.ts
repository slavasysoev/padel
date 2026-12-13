// The shot abilities, armed for the next hit: a power shot, a curve, a heavy dejada, a fire
// ball and a decoy; and every hit in a berserk rage.
import {
  berserk,
  curveShot,
  decoy,
  fireBall,
  heavyShot,
  powerShot,
} from '../../config/abilities.js';
import { centerX, netY } from '../../config/court.js';
import { forwardOf } from '../courtGeometry.js';
import { stepBall } from '../ball/physics.js';
import { botPower, launchBall, powerShotPlan, type ShotPlan } from '../ball/power.js';
import {
  frameOutput,
  ball,
  rallyState,
  teamPlayers,
  timeSinceLastHit,
  courtEffects,
} from '../state.js';
import { areAbilitiesHeld, markAbilityUsed } from './status.js';
import { Ability, GameEventKind, type Ball, type Player, type Team } from '../types.js';

/** A hit about to be launched: where to, how hard, and how far it may stray. */
export type Stroke = { plan: ShotPlan; power: number; error: number };

/**
 * The shot ability the player's hit is played with: the armed one, used up; the rage's; or none.
 * The return of serve is played without: the armed shot waits for the next hit.
 */
export function takeShotAbility(player: Player): Ability | null {
  if (areAbilitiesHeld()) {
    return null;
  }
  const shotAbility =
    player.armedShot ?? (player.effects.berserkRemaining > 0 ? Ability.Berserk : null);
  if (player.armedShot !== null) {
    markAbilityUsed(player, player.armedShot);
  }
  player.armedShot = null;
  return shotAbility;
}

/** How far the rage has grown, 0 as it starts to 1 as it ends; 0 for a player not in a rage. */
export function rageOf(player: Player): number {
  const { berserkRemaining } = player.effects;
  return berserkRemaining > 0 ? 1 - berserkRemaining / berserk.time : 0;
}

/** The value of a rage's setting at `rage`: from its start to its end. */
function grownBy(setting: { start: number; end: number }, rage: number): number {
  return setting.start + (setting.end - setting.start) * rage;
}

/**
 * The player returning a power, curve, heavy or fire shot, or a rage's hit, goes wild: their spread
 * is multiplied by this.
 */
export function returnErrorScale(player: Player): number {
  const isDoubles = teamPlayers(player.team).length > 1;
  if (rallyState.lastShotAbility === Ability.PowerShot) {
    return isDoubles ? powerShot.doublesReturnErrorScale : powerShot.returnErrorScale;
  }
  if (rallyState.lastShotAbility === Ability.CurveShot) {
    return curveShot.returnErrorScale;
  }
  if (rallyState.lastShotAbility === Ability.HeavyShot) {
    return heavyShot.returnErrorScale;
  }
  if (rallyState.lastShotAbility === Ability.FireBall) {
    return fireBall.returnErrorScale;
  }
  if (rallyState.lastShotAbility === Ability.Berserk) {
    const scale = isDoubles ? berserk.doublesReturnErrorScale : berserk.returnErrorScale;
    return grownBy(scale, rallyState.lastHitRage);
  }
  return 1;
}

/**
 * The hit played with the shot ability: a power shot or a rage's hit flies faster, a heavy shot drops
 * short; the rest fly as the hit was planned, their effect comes after the launch.
 */
export function strokeWithShotAbility(
  shotAbility: Ability | null,
  stroke: Stroke,
  rage = 0,
): Stroke {
  if (shotAbility === Ability.PowerShot) {
    return {
      ...stroke,
      plan: powerShotPlan(stroke.plan, stroke.power),
      error: stroke.error * powerShot.errorScale,
    };
  }
  if (shotAbility === Ability.Berserk) {
    return {
      ...stroke,
      plan: powerShotPlan(stroke.plan, stroke.power, grownBy(berserk.speedScale, rage)),
      error: stroke.error * grownBy(berserk.errorScale, rage),
    };
  }
  if (shotAbility === Ability.HeavyShot) {
    // Over the net, even from a hit planned off the own glass; closer to the middle.
    const plan = {
      ...stroke.plan,
      aimX: stroke.plan.aimX + (centerX - stroke.plan.aimX) * heavyShot.towardMiddle,
      aimY: netY + forwardOf(stroke.plan.team) * heavyShot.depth,
      trajectory: heavyShot.trajectory,
    };
    return { ...stroke, plan, power: botPower(plan, heavyShot.depth, 0) };
  }
  return stroke;
}

/** Right after the launch: a curve shot gets its kick out toward the side, a decoy flies off too. */
export function startShotAbilityFlight(
  shotAbility: Ability | null,
  plan: ShotPlan,
  power: number,
): void {
  if (shotAbility === Ability.CurveShot) {
    ball.kick = -towardMiddleOf(plan) * curveShot.kickSpeed;
  } else if (shotAbility === Ability.Decoy) {
    launchDecoy(plan, power);
  }
}

/** Along x from the plan's aim toward the middle of the court: 1 or −1. */
function towardMiddleOf(plan: ShotPlan): number {
  return plan.aimX < centerX ? 1 : -1;
}

/** The fake ball flies as far on the other side of the middle, true. */
function launchDecoy(plan: ShotPlan, power: number): void {
  let aimX = 2 * centerX - plan.aimX;
  if (Math.abs(aimX - plan.aimX) < decoy.minApart) {
    aimX = plan.aimX + towardMiddleOf(plan) * decoy.minApart;
  }
  const fake = { ...ball };
  launchBall(fake, { ...plan, aimX }, power, 0);
  courtEffects.decoy = fake;
  courtEffects.isDecoyFooling = Math.random() < decoy.foolChance;
}

/** The decoy flies on until it touches anything, and vanishes then. */
export function updateDecoy(deltaTime: number): void {
  const fake = courtEffects.decoy;
  if (fake && stepBall(fake, deltaTime).length > 0) {
    popDecoy();
  }
}

export function popDecoy(): void {
  const fake = courtEffects.decoy;
  if (fake) {
    frameOutput.events.push({ kind: GameEventKind.DecoyPop, x: fake.x, y: fake.y, z: fake.z });
    courtEffects.decoy = null;
  }
}

/**
 * The ball as the team sees it coming: for a moment after a decoy shot the fake one, if it fools
 * them; and with no curve shot's kick, for nobody sees it coming. The bots predict from it.
 */
export function ballSeenBy(team: Team): Ball {
  const fake = courtEffects.decoy;
  const isFooled =
    fake !== null &&
    courtEffects.isDecoyFooling &&
    team !== rallyState.lastHitTeam &&
    timeSinceLastHit() < decoy.foolTime;
  const seen = isFooled ? fake : ball;
  return rallyState.lastShotAbility === Ability.CurveShot ? { ...seen, kick: 0 } : { ...seen };
}
