import { describe, expect, it } from 'vitest';
import {
  BotStyle,
  botBehavior,
  botTraits,
  difficulties,
  opponentStyles,
} from '../../config/bots.js';
import { centerX } from '../../config/court.js';
import { plannedStyleOf } from './bots.js';
import { yFromBaseline, yFromNet, isFlyingIntoOwnGlass } from '../courtGeometry.js';
import { makePlayer } from './players.js';
import { buildPlayers } from '../match/roster.js';
import { botOverheadStyle } from './botShots.js';
import { matchState } from '../state.js';
import { GameMode, SwingStyle, Team, isHuman } from '../types.js';

function botWith(style: BotStyle) {
  return makePlayer({
    team: Team.Second,
    indexInTeam: 0,
    difficulty: difficulties[1],
    hasPartner: false,
    botStyle: style,
  });
}

function overheadShares(style: BotStyle): Map<string, number> {
  const counts = new Map<string, number>();
  const rolls = 50;
  const bot = botWith(style);
  matchState.players = [
    bot,
    makePlayer({
      team: Team.First,
      indexInTeam: 0,
      difficulty: difficulties[1],
      hasPartner: false,
    }),
  ];
  for (let roll = 0; roll < rolls; roll++) {
    const at = { x: centerX, y: yFromNet(Team.Second, 5), z: 1.4 };
    const stroke = botOverheadStyle(bot, at);
    counts.set(stroke, (counts.get(stroke) ?? 0) + 1 / rolls);
  }
  return counts;
}

describe('bot styles', () => {
  it('the smasher smashes more than the wall, which plays the bandeja', () => {
    const smasher = overheadShares(BotStyle.Smasher);
    const wall = overheadShares(BotStyle.Wall);
    expect(smasher.get(SwingStyle.Smash) ?? 0).toBeGreaterThan(wall.get(SwingStyle.Smash) ?? 0);
    expect(wall.get(SwingStyle.Bandeja) ?? 0).toBeGreaterThan(smasher.get(SwingStyle.Bandeja) ?? 0);
  });

  it('every opponent style has its own traits', () => {
    for (const style of opponentStyles) {
      expect(botTraits[style]).not.toEqual(botTraits[BotStyle.Balanced]);
    }
  });

  it('the opponents have each their own style, the partner has none', () => {
    const bots = buildPlayers(GameMode.DoublesWithBot, false).filter((player) => !isHuman(player));
    const opponents = bots.filter((player) => player.team === Team.Second);
    expect(opponentStyles).toContain(opponents[0].botStyle);
    expect(opponentStyles).toContain(opponents[1].botStyle);
    expect(opponents[1].botStyle).not.toBe(opponents[0].botStyle);
    expect(
      bots.filter((player) => player.team === Team.First).map((player) => player.botStyle),
    ).toEqual([BotStyle.Balanced]);
  });
});

describe('the stroke a bot plans', () => {
  const high = { x: 5, y: 5, z: 1.5, time: 1, bounces: 0, isIntoOwnGlass: false };

  it('is kept while it suits the ball', () => {
    const bot = botWith(BotStyle.Balanced);
    bot.plannedStyle = SwingStyle.Rulo;
    expect(plannedStyleOf(bot, high)).toBe(SwingStyle.Rulo);
  });

  it('is picked anew for a ball it no longer suits', () => {
    const bot = botWith(BotStyle.Balanced);
    bot.plannedStyle = SwingStyle.Rulo;
    expect(plannedStyleOf(bot, { ...high, z: 1, bounces: 1 })).toBe(SwingStyle.Ground);
  });
});

describe('isFlyingIntoOwnGlass', () => {
  const baseline = yFromBaseline(Team.First, 0);

  it('is a ball flying back into the own glass close to it', () => {
    expect(isFlyingIntoOwnGlass({ y: baseline, velocityY: 1 }, Team.First)).toBe(true);
  });

  it('is not a ball flying away from the glass or far from it', () => {
    expect(isFlyingIntoOwnGlass({ y: baseline, velocityY: -1 }, Team.First)).toBe(false);
    const far = baseline + 2 * botBehavior.contraparedWallDistance;
    expect(isFlyingIntoOwnGlass({ y: far, velocityY: 1 }, Team.First)).toBe(false);
  });
});
