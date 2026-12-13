import { beforeEach, describe, expect, it } from 'vitest';
import { centerX, courtWidth, netY, serviceDistance } from '../../config/court.js';
import { inServiceBox, judgeBallEvent, type RallySituation } from './judge.js';
import { serveState } from '../state.js';
import { CourtWall, PhysicsEventType, type Ball, type PhysicsEvent, Team } from '../types.js';

function ballAt(x: number, y: number): Ball {
  return {
    x,
    y,
    z: 0,
    velocityX: 0,
    velocityY: 0,
    velocityZ: 0,
    spin: 0,
    weight: 1,
    kick: 0,
    isOut: false,
    gravityScale: 1,
    pace: 1,
  };
}

function situation(overrides: Partial<RallySituation> = {}): RallySituation {
  return { lastHitTeam: Team.First, bounces: 1, isServe: false, isNetTouched: false, ...overrides };
}

function event(type: PhysicsEventType, courtHalf: Team, isMesh = false): PhysicsEvent {
  if (type === PhysicsEventType.Wall) {
    return { type, courtHalf, wallHit: { wall: CourtWall.Far, impactSpeed: 5 }, isMesh };
  }
  if (type === PhysicsEventType.Net) {
    return { type, courtHalf, netImpactSpeed: 5, netDirection: 1 };
  }
  return { type, courtHalf };
}

// The first team hits from the bottom half (y > netY) into the second team's half (y < netY).
const opponentHalfY = netY - 3;
const ownHalfY = netY + 3;

beforeEach(() => {
  serveState.serveBox = { minX: 0, maxX: centerX };
});

describe('inServiceBox', () => {
  it('accepts a ball inside the box', () => {
    expect(inServiceBox(ballAt(2, netY - 3))).toBe(true);
  });

  it('accepts a ball on the lines within tolerance', () => {
    expect(inServiceBox(ballAt(centerX + 0.04, netY - serviceDistance - 0.04))).toBe(true);
  });

  it('rejects a ball in the other box', () => {
    expect(inServiceBox(ballAt(centerX + 1, netY - 3))).toBe(false);
  });

  it('rejects a ball behind the service line', () => {
    expect(inServiceBox(ballAt(2, netY - serviceDistance - 0.5))).toBe(false);
  });
});

describe('judgeBallEvent: floor', () => {
  it('a first bounce on the opponent half is in play', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.Second),
      ballAt(2, opponentHalfY),
      situation(),
    );
    expect(judgement).toEqual({ kind: 'inPlay' });
  });

  it('a second bounce gives the point to the last hitter', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.Second),
      ballAt(2, opponentHalfY),
      situation({ bounces: 2 }),
    );
    expect(judgement).toEqual({ kind: 'pointForLastHitter', reason: 'TWO BOUNCES' });
  });

  it('a second bounce after a serve is an ace', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.Second),
      ballAt(2, opponentHalfY),
      situation({ bounces: 2, isServe: true }),
    );
    expect(judgement).toEqual({ kind: 'pointForLastHitter', reason: 'ACE!' });
  });

  it('a bounce on the hitter own half is a fault: SHORT', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.First),
      ballAt(2, ownHalfY),
      situation(),
    );
    expect(judgement).toEqual({ kind: 'fault', reason: 'SHORT' });
  });

  it('a bounce on the hitter own half after touching the net is a fault: NET', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.First),
      ballAt(2, ownHalfY),
      situation({ isNetTouched: true }),
    );
    expect(judgement).toEqual({ kind: 'fault', reason: 'NET' });
  });

  it('a serve outside the service box is a fault: OUT', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.Second),
      ballAt(centerX + 2, opponentHalfY),
      situation({ isServe: true }),
    );
    expect(judgement).toEqual({ kind: 'fault', reason: 'OUT', signal: 'out' });
  });

  it('a serve inside the box is in play', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.Second),
      ballAt(2, opponentHalfY),
      situation({ isServe: true }),
    );
    expect(judgement).toEqual({ kind: 'inPlay' });
  });

  it('a serve that touched the net and landed in the box is a let', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.Second),
      ballAt(2, opponentHalfY),
      situation({ isServe: true, isNetTouched: true }),
    );
    expect(judgement).toEqual({ kind: 'let' });
  });

  it('a serve that touched the net and landed out is a fault, not a let', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.Second),
      ballAt(centerX + 2, opponentHalfY),
      situation({ isServe: true, isNetTouched: true }),
    );
    expect(judgement).toEqual({ kind: 'fault', reason: 'OUT', signal: 'out' });
  });
});

