// Super abilities: each player has one of each kind for the match (see loadout.ts). The shot ones
// are armed for the next hit (see shotAbilities.ts); the rest act at once. A human uses theirs by
// keys, a bot when it makes sense.
import { cueCheer, cueSound } from '../sounds.js';
import {
  abilityCooldown,
  abilityCost,
  anthem,
  berserk,
  bubble,
  castTime,
  dash,
  freeze,
  gust,
  longArms,
  manaDrain,
  manaSpec,
  secondWind,
  shield,
  silence,
  stomp,
  timeSlow,
} from '../../config/abilities.js';
import { centerX, netY } from '../../config/court.js';
import { reach, sweetSpot } from '../../config/players.js';
import { lobSpec } from '../../config/shots.js';
import { SoundName } from '../../config/sounds.js';
import { tapped } from '../../input/keyboard.js';
import { directionTo } from '../../utils/geometry.js';
import { forwardOf, opponentOf, teams } from '../geometry.js';
import { staminaSpeedScale } from '../players/stamina.js';
import { partnerOf, shortOfNet } from '../players/players.js';
import { botPower, launchBall } from '../ball/power.js';
import { registerHit, shout } from '../rules/rally.js';
import { ball, displayState, matchState, rallyState, teamPlayers, courtEffects } from '../state.js';
import { isOfKind } from './loadout.js';
import {
  Ability,
  type AbilityEffects,
  AbilityKind,
  type AbilitySlot,
  GameEventKind,
  Phase,
  type Player,
  type Team,
} from '../types.js';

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
  [Ability.Bubble]: 'BUBBLE!',
  [Ability.SecondWind]: 'RUN!',
  [Ability.Silence]: 'HUSH!',
  [Ability.Gust]: 'GUST!',
};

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

/** The effects that simply run out; a stomp lands as it does, a dash ends with the run (see players.ts). */
const fadingEffects = [
  'stunRemaining',
  'shakenRemaining',
  'slowRemaining',
  'secondWindRemaining',
  'longArmsRemaining',
  'berserkRemaining',
  'castRemaining',
] as const satisfies readonly (keyof AbilityEffects)[];

/** The prices of the player's game: singles or doubles. */
function formatOf(player: Player): 'singles' | 'doubles' {
  return partnerOf(player) ? 'doubles' : 'singles';
}

/** Mana the ability costs the player. */
function abilityCostOf(player: Player, ability: Ability): number {
  return abilityCost[formatOf(player)][ability];
}

function abilityCooldownOf(player: Player, ability: Ability): number {
  return abilityCooldown[formatOf(player)][ability];
}

export function hasManaFor(player: Player, ability: Ability): boolean {
  return player.mana >= abilityCostOf(player, ability);
}

/** The abilities wait until the serve is returned: an armed shot is kept for the hit after it. */
export function areAbilitiesHeld(): boolean {
  return rallyState.isServe;
}

/**
 * Off cooldown, enough mana for it, not held; an attack also waits for the shot armed already to
 * be hit.
 */
export function isAbilityReady(
  player: Player,
  { ability, cooldownRemaining }: AbilitySlot,
): boolean {
  const isWaiting = player.armedShot !== null && isOfKind(ability, AbilityKind.Attack);
  return cooldownRemaining <= 0 && hasManaFor(player, ability) && !isWaiting && !areAbilitiesHeld();
}

/** Share of the cooldown left, 0..1; a silence may make it longer than the ability's own. */
export function cooldownShare(player: Player, { ability, cooldownRemaining }: AbilitySlot): number {
  return Math.min(1, cooldownRemaining / abilityCooldownOf(player, ability));
}

