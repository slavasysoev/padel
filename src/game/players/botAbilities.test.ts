import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { centerX } from '../../config/court.js';
import { yFromNet } from '../courtGeometry.js';
import { buildPlayers } from '../match/roster.js';
import { matchState, rallyState, teamPlayers, courtEffects } from '../state.js';
import { Ability, GameMode, Phase, type Player, Team } from '../types.js';
import { botWantsAbility, updateBotAbilities } from './botAbilities.js';

let bot: Player;
let partner: Player;
let opponent: Player;

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.DoublesWithBot, true);
  [bot, partner] = teamPlayers(Team.First);
  [opponent] = teamPlayers(Team.Second);
  for (const player of matchState.players) {
    Object.assign(player, { x: centerX, y: yFromNet(player.team, 7) });
    player.skill.speed = 4;
  }
  Object.assign(courtEffects, { shieldRemaining: [0, 0], timeSlowRemaining: 0 });
});

/** The ball comes to the receiver, `distance` m aside of them in `time` s. */
function sendTo(receiver: Player, distance: number, time: number): void {
  rallyState.lastHitTeam = receiver.team === Team.First ? Team.Second : Team.First;
  rallyState.receiver = receiver;
  const { x, y } = receiver;
  const target = { x: x + distance, y, z: 1, time, bounces: 1, isIntoOwnGlass: false };
  receiver.chaseTarget = target;
}

function wants(ability: Ability): boolean {
  return botWantsAbility(bot, ability);
}

describe('a bot uses', () => {
  it.each([Ability.Shield, Ability.TimeSlow, Ability.Dash, Ability.LongArms, Ability.Bubble])(
    '%s only for a ball it would miss',
    (ability) => {
      sendTo(bot, 1, 1);
      expect(wants(ability)).toBe(false);
      sendTo(bot, 3, 0.6);
      expect(wants(ability)).toBe(true);
    },
  );

  it('a shield for its partner too, but not the long arms', () => {
    sendTo(partner, 3, 0.6);
    expect(wants(Ability.Shield)).toBe(true);
    expect(wants(Ability.LongArms)).toBe(false);
  });

  it('a second wind only for a ball it saves', () => {
    sendTo(bot, 1, 1);
    expect(wants(Ability.SecondWind)).toBe(false);
    sendTo(bot, 4.5, 1);
    expect(wants(Ability.SecondWind)).toBe(true);
    sendTo(bot, 12, 1);
    expect(wants(Ability.SecondWind)).toBe(false);
  });

  it('an attack only for its own ball it is in time for', () => {
    sendTo(bot, 1, 1);
    expect(wants(Ability.PowerShot)).toBe(true);
    sendTo(bot, 3, 0.6);
    expect(wants(Ability.PowerShot)).toBe(false);
    sendTo(partner, 1, 1);
    expect(wants(Ability.PowerShot)).toBe(false);
  });

  it('a heavy shot only when the opponents are back', () => {
    sendTo(bot, 1, 1);
    expect(wants(Ability.HeavyShot)).toBe(true);
    opponent.y = yFromNet(Team.Second, 3);
    expect(wants(Ability.HeavyShot)).toBe(false);
  });

  it('a stomp only if it makes the opponent miss', () => {
    sendTo(opponent, 1, 1);
    expect(wants(Ability.Stomp)).toBe(false);
    sendTo(opponent, 3.5, 1);
    expect(wants(Ability.Stomp)).toBe(true);
  });

  it.each([Ability.Freeze, Ability.Stomp])('no %s on an opponent about to attack', (ability) => {
    sendTo(opponent, 3.5, 1);
    expect(wants(ability)).toBe(true);
    opponent.armedShot = Ability.PowerShot;
    expect(wants(ability)).toBe(false);
  });

  it('a gust only if it makes the opponent miss', () => {
    sendTo(opponent, 1, 2);
    expect(wants(Ability.Gust)).toBe(false);
    sendTo(opponent, 3.5, 1);
    expect(wants(Ability.Gust)).toBe(true);
  });

  it('a silence only while an opponent has something to silence', () => {
    for (const { abilities } of teamPlayers(Team.Second)) {
      abilities.forEach((slot) => (slot.cooldownRemaining = 5));
    }
    expect(wants(Ability.Silence)).toBe(false);
    opponent.armedShot = Ability.PowerShot;
    expect(wants(Ability.Silence)).toBe(true);
  });

  it('a stomp to shatter a shield', () => {
    sendTo(opponent, 1, 1);
    courtEffects.shieldRemaining[Team.Second] = 1;
    expect(wants(Ability.Stomp)).toBe(true);
  });
});

describe('a bot with an ability that makes sense', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Whether the bot uses it within a frame of 0.1 s, the dice rolled being 0.5. */
  function isUsed(ability: Ability): boolean {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    matchState.phase = Phase.Rally;
    for (const player of matchState.players) {
      player.abilities = [];
    }
    const slot = { ability, cooldownRemaining: 0 };
    Object.assign(bot, { mana: 100, abilities: [slot] });
    updateBotAbilities(0.1);
    return slot.cooldownRemaining > 0;
  }

  it('saves a ball with it soon', () => {
    sendTo(bot, 3, 0.6);
    expect(isUsed(Ability.Dash)).toBe(true);
  });

  it('is in no hurry to attack', () => {
    sendTo(bot, 1, 1);
    expect(isUsed(Ability.PowerShot)).toBe(false);
  });
});
