import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BotStyle,
  botBehavior,
  botTraits,
  difficulties,
  opponentStyles,
} from '../../config/bots.js';
import { isFlyingIntoOwnGlass, plannedStyleOf } from './bots.js';
import { yFromBaseline } from '../geometry.js';
import { makePlayer } from './players.js';
import { buildPlayers } from '../match/roster.js';
import { botOverheadStyle } from '../shots/shots.js';
import { GameMode, SwingStyle, Team } from '../types.js';

afterEach(() => {
  vi.restoreAllMocks();
});

function botWith(style: BotStyle) {
  return makePlayer(Team.Second, 0, null, 0, difficulties[1], false, style);
}

function overheadShares(style: BotStyle): Map<string, number> {
  const counts = new Map<string, number>();
  const rolls = 1000;
  for (let roll = 0; roll < rolls; roll++) {
    vi.spyOn(Math, 'random').mockReturnValue((roll + 0.5) / rolls);
    const stroke = botOverheadStyle(botWith(style), yFromBaseline(Team.Second, 0));
    counts.set(stroke, (counts.get(stroke) ?? 0) + 1 / rolls);
  }
  return counts;
}

describe('bot styles', () => {
  it('a balanced bot picks overhead strokes with the base chances', () => {
    const shares = overheadShares(BotStyle.Balanced);
    expect(shares.get(SwingStyle.Bandeja)).toBeCloseTo(0.35, 1);
    expect(shares.get(SwingStyle.Smash)).toBeCloseTo(0.3, 1);
  });

  it('the smasher smashes more than the wall, which plays the bandeja', () => {
    const smasher = overheadShares(BotStyle.Smasher);
    const wall = overheadShares(BotStyle.Wall);
    expect(smasher.get(SwingStyle.Smash)).toBeGreaterThan(wall.get(SwingStyle.Smash) ?? 0);
    expect(wall.get(SwingStyle.Bandeja)).toBeGreaterThan(smasher.get(SwingStyle.Bandeja) ?? 0);
  });

  it('every opponent style has its own traits', () => {
    for (const style of opponentStyles) {
      expect(botTraits[style]).not.toEqual(botTraits[BotStyle.Balanced]);
    }
  });

  it('the opponents share one style in a match, the partner and the human have none', () => {
    const players = buildPlayers(GameMode.DoublesWithBot, false);
    const opponents = players.filter((player) => player.team === Team.Second);
    expect(opponentStyles).toContain(opponents[0].botStyle);
    expect(opponents[1].botStyle).toBe(opponents[0].botStyle);
    expect(
      players.filter((player) => player.team === Team.First).map((player) => player.botStyle),
    ).toEqual([BotStyle.Balanced, BotStyle.Balanced]);
  });
});

describe('the stroke a bot plans', () => {
  const high = { x: 5, y: 5, z: 1.5, time: 1, bounces: 0, isContraparedBall: false };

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
