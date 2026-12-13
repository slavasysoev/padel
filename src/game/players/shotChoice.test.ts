import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { centerX } from '../../config/court.js';
import { yFromNet } from '../courtGeometry.js';
import { ball, matchState } from '../state.js';
import { type Ball, type BotPlayer, type Player, StrokeKind, Team } from '../types.js';
import { makePlayer } from './players.js';
import { chooseShot, learnHabit, type ShotOption } from './shotChoice.js';

const drive: ShotOption = {
  stroke: StrokeKind.Drive,
  arc: 0,
  depths: [5.5, 7.8],
  trait: 'drive',
};
const slice: ShotOption = { ...drive, stroke: StrokeKind.Slice, trait: 'slice' };
const lob: ShotOption = { ...drive, stroke: StrokeKind.Lob, depths: [8], trait: 'lob' };
const spread = 0.2;
const rolls = 100;

let bot: BotPlayer;
let opponent: Player;
let from: Ball;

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
  from = { ...ball, x: centerX, y: yFromNet(Team.Second, 7), z: 0.8 };
});

/** How often the bot's choice passes the check. */
function shareOf(
  options: ShotOption[],
  isCounted: (choice: ReturnType<typeof chooseShot>) => boolean,
): number {
  let count = 0;
  for (let roll = 0; roll < rolls; roll++) {
    count += isCounted(chooseShot(bot, from, options, spread)) ? 1 : 0;
  }
  return count / rolls;
}

describe('the shot a bot chooses', () => {
  it('goes away from the opponent', () => {
    Object.assign(opponent, { x: 1.5, y: yFromNet(Team.First, 6) });
    expect(shareOf([drive], ({ plan }) => plan.aimX > centerX)).toBeGreaterThan(0.8);
  });

  it('is a lob more often over a pair at the net than to one at the back', () => {
    const partner = makePlayer({
      team: Team.First,
      indexInTeam: 1,
      difficulty: difficulties[2],
      hasPartner: true,
    });
    matchState.players.push(partner);
    const lobShare = (netDistance: number): number => {
      const y = yFromNet(Team.First, netDistance);
      Object.assign(opponent, { x: 2.5, y });
      Object.assign(partner, { x: 7.5, y });
      return shareOf([drive, lob], ({ option }) => option === lob);
    };
    const atNet = lobShare(3);
    const atBack = lobShare(8);
    expect(atNet).toBeGreaterThan(atBack);
  });

  it('is seldom the one it has kept playing', () => {
    Object.assign(opponent, { x: centerX, y: yFromNet(Team.First, 7) });
    const driveShare = (): number => shareOf([drive, slice], ({ option }) => option === drive);
    const before = driveShare();
    for (let hit = 0; hit < 10; hit++) {
      learnHabit(bot, drive, [drive, slice]);
    }
    expect(driveShare()).toBeLessThan(Math.max(before, 0.1));
  });
});
