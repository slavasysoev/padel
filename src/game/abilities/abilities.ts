// Super abilities: each player has one for the match. The shot ones are armed for the next hit
// (see shotAbilities.ts); the rest act at once. A human uses theirs by a key, a bot when it makes
// sense.
import { crowdReactToPoint } from '../../audio/crowd.js';
import { playSound } from '../../audio/effects.js';
import {
  abilityCooldown,
  abilityCost,
  anthem,
  berserk,
  botAbilityChance,
  castTime,
  dash,
  freeze,
  longArms,
  manaDrain,
  manaSpec,
  shield,
  stomp,
  timeSlow,
} from '../../config/abilities.js';
import { centerX, netY } from '../../config/court.js';
import { reach, sweetSpot } from '../../config/players.js';
import { lobSpec } from '../../config/shots.js';
import { SoundName } from '../../config/sounds.js';
import { tapped } from '../../input/keyboard.js';
import { randomPick } from '../../utils/random.js';
import { distanceFrom, forwardOf, opponentOf, teams } from '../geometry.js';
import { staminaSpeedScale } from '../players/stamina.js';
import { partnerOf, shortOfNet } from '../players/players.js';
import { botPower, launchBall } from '../ball/power.js';
import { registerHit, shout } from '../rules/rally.js';
import { ball, displayState, matchState, rallyState, teamPlayers } from '../state.js';
import {
  Ability,
  type AbilityEffects,
  type AbilityState,
  ImpactKind,
  Phase,
  type Player,
  type Team,
} from '../types.js';

const abilities = Object.values(Ability);
/** What the player shouts using the ability. */
const abilityShouts: Record<Ability, string> = {
  [Ability.PowerShot]: 'POWER!',
  [Ability.Stomp]: 'STOMP!',
  [Ability.CurveShot]: 'CURVE!',
  [Ability.HeavyShot]: 'HEAVY!',
  [Ability.FireBall]: 'FIRE!',
  [Ability.Decoy]: 'DECOY!',
  [Ability.Freeze]: 'FREEZE!',
  [Ability.ManaDrain]: 'DRAIN!',
  [Ability.TimeSlow]: 'SLOW-MO!',
  [Ability.Dash]: 'DASH!',
  [Ability.Shield]: 'SHIELD!',
  [Ability.LongArms]: 'REACH!',
  [Ability.Anthem]: 'SING!',
  [Ability.Berserk]: 'RAGE!',
};

/** A random ability and the starting mana, for a new match; the anthem only for one with a partner. */
export function randomAbility(hasPartner: boolean): AbilityState {
  return {
    ability: randomPick(
      hasPartner ? abilities : abilities.filter((ability) => ability !== Ability.Anthem),
    ),
    mana: manaSpec.max * manaSpec.startShare,
    abilityCooldownRemaining: 0,
  };
}

export function noAbilityEffects(): AbilityEffects {
  return {
    stompRemaining: 0,
    stunRemaining: 0,
    shakenRemaining: 0,
    slowRemaining: 0,
    dashRemaining: 0,
    longArmsRemaining: 0,
    berserkRemaining: 0,
    castRemaining: 0,
  };
}

export function abilityEffectsOf(player: Player): AbilityEffects {
  return {
    stompRemaining: player.stompRemaining,
    stunRemaining: player.stunRemaining,
    shakenRemaining: player.shakenRemaining,
    slowRemaining: player.slowRemaining,
    dashRemaining: player.dashRemaining,
    longArmsRemaining: player.longArmsRemaining,
    berserkRemaining: player.berserkRemaining,
    castRemaining: player.castRemaining,
  };
}

/** The prices of the player's game: singles or doubles. */
function formatOf(player: Player): 'singles' | 'doubles' {
  return partnerOf(player) ? 'doubles' : 'singles';
}

/** Mana the player's ability costs. */
export function abilityCostOf(player: Player): number {
  return abilityCost[formatOf(player)][player.ability];
}

function abilityCooldownOf(player: Player): number {
  return abilityCooldown[formatOf(player)][player.ability];
}