/** A stunned player, one stomping or lying after a dive stays in place and does not hit. */
export function isRooted(player: Player): boolean {
  return (
    player.effects.stunRemaining > 0 || player.effects.stompRemaining > 0 || player.lieRemaining > 0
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

/** Refills mana, runs the timers down; during a rally the players use their ready abilities. */
export function updateAbilities(deltaTime: number): void {
  // The time slow runs out in the game's usual time, not in its own slowed one.
  courtEffects.timeSlowRemaining = Math.max(
    0,
    courtEffects.timeSlowRemaining - deltaTime / timeScale(),
  );
  for (const team of teams) {
    courtEffects.shieldRemaining[team] = Math.max(
      0,
      courtEffects.shieldRemaining[team] - deltaTime,
    );
  }
  for (const player of matchState.players) {
    player.mana = Math.min(manaSpec.max, player.mana + manaSpec.regenPerSecond * deltaTime);
    for (const slot of player.abilities) {
      slot.cooldownRemaining = Math.max(0, slot.cooldownRemaining - deltaTime);
    }
    player.silenceRemaining = Math.max(0, player.silenceRemaining - deltaTime);
    const { effects } = player;
    for (const effect of fadingEffects) {
      effects[effect] = Math.max(0, effects[effect] - deltaTime);
    }
    if (player.effects.stompRemaining > 0) {
      player.effects.stompRemaining -= deltaTime;
      if (player.effects.stompRemaining <= 0) {
        player.effects.stompRemaining = 0;
        landStomp(player);
      }
    }
    const { controls } = player;
    if (matchState.phase === Phase.Rally && controls && !isRooted(player)) {
      const slot = player.abilities.find(
        (candidate, index) =>
          tapped(controls.abilities[index]) && isAbilityReady(player, candidate),
      );
      if (slot) {
        useAbility(player, slot);
      }
    }
  }
}

/** The abilities of the rally are gone before the next serve. */
export function resetAbilitiesForPoint(): void {
  rallyState.lastShotAbility = null;
  rallyState.abilitiesUsed.clear();
  courtEffects.decoy = null;
  courtEffects.shieldRemaining = [0, 0];
  courtEffects.timeSlowRemaining = 0;
  courtEffects.timeSlowCaster = null;
  ball.pace = 1;
}

/** What each ability does as it is used. */
const abilityActions: Record<Ability, (player: Player, ability: Ability) => void> = {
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
  [Ability.Bubble]: blowBubble,
  [Ability.SecondWind]: catchSecondWind,
  [Ability.Silence]: silenceOpponents,
  [Ability.Gust]: blowOpponentsAway,
};

export function useAbility(player: Player, slot: AbilitySlot): void {
  const { ability } = slot;
  player.mana -= abilityCostOf(player, ability);
  slot.cooldownRemaining = abilityCooldownOf(player, ability);
  player.effects.castRemaining = castTime;
  player.effects.castAbility = ability;
  shout(player, abilityShouts[ability]);
  cueSound(SoundName.AbilityUse);
  displayState.events.push({
    kind: GameEventKind.Cast,
    x: player.x,
    y: player.y,
    z: 0,
    ability,
  });
  abilityActions[ability](player, ability);
  // An armed shot acts only when it is hit (see takeShotAbility).
  if (player.armedShot !== ability) {
    markAbilityUsed(player, ability);
  }
}

/** The player's ability has acted in this rally. */
export function markAbilityUsed(player: Player, ability: Ability): void {
  const used = rallyState.abilitiesUsed.get(player) ?? new Set();
  rallyState.abilitiesUsed.set(player, used.add(ability));
}

/** A shot ability waits for the player's next hit. */
function armShot(player: Player, ability: Ability): void {
  player.armedShot = ability;
}

function startStomp(player: Player): void {
  player.effects.stompRemaining = stomp.windUp;
  player.isCharging = false;
}

function slowTime(player: Player): void {
  courtEffects.timeSlowRemaining = timeSlow.time;
  courtEffects.timeSlowCaster = player;
  cueSound(SoundName.TimeSlow);
}

function raiseShield(player: Player): void {
  courtEffects.shieldRemaining[player.team] = shield.time;
  cueSound(SoundName.Shield);
}

function growLongArms(player: Player): void {
  player.effects.longArmsRemaining = longArms.time;
}

function enrage(player: Player): void {
  player.effects.berserkRemaining = berserk.time;
}

function blowBubble(): void {
  ball.pace = bubble.pace;
  cueSound(SoundName.Bubble);
}

function catchSecondWind(player: Player): void {
  player.stamina = 1;
  player.effects.slowRemaining = 0;
  player.effects.shakenRemaining = 0;
  player.effects.secondWindRemaining = secondWind.time;
}

/** A player about to attack (a shot armed, or in a rage) shrugs off control: a stomp, a freeze. */
export function isFocused(player: Player): boolean {
  return player.armedShot !== null || player.effects.berserkRemaining > 0;
}

function landStomp(player: Player): void {
  const opponentTeam = opponentOf(player.team);
  courtEffects.shieldRemaining[opponentTeam] = 0;
  if (courtEffects.timeSlowCaster?.team === opponentTeam) {
    courtEffects.timeSlowRemaining = 0;
  }
  for (const opponent of teamPlayers(opponentTeam)) {
    if (isFocused(opponent)) {
      continue;
    }
    opponent.effects.stunRemaining = stomp.stunTime;
    opponent.effects.shakenRemaining = stomp.stunTime + stomp.shakeTime;
    opponent.isCharging = false;
  }
  displayState.events.push({ kind: GameEventKind.Stomp, x: player.x, y: player.y, z: 0 });
  cueSound(SoundName.Stomp);
}

function freezeOpponents(player: Player): void {
  for (const opponent of teamPlayers(opponentOf(player.team))) {
    opponent.effects.longArmsRemaining = 0;
    opponent.effects.dashRemaining = 0;
    if (isFocused(opponent)) {
      continue;
    }
    opponent.effects.slowRemaining = freeze.time;
    displayState.events.push({ kind: GameEventKind.Freeze, x: opponent.x, y: opponent.y, z: 0 });
  }
  cueSound(SoundName.Freeze);
}

/**
 * The only control that stops an attack about to come; a stomp not landed yet is stopped too.
 * What has acted already plays out.
 */
function silenceOpponents(player: Player): void {
  for (const opponent of teamPlayers(opponentOf(player.team))) {
    opponent.armedShot = null;
    opponent.effects.berserkRemaining = 0;
    opponent.effects.stompRemaining = 0;
    opponent.silenceRemaining = silence.time;
    for (const slot of opponent.abilities) {
      slot.cooldownRemaining = Math.max(slot.cooldownRemaining, silence.time);
    }
    showCastOn(opponent, Ability.Silence);
  }
  cueSound(SoundName.Silence);
}

/** Away from where they would meet the ball, but not into the net. */
function blowOpponentsAway(player: Player): void {
  for (const opponent of teamPlayers(opponentOf(player.team))) {
    if (isFocused(opponent)) {
      continue;
    }
    const away = directionTo(opponent.chaseTarget ?? ball, opponent);
    const landingY = shortOfNet(opponent.team, opponent.y + away.y * gust.distance);
    opponent.effects.dashRemaining = gust.time;
    opponent.velocityX = (away.x * gust.distance) / gust.time;
    opponent.velocityY = (landingY - opponent.y) / gust.time;
    showCastOn(opponent, Ability.Gust);
  }
  cueSound(SoundName.Gust);
}

/** The ability's flash and sparks on a player it is used against. */
function showCastOn({ x, y }: Player, ability: Ability): void {
  displayState.events.push({ kind: GameEventKind.Cast, x, y, z: 0, ability });
}

function drainMana(player: Player): void {
  for (const opponent of teamPlayers(opponentOf(player.team))) {
    const isDefenseCharged = opponent.abilities.some(
      ({ ability, cooldownRemaining }) =>
        cooldownRemaining <= 0 && isOfKind(ability, AbilityKind.Defense),
    );
    const amount = manaDrain.amount * (isDefenseCharged ? manaDrain.defenseScale : 1);
    const taken = Math.min(opponent.mana, amount);
    opponent.mana -= taken;
    player.mana = Math.min(manaSpec.max, player.mana + taken);
    displayState.events.push({
      kind: GameEventKind.ManaDrain,
      x: opponent.x,
      y: opponent.y,
      z: 1,
      toward: { x: player.x, y: player.y },
    });
  }
  cueSound(SoundName.ManaDrain);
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
  player.effects.dashRemaining = length / speed;
  player.velocityX = (deltaX / distance) * speed;
  player.velocityY = (deltaY / distance) * speed;
  displayState.events.push({ kind: GameEventKind.Dash, x: player.x, y: player.y, z: 0 });
  cueSound(SoundName.Dash);
}

function singAnthem(player: Player): void {
  const partner = partnerOf(player);
  if (partner) {
    partner.mana = Math.min(manaSpec.max, partner.mana + anthem.mana);
    // A silence on the partner holds.
    for (const slot of partner.abilities) {
      slot.cooldownRemaining = partner.silenceRemaining;
    }
    displayState.events.push({ kind: GameEventKind.Anthem, x: partner.x, y: partner.y, z: 0 });
  }
  displayState.events.push({ kind: GameEventKind.Anthem, x: player.x, y: player.y, z: 0 });
  displayState.cheerRemaining = Math.max(displayState.cheerRemaining, anthem.cheerTime);
  cueCheer(anthem.crowdHits);
  cueSound(SoundName.Anthem);
}

/**
 * The team's shield lobs back a ball about to bounce a second time on its half, as the team's
 * hit; false — the team has no shield up.
 */
export function saveByShield(team: Team): boolean {
  if (courtEffects.shieldRemaining[team] <= 0) {
    return false;
  }
  if (rallyState.lastShotAbility === null) {
    courtEffects.shieldRemaining[team] = 0;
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
  displayState.events.push({ kind: GameEventKind.ShieldSave, x: ball.x, y: ball.y, z: ball.z });
  cueSound(SoundName.ShieldSave);
  return true;
}