describe('judgeBallEvent: wall', () => {
  it('the opponent glass before the bounce is a fault', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Wall, Team.Second),
      ballAt(2, 0),
      situation({ bounces: 0 }),
    );
    expect(judgement).toEqual({ kind: 'fault', reason: 'OUT: GLASS', signal: 'out' });
  });

  it('the hitter own glass before the bounce is in play', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Wall, Team.First),
      ballAt(2, 20),
      situation({ bounces: 0 }),
    );
    expect(judgement).toEqual({ kind: 'inPlay' });
  });

  it('a serve into the server own glass before the bounce is a fault', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Wall, Team.First),
      ballAt(2, 20),
      situation({ bounces: 0, isServe: true }),
    );
    expect(judgement).toEqual({ kind: 'fault', reason: 'OUT: GLASS', signal: 'out' });
  });

  it('the opponent glass after the bounce is in play', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Wall, Team.Second),
      ballAt(2, 0),
      situation({ bounces: 1 }),
    );
    expect(judgement).toEqual({ kind: 'inPlay' });
  });

  it.each([
    ['the hitter own mesh before the bounce', Team.First, { bounces: 0 }],
    ['the opponent mesh before the bounce', Team.Second, { bounces: 0 }],
    ['a serve into the mesh after the bounce', Team.Second, { bounces: 1, isServe: true }],
  ])('%s is a fault', (_, courtHalf, overrides) => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Wall, courtHalf, true),
      ballAt(0, netY),
      situation(overrides),
    );
    expect(judgement).toEqual({ kind: 'fault', reason: 'OUT: MESH', signal: 'out' });
  });

  it('the opponent mesh after the bounce of a rally ball is in play', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Wall, Team.Second, true),
      ballAt(0, opponentHalfY),
      situation(),
    );
    expect(judgement).toEqual({ kind: 'inPlay' });
  });
});

describe('judgeBallEvent: out and net', () => {
  it('out before the bounce is a fault', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Out, Team.Second),
      ballAt(2, 0),
      situation({ bounces: 0 }),
    );
    expect(judgement).toEqual({ kind: 'fault', reason: 'OUT', signal: 'out' });
  });

  it('out over the back wall after the bounce gives the point to the last hitter: por 4', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Out, Team.Second),
      ballAt(2, 0),
      situation({ bounces: 1 }),
    );
    expect(judgement).toEqual({ kind: 'pointForLastHitter', reason: 'POR 4!' });
  });

  it('touching the net alone keeps the ball in play', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Net, Team.First),
      ballAt(2, netY),
      situation({ bounces: 0 }),
    );
    expect(judgement).toEqual({ kind: 'inPlay' });
  });
});

describe('judgeBallEvent: beside the court', () => {
  const besideX = courtWidth + 1;

  it('leaving the court before the bounce is a fault: OUT', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Exit, Team.Second),
      ballAt(courtWidth, opponentHalfY),
      situation({ bounces: 0 }),
    );
    expect(judgement).toEqual({ kind: 'fault', reason: 'OUT', signal: 'out' });
  });

  it('leaving the court after the bounce keeps the ball in play', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Exit, Team.Second),
      ballAt(courtWidth, opponentHalfY),
      situation({ bounces: 1 }),
    );
    expect(judgement).toEqual({ kind: 'inPlay' });
  });

  it('a bounce beside the court after the bounce in it gives the point to the last hitter: por 3', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.Second),
      ballAt(besideX, opponentHalfY),
      situation({ bounces: 2 }),
    );
    expect(judgement).toEqual({ kind: 'pointForLastHitter', reason: 'POR 3!' });
  });

  it('into the stands after the bounce gives the point to the last hitter: por 3', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Stands, Team.Second),
      ballAt(besideX, opponentHalfY),
      situation({ bounces: 1 }),
    );
    expect(judgement).toEqual({ kind: 'pointForLastHitter', reason: 'POR 3!' });
  });

  it('a ball played back from beside the court landing beside it is a fault: OUT', () => {
    const judgement = judgeBallEvent(
      event(PhysicsEventType.Floor, Team.Second),
      ballAt(besideX, opponentHalfY),
      situation({ bounces: 1 }),
    );
    expect(judgement).toEqual({ kind: 'fault', reason: 'OUT', signal: 'out' });
  });
});
