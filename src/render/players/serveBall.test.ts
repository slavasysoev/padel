import { beforeEach, describe, expect, it } from 'vitest';
import { serve } from '../../config/shots.js';
import { projectToScreen } from '../../gfx/projection.js';
import { buildPlayers } from '../../game/match/roster.js';
import { updateServe, walkToServe, setupServe } from '../../game/shots/serve.js';
import { ball, matchState, rallyState } from '../../game/state.js';
import { GameMode, type Player } from '../../game/types.js';
import { serveBallOf } from './serveBall.js';

const holder = { footX: 100, footY: 200, freeHand: { x: -9, y: -17, depth: -1 } };

function server(): Player {
  if (!rallyState.server) {
    throw new Error('no server');
  }
  return rallyState.server;
}

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.DoublesWithBot, false);
  matchState.points = [0, 0];
});

describe('the ball before the serve', () => {
  it('lies in the free hand on the way to the serve', () => {
    walkToServe();
    expect(serveBallOf(server(), holder)).toMatchObject({ x: 91, y: 183, floorY: 200 });
  });

  it('is behind a hand on the far side of the body, in front of one on the near side', () => {
    setupServe();
    const { y } = server();
    const depthAt = (depth: number): number | undefined =>
      serveBallOf(server(), { ...holder, freeHand: { ...holder.freeHand, depth } }).depth?.y;
    expect(depthAt(-3)).toBeLessThan(y);
    expect(depthAt(3)).toBeGreaterThan(y);
  });

  it('bounces between the hand and the floor while the server waits', () => {
    setupServe();
    ball.z = 0;
    expect(serveBallOf(server(), holder).y).toBeCloseTo(200);
    ball.z = serve.tossAmplitude;
    expect(serveBallOf(server(), holder).y).toBeCloseTo(183);
  });

  it('leaves the hand and comes to where it is struck', () => {
    setupServe();
    rallyState.serveRelease = { power: 0.5, error: 0, elapsed: 0 };
    updateServe(0);
    expect(serveBallOf(server(), holder).x).toBeCloseTo(91);
    expect(serveBallOf(server(), holder).y).toBeCloseTo(183);

    rallyState.serveRelease.elapsed = serve.dropTime + serve.riseTime;
    ball.z = serve.height;
    const [x, y] = projectToScreen(ball.x, ball.y, serve.height);
    expect(serveBallOf(server(), holder).x).toBeCloseTo(x);
    expect(serveBallOf(server(), holder).y).toBeCloseTo(y);
  });
});
