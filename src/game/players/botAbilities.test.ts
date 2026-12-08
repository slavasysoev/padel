import { beforeEach, describe, expect, it } from 'vitest';
import { centerX } from '../../config/court.js';
import { yFromNet } from '../geometry.js';
import { buildPlayers } from '../match/roster.js';
import { matchState, rallyState, teamPlayers } from '../state.js';
import { Ability, GameMode, type Player, Team } from '../types.js';
import { botWantsAbility } from './botAbilities.js';

let bot: Player;
let partner: Player;
let opponent: Player;

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.DoublesWithBot, true);
  [bot, partner] = teamPlayers(Team.First);
  [opponent] = teamPlayers(Team.Second);
  for (const player of matchState.players) {
    Object.assign(player, { x: centerX, y: yFromNet(player.team, 7), speed: 4 });
  }
  Object.assign(rallyState, { shieldRemaining: [0, 0], timeSlowRemaining: 0 });
});

/** The ball comes to the receiver, `distance` m aside of them in `time` s. */
function sendTo(receiver: Player, distance: number, time: number): void {
  rallyState.lastHitTeam = receiver.team === Team.First ? Team.Second : Team.First;
  rallyState.receiver = receiver;
  const { x, y } = receiver;
  const target = { x: x + distance, y, z: 1, time, bounces: 1, isContraparedBall: false };
  receiver.chaseTarget = target;
}

function wants(ability: Ability): boolean {
  bot.ability = ability;
  return botWantsAbility(bot);
}

describe('a bot uses', () => {
  it.each([Ability.Shield, Ability.TimeSlow, Ability.Dash, Ability.LongArms])(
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

  it('a stomp to shatter a shield', () => {
    sendTo(opponent, 1, 1);
    rallyState.shieldRemaining[Team.Second] = 1;
    expect(wants(Ability.Stomp)).toBe(true);
  });
});