/** Off cooldown, enough mana for it, and no shot armed already. */
export function isAbilityReady(player: Player): boolean {
  return (
    player.abilityCooldownRemaining <= 0 &&
    player.mana >= abilityCostOf(player) &&
    player.armedShot === null
  );
}

/** Share of the cooldown run down, 0..1. */
export function abilityCharge(player: Player): number {
  return 1 - player.abilityCooldownRemaining / abilityCooldownOf(player);
}

/** A stunned player, one stomping or lying after a dive stays in place and does not hit. */
export function isRooted(player: Player): boolean {
  return player.stunRemaining > 0 || player.stompRemaining > 0 || player.lieRemaining > 0;
}

/** A swing of a player on the shaking court may miss the ball. */
export function isWhiff(player: Player): boolean {
  return player.shakenRemaining > 0 && Math.random() < stomp.whiffChance;
}

/** How fast the game runs: slower in a time slow, which lasts only while the rally does. */
export function timeScale(): number {
  return rallyState.timeSlowRemaining > 0 && matchState.phase === Phase.Rally ? timeSlow.scale : 1;
}

/**
 * How many times faster than usual the player runs: slower tired or frozen, faster in their own
 * time slow.
 */
export function speedScaleOf(player: Player): number {
  const scale = staminaSpeedScale(player) * (player.slowRemaining > 0 ? freeze.speedScale : 1);
  return rallyState.timeSlowCaster === player ? scale / timeScale() : scale;
}

/** How far the player reaches the ball from, m. */
export function reachOf(player: Player): number {
  return player.longArmsRemaining > 0 ? reach * longArms.reachScale : reach;
}

/** Refills mana, runs the timers down; during a rally the players use their ready abilities. */
export function updateAbilities(deltaTime: number): void {
  // The time slow runs out in the game's usual time, not in its own slowed one.
  rallyState.timeSlowRemaining = Math.max(
    0,
    rallyState.timeSlowRemaining - deltaTime / timeScale(),
  );
  for (const team of teams) {
    rallyState.shieldRemaining[team] = Math.max(0, rallyState.shieldRemaining[team] - deltaTime);
  }
  for (const player of matchState.players) {
    player.mana = Math.min(manaSpec.max, player.mana + manaSpec.regenPerSecond * deltaTime);
    player.abilityCooldownRemaining = Math.max(0, player.abilityCooldownRemaining - deltaTime);
    player.stunRemaining = Math.max(0, player.stunRemaining - deltaTime);
    player.shakenRemaining = Math.max(0, player.shakenRemaining - deltaTime);
    player.slowRemaining = Math.max(0, player.slowRemaining - deltaTime);
    player.longArmsRemaining = Math.max(0, player.longArmsRemaining - deltaTime);
    player.berserkRemaining = Math.max(0, player.berserkRemaining - deltaTime);
    player.castRemaining = Math.max(0, player.castRemaining - deltaTime);
    if (player.stompRemaining > 0) {
      player.stompRemaining -= deltaTime;
      if (player.stompRemaining <= 0) {
        player.stompRemaining = 0;
        landStomp(player);
      }
    }
    if (
      matchState.phase === Phase.Rally &&
      isAbilityReady(player) &&
      !isRooted(player) &&
      wantsAbility(player, deltaTime)
    ) {
      useAbility(player);
    }
  }
}

/** The abilities of the rally are gone before the next serve. */
export function resetAbilitiesForPoint(): void {
  rallyState.lastShotAbility = null;
  rallyState.abilityUsers.clear();
  rallyState.decoy = null;
  rallyState.shieldRemaining = [0, 0];
  rallyState.timeSlowRemaining = 0;
  rallyState.timeSlowCaster = null;
}

function wantsAbility(player: Player, deltaTime: number): boolean {
  if (player.controls) {
    return tapped(player.controls.ability);
  }
  return botWantsAbility(player) && Math.random() < botAbilityChance * deltaTime;
}

