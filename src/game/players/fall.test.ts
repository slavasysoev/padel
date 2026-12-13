import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { courtLength, courtWidth, netY } from '../../config/court.js';
import { dive, netMargin, wallMargin } from '../../config/players.js';
import { humanControls } from '../../input/controls.js';
import { fullTurn } from '../../utils/math.js';
import { bodyOf, lyingOf, isDown, type DownPlayer } from './fall.js';
import { makePlayer, updatePlayer } from './players.js';
import { matchState } from '../state.js';
import { Phase, Team, PoseKind } from '../types.js';

const frame = 1 / 60;

/** A near player dived from (x, y) toward `angle`, the dive and the slide over. */
function fallen(x: number, y: number, angle: number): DownPlayer {
  const player = makePlayer({
    team: Team.First,
    indexInTeam: 0,
    difficulty: difficulties[0],
    hasPartner: false,
    human: { controls: humanControls, number: 1 },
  });
  const way = { x: Math.sin(angle), y: -Math.cos(angle) };
  const speed = dive.distance / dive.time;
  Object.assign(player, { x, y, velocityX: way.x * speed, velocityY: way.y * speed });
  player.pose = { kind: PoseKind.Dive, remaining: dive.time, direction: way };
  matchState.players = [player];
  for (let time = 0; time < dive.time + dive.lieTime / 2; time += frame) {
    updatePlayer(player, frame);
  }
  if (!isDown(player)) {
    throw new Error('up already');
  }
  return player;
}

beforeEach(() => {
  matchState.phase = Phase.PointOver;
});

describe('a fallen body', () => {
  it('lies the way it fell with room around', () => {
    const { way, offWall } = lyingOf(fallen(5, 15, fullTurn / 4));
    expect(way.x).toBeCloseTo(1);
    expect(offWall).toBeNull();
  });

  it('passes through neither the walls nor the net, wherever and whichever way it fell', () => {
    // Away from the opening of the side walls, where a body may lie through it.
    for (const x of [wallMargin, 1, 5, courtWidth - 1, courtWidth - wallMargin]) {
      for (const y of [13.5, 16, courtLength - 1, courtLength - wallMargin]) {
        for (let step = 0; step < 48; step++) {
          const { from, to } = bodyOf(fallen(x, y, (step * fullTurn) / 48));
          for (const end of [from, to]) {
            expect(end.x).toBeGreaterThan(0);
            expect(end.x).toBeLessThan(courtWidth);
            expect(end.y).toBeGreaterThan(netY);
            expect(end.y).toBeLessThan(courtLength);
          }
        }
      }
    }
  });

  it('lies along the net, not into it', () => {
    const { way, offWall } = lyingOf(fallen(5, netY + netMargin + 1.3, 0));
    expect(Math.abs(way.x)).toBeGreaterThan(0.9);
    expect(offWall).toBeNull();
  });

  it('lies along a wall met at an angle', () => {
    const { way, offWall } = lyingOf(fallen(courtWidth - 1, 15, (fullTurn * 3) / 8));
    expect(way.x).toBeCloseTo(0);
    expect(way.y).toBeCloseTo(1);
    expect(offWall).toBeNull();
  });

  it('sits down against a wall met head-on', () => {
    expect(lyingOf(fallen(courtWidth - 1, 15, fullTurn / 4)).offWall).toEqual({ x: -1, y: 0 });
    const atGlass = lyingOf(fallen(5, courtLength - 1, fullTurn / 2));
    expect(atGlass.offWall?.y).toBe(-1);
  });
});
