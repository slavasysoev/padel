import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties, weakness } from '../../config/bots.js';
import { centerX } from '../../config/court.js';
import { yFromNet } from '../geometry.js';
import { endPoint, registerHit } from '../rules/rally.js';
import { PointKind } from '../rules/stats.js';
import { ball, matchState, rallyState } from '../state.js';
import { Ability, Phase, type Player, Team } from '../types.js';
import { makePlayer } from './players.js';
import { slackOf } from './interception.js';
import { chooseShot, type ShotOption } from './shotChoice.js';

let bot: Player;
let opponent: Player;

beforeEach(() => {
  bot = makePlayer(Team.Second, 0, null, 0, difficulties[2], false);
  opponent = makePlayer(Team.First, 0, null, 0, difficulties[2], false);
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
      isLob: false,
      arc: 0,
      isSlice: false,
      depths: [5.5],
      trait: 'drive',
    };
    const slice: ShotOption = { ...drive, isSlice: true, trait: 'slice' };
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
    const standing = slackOf(opponent, { ...behind, isContraparedBall: false });
    opponent.velocityX = opponent.speed;
    expect(slackOf(opponent, { ...behind, isContraparedBall: false })).toBeGreaterThan(standing);
    expect(slackOf(opponent, { ...ahead, isContraparedBall: false })).toBeLessThan(standing);
  });
});