/**
 * When a bot sees sense in its ability: a shot, a time slow, a shield, long arms or the rage as
 * the ball comes to its team; a stomp, a freeze or a drain as it goes to the opponents; a dash
 * when the ball is far; the anthem when the partner's ability is not ready.
 */
function botWantsAbility(player: Player): boolean {
  const isBallComing = player.team !== rallyState.lastHitTeam;
  const { ability } = player;
  if (ability === Ability.Stomp || ability === Ability.Freeze) {
    return !isBallComing;
  }
  if (ability === Ability.ManaDrain) {
    return (
      !isBallComing &&
      teamPlayers(opponentOf(player.team)).some((opponent) => opponent.mana >= manaDrain.amount)
    );
  }
  if (ability === Ability.Dash) {
    const target = player.chaseTarget;
    return target !== null && distanceFrom(player, target.x, target.y) > dash.botMinDistance;
  }
  if (ability === Ability.Anthem) {
    const partner = partnerOf(player);
    return partner?.armedShot === null && !isAbilityReady(partner);
  }
  return isBallComing;
}

/** What each ability does as it is used. */
const abilityActions: Record<Ability, (player: Player) => void> = {
  [Ability.PowerShot]: armShot,
  [Ability.CurveShot]: armShot,
  [Ability.HeavyShot]: armShot,
  [Ability.FireBall]: armShot,
  [Ability.Decoy]: armShot,
  [Ability.Stomp]: startStomp,
  [Ability.Freeze]: freezeOpponents,
  [Ability.ManaDrain]: drainMana,
  [Ability.TimeSlow]: slowTime,
  [Ability.Dash]: startDash,
  [Ability.Shield]: raiseShield,
  [Ability.LongArms]: growLongArms,
  [Ability.Anthem]: singAnthem,
  [Ability.Berserk]: enrage,
};

function useAbility(player: Player): void {
  player.mana -= abilityCostOf(player);
  player.abilityCooldownRemaining = abilityCooldownOf(player);
  player.castRemaining = castTime;
  shout(player, abilityShouts[player.ability]);
  playSound(SoundName.AbilityUse);
  displayState.impacts.push({
    kind: ImpactKind.Cast,
    x: player.x,
    y: player.y,
    z: 0,
    ability: player.ability,
  });
  abilityActions[player.ability](player);
  // An armed shot acts only when it is hit (see takeShotAbility).
  if (player.armedShot === null) {
    rallyState.abilityUsers.add(player);
  }
}

/** A shot ability waits for the player's next hit. */
function armShot(player: Player): void {
  player.armedShot = player.ability;
}

function startStomp(player: Player): void {
  player.stompRemaining = stomp.windUp;
  player.isCharging = false;
}

function slowTime(player: Player): void {
  rallyState.timeSlowRemaining = timeSlow.time;
  rallyState.timeSlowCaster = player;
  playSound(SoundName.TimeSlow);
}

function raiseShield(player: Player): void {
  rallyState.shieldRemaining[player.team] = shield.time;
  playSound(SoundName.Shield);
}

function growLongArms(player: Player): void {
  player.longArmsRemaining = longArms.time;
}

function enrage(player: Player): void {
  player.berserkRemaining = berserk.time;
}

/** Defense abilities: control breaks them, they stop attacks. */
const defenseAbilities: Ability[] = [
  Ability.Shield,
  Ability.LongArms,
  Ability.Dash,
  Ability.TimeSlow,
];

/** A player about to attack (a shot armed, or in a rage) shrugs off control: a stomp, a freeze. */
function isFocused(player: Player): boolean {
  return player.armedShot !== null || player.berserkRemaining > 0;
}

function landStomp(player: Player): void {
  const opponentTeam = opponentOf(player.team);
  rallyState.shieldRemaining[opponentTeam] = 0;
  if (rallyState.timeSlowCaster?.team === opponentTeam) {
    rallyState.timeSlowRemaining = 0;
  }
  for (const opponent of teamPlayers(opponentTeam)) {
    if (isFocused(opponent)) {
      continue;
    }
    opponent.stunRemaining = stomp.stunTime;
    opponent.shakenRemaining = stomp.stunTime + stomp.shakeTime;
    opponent.isCharging = false;
  }
  displayState.impacts.push({ kind: ImpactKind.Stomp, x: player.x, y: player.y, z: 0 });
  playSound(SoundName.Stomp);
}

