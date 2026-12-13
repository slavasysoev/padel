import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties, weakness } from '../../config/bots.js';
import { centerX } from '../../config/court.js';
import { yFromNet } from '../courtGeometry.js';
import { endPoint } from '../rules/rally.js';
import { registerHit } from '../rules/registerHit.js';
import { PointKind } from '../rules/stats.js';
import { ball, matchState, rallyState } from '../state.js';
import { Ability, Phase, type BotPlayer, type Player, StrokeKind, Team } from '../types.js';
import { makePlayer } from './players.js';
import { slackOf } from './interception.js';
import { chooseShot, type ShotOption } from './shotChoice.js';

let bot: BotPlayer;
let opponent: Player;

beforeEach(() => {
  bot = makePlayer({
    team: Team.Second,
    indexInTeam: 0,
    difficulty: difficulties[2],
    hasPartner: false,
  });
  opponent = makePlayer({
    team: Team.First,
    indexInTeam: 0,
    difficulty: difficulties[2],
    hasPartner: false,
  });
  matchState.players = [bot, opponent];
  matchState.phase = Phase.Rally;
  registerHit(Team.Second, false, bot);
  rallyState.challenges = ['lob'];
});

describe('a weakness', () => {
  it('grows with a ball the player misses', () => {
    rallyState.receiver = opponent;
    endPoint(Team.Second, 'TWO BOUNCES', PointKind.Winner);
    expect(opponent.weaknesses).toEqual({ lob: weakness.learnRate });
  });

  it('grows with a ball they return into the net, off the glass too', () => {
    rallyState.isOffBackGlass = true;
    registerHit(Team.First, false, opponent);
    endPoint(Team.Second, 'NET');
    expect(opponent.weaknesses).toEqual({ lob: weakness.learnRate, glass: weakness.learnRate });
  });

  it('fades once their return gets through', () => {
    opponent.weaknesses.lob = 0.5;
    registerHit(Team.First, false, opponent);
    registerHit(Team.Second, false, bot);
    expect(opponent.weaknesses.lob).toBeCloseTo(0.5 * (1 - weakness.learnRate));
  });

  it('is not learned from a ball hit with an ability', () => {
    rallyState.receiver = opponent;
    rallyState.lastShotAbility = Ability.PowerShot;
    endPoint(Team.Second, 'TWO BOUNCES', PointKind.Winner);
    expect(opponent.weaknesses).toEqual({});
  });

  it('is played to by the bots', () => {
    const drive: ShotOption = {
      stroke: StrokeKind.Drive,
      arc: 0,
      depths: [5.5],
      trait: 'drive',
    };
    const slice: ShotOption = { ...drive, stroke: StrokeKind.Slice, trait: 'slice' };
    const from = { ...ball, x: centerX, y: yFromNet(Team.Second, 7), z: 0.8 };
    Object.assign(opponent, { x: centerX, y: yFromNet(Team.First, 7) });
    const shareOf = (option: ShotOption): number => {
      const rolls = 100;
      const choices = Array.from({ length: rolls }, () =>
        chooseShot(bot, from, [drive, slice], 0.2),
      );
      return choices.filter((choice) => choice.option === option).length / rolls;
    };
    opponent.weaknesses = { drive: 1 };
    const driveShare = shareOf(drive);
    opponent.weaknesses = { slice: 1 };
    expect(driveShare).toBeGreaterThan(shareOf(drive) + 0.3);
  });
});

describe('a player running', () => {
  it('is later for a ball behind them than from a standstill, and sooner for one ahead', () => {
    const behind = { x: centerX - 4, y: opponent.y, z: 1, time: 1, bounces: 1 };
    const ahead = { ...behind, x: centerX + 4 };
    const standing = slackOf(opponent, { ...behind, isIntoOwnGlass: false });
    opponent.velocityX = opponent.skill.speed;
    expect(slackOf(opponent, { ...behind, isIntoOwnGlass: false })).toBeGreaterThan(standing);
    expect(slackOf(opponent, { ...ahead, isIntoOwnGlass: false })).toBeLessThan(standing);
  });
});
