import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { humanControls } from '../../input/controls.js';
import { dive } from '../../config/players.js';
import { closestApproach, isDiveDue, startDive } from './dive.js';
import { makePlayer, updatePlayer } from './players.js';
import { ball, matchState, rallyState } from '../state.js';
import { Phase, type Player, Team, PoseKind } from '../types.js';

const frame = 1 / 60;

/** A human at (5, 12) with a swing under way; the ball flies along x = 5 + `offset` toward it from afar. */
function setup(offset: number, speed = 12): Player {
  const player = makePlayer({
    team: Team.First,
    indexInTeam: 0,
    difficulty: difficulties[0],
    hasPartner: false,
    human: { controls: humanControls, number: 1 },
  });
  player.x = 5;
  player.y = 12;
  player.swingRemaining = 0.2;
  matchState.players = [player];
  matchState.phase = Phase.Rally;
  rallyState.lastHitTeam = Team.Second;
  Object.assign(ball, {
    x: 5 + offset,
    y: 12 - speed * dive.time * 0.9,
    z: 0.5,
    velocityX: 0,
    velocityY: speed,
    velocityZ: 0,
  });
  return player;
}

beforeEach(() => {
  rallyState.returningTeam = Team.First;
});

describe('closestApproach', () => {
  it('finds where a straight flight passes a point, how near and when', () => {
    const approach = closestApproach(
      { x: 5, y: 12 },
      { ...ball, x: 6.5, y: 8, velocityX: 0, velocityY: 10 },
    );
    expect(approach?.distance).toBeCloseTo(1.5);
    expect(approach?.time).toBeCloseTo(0.4);
    expect(approach?.y).toBeCloseTo(12);
  });

  it('is null once the ball has passed, or when it does not fly', () => {
    expect(
      closestApproach({ x: 5, y: 12 }, { ...ball, x: 5, y: 14, velocityX: 0, velocityY: 10 }),
    ).toBeNull();
    expect(closestApproach({ x: 5, y: 12 }, { ...ball, velocityX: 0, velocityY: 0 })).toBeNull();
  });
});

describe('isDiveDue', () => {
  it("a swinging human dives for a ball passing just out of the racket's reach", () => {
    expect(isDiveDue(setup(1.6))).toBe(true);
  });

  it('not for a ball within reach, one beyond a dive, or a high one', () => {
    expect(isDiveDue(setup(0.8))).toBe(false);
    expect(isDiveDue(setup(2.6))).toBe(false);
    setup(1.6);
    ball.z = dive.maxZ + 0.5;
    expect(isDiveDue(matchState.players[0])).toBe(false);
  });

  it('not without a swing, and not while already flying or lying', () => {
    const player = setup(1.6);
    player.swingRemaining = 0;
    expect(isDiveDue(player)).toBe(false);
    player.swingRemaining = 0.2;
    player.pose = {
      kind: PoseKind.Lie,
      remaining: 0.5,
      elapsed: 0,
      direction: { x: 1, y: 0 },
      isKnockedDown: false,
      isOnPartner: false,
    };
    expect(isDiveDue(player)).toBe(false);
  });

  it('a bot dives only if it has it in mind for the point', () => {
    const player = setup(1.6);
    const bot = makePlayer({
      team: Team.First,
      indexInTeam: 0,
      difficulty: difficulties[0],
      hasPartner: false,
    });
    Object.assign(bot, { x: player.x, y: player.y });
    matchState.players = [bot];
    expect(isDiveDue(bot)).toBe(false);
    bot.isDiver = true;
    expect(isDiveDue(bot)).toBe(true);
  });
});

describe('a dive', () => {
  it('flies toward the ball, then the player lies unable to hit, then gets up', () => {
    const player = setup(1.6);
    startDive(player);
    const { pose } = player;
    if (pose.kind !== PoseKind.Dive) {
      throw new Error(`${pose.kind}, not diving`);
    }
    expect(pose.remaining).toBe(dive.time);
    expect(player.velocityX).toBeGreaterThan(0);
    expect(pose.direction.x).toBeGreaterThan(0.5);
    expect(Math.hypot(pose.direction.x, pose.direction.y)).toBeCloseTo(1);
    const startX = player.x;
    for (let time = 0; time < dive.time + frame; time += frame) {
      updatePlayer(player, frame);
    }
    expect(player.x).toBeGreaterThan(startX + 0.5);
    expect(player.pose).toMatchObject({ kind: PoseKind.Lie });
    expect(player.pose.kind === PoseKind.Lie && player.pose.remaining).toBeGreaterThan(
      dive.lieTime - 0.1,
    );
    expect(player.velocityX).toBeGreaterThan(0);
    for (let time = 0; time < dive.lieTime + frame; time += frame) {
      updatePlayer(player, frame);
    }
    expect(player.pose.kind).toBe(PoseKind.Upright);
    expect(player.velocityX).toBe(0);
  });
});