function freezeOpponents(player: Player): void {
  for (const opponent of teamPlayers(opponentOf(player.team))) {
    opponent.longArmsRemaining = 0;
    opponent.dashRemaining = 0;
    if (isFocused(opponent)) {
      continue;
    }
    opponent.slowRemaining = freeze.time;
    displayState.impacts.push({ kind: ImpactKind.Freeze, x: opponent.x, y: opponent.y, z: 0 });
  }
  playSound(SoundName.Freeze);
}

function drainMana(player: Player): void {
  for (const opponent of teamPlayers(opponentOf(player.team))) {
    let amount = manaDrain.amount;
    if (defenseAbilities.includes(opponent.ability)) {
      amount *= manaDrain.defenseScale;
    }
    const taken = Math.min(opponent.mana, amount);
    opponent.mana -= taken;
    player.mana = Math.min(manaSpec.max, player.mana + taken);
    displayState.impacts.push({
      kind: ImpactKind.ManaDrain,
      x: opponent.x,
      y: opponent.y,
      z: 1,
      toward: { x: player.x, y: player.y },
    });
  }
  playSound(SoundName.ManaDrain);
}

/**
 * The player shoots toward where they will meet the ball (or toward the ball itself), stopping
 * at the comfortable distance from it: not onto the ball's path.
 */
function startDash(player: Player): void {
  const target = player.chaseTarget ?? ball;
  const deltaX = target.x - player.x;
  // Not into the net: the dash is aimed for the player, it mustn't lose them the point.
  const deltaY = shortOfNet(player.team, target.y) - player.y;
  const distance = Math.hypot(deltaX, deltaY);
  const length = Math.min(dash.distance, distance - sweetSpot);
  if (length <= 0) {
    return;
  }
  const speed = dash.distance / dash.time;
  player.dashRemaining = length / speed;
  player.velocityX = (deltaX / distance) * speed;
  player.velocityY = (deltaY / distance) * speed;
  displayState.impacts.push({ kind: ImpactKind.Dash, x: player.x, y: player.y, z: 0 });
  playSound(SoundName.Dash);
}

function singAnthem(player: Player): void {
  const partner = partnerOf(player);
  if (partner) {
    partner.mana = Math.min(manaSpec.max, partner.mana + anthem.mana);
    partner.abilityCooldownRemaining = 0;
    displayState.impacts.push({ kind: ImpactKind.Anthem, x: partner.x, y: partner.y, z: 0 });
  }
  displayState.impacts.push({ kind: ImpactKind.Anthem, x: player.x, y: player.y, z: 0 });
  displayState.cheerRemaining = Math.max(displayState.cheerRemaining, anthem.cheerTime);
  crowdReactToPoint(anthem.crowdHits);
  playSound(SoundName.Anthem);
}

/**
 * The team's shield lobs back a ball about to bounce a second time on its half, as the team's
 * hit; false — the team has no shield up.
 */
export function saveByShield(team: Team): boolean {
  if (rallyState.shieldRemaining[team] <= 0) {
    return false;
  }
  if (rallyState.lastShotAbility === null) {
    rallyState.shieldRemaining[team] = 0;
  }
  ball.z = shield.liftZ;
  const plan = {
    from: ball,
    team,
    aimX: centerX,
    aimY: netY + forwardOf(team) * shield.depth,
    trajectory: lobSpec,
  };
  launchBall(ball, plan, botPower(plan, shield.depth, 0), 0);
  registerHit(team, false, null);
  displayState.impacts.push({ kind: ImpactKind.ShieldSave, x: ball.x, y: ball.y, z: ball.z });
  playSound(SoundName.ShieldSave);
  return true;
}
