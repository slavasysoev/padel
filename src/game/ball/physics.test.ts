import { describe, expect, it } from 'vitest';
import { courtLength, courtWidth, netHeight, netY, sideOpening } from '../../config/court.js';
import { backWallRestitution, floor, netHit } from '../../config/physics.js';
import { groundFarY, stands } from '../../config/venue.js';
import { launchVelocity, predictBounce, stepBall } from './physics.js';
import { CourtWall, PhysicsEventType, type Ball, Team } from '../types.js';

function makeBall(overrides: Partial<Ball> = {}): Ball {
  return {
    x: 5,
    y: 15,
    z: 1,
    velocityX: 0,
    velocityY: 0,
    velocityZ: 0,
    spin: 0,
    weight: 1,
    kick: 0,
    isOut: false,
    gravityScale: 1,
    pace: 1,
    ...overrides,
  };
}

const deltaTime = 0.01;

describe('stepBall: flight', () => {
  it('gravity pulls a resting ball down', () => {
    const ball = makeBall();
    const events = stepBall(ball, deltaTime);
    expect(events).toEqual([]);
    expect(ball.velocityZ).toBeLessThan(0);
    expect(ball.z).toBeLessThan(1);
  });

  it('air drag slows a fast ball', () => {
    const ball = makeBall({ velocityY: -20 });
    stepBall(ball, deltaTime);
    expect(Math.abs(ball.velocityY)).toBeLessThan(20);
  });

  it('topspin pulls the ball down harder than no spin', () => {
    const flat = makeBall({ velocityY: -20 });
    const topspin = makeBall({ velocityY: -20, spin: 1 });
    stepBall(flat, deltaTime);
    stepBall(topspin, deltaTime);
    expect(topspin.velocityZ).toBeLessThan(flat.velocityZ);
  });
});

describe('stepBall: floor', () => {
  it('the ball bounces behind the far wall up to the edge of the ground, past it falls on', () => {
    const falling = { z: 0.01, velocityZ: -5, isOut: true };
    const onGround = makeBall({ ...falling, y: groundFarY + 0.5 });
    stepBall(onGround, deltaTime);
    expect(onGround.velocityZ).toBeGreaterThan(0);
    const pastEdge = makeBall({ ...falling, y: groundFarY - 0.5 });
    stepBall(pastEdge, deltaTime);
    expect(pastEdge.z).toBeLessThan(0);
    expect(pastEdge.velocityZ).toBeLessThan(0);
  });

  it('a falling ball bounces up with lost speed and reports the court half', () => {
    const ball = makeBall({ z: 0.01, velocityZ: -5 });
    const events = stepBall(ball, deltaTime);
    expect(events).toEqual([{ type: PhysicsEventType.Floor, courtHalf: Team.First }]);
    expect(ball.z).toBe(0);
    expect(ball.velocityZ).toBeGreaterThan(0);
    expect(ball.velocityZ).toBeLessThan(5 * floor.restitution + 0.1);
  });

  it('a bounce on the top half is reported as the second team', () => {
    const ball = makeBall({ y: 5, z: 0.01, velocityZ: -5 });
    expect(stepBall(ball, deltaTime)).toEqual([
      { type: PhysicsEventType.Floor, courtHalf: Team.Second },
    ]);
  });

  it('a slow ball rolls without a bounce event', () => {
    const ball = makeBall({ z: 0.001, velocityZ: -0.3, velocityY: 1 });
    const events = stepBall(ball, deltaTime);
    expect(events).toEqual([]);
    expect(ball.velocityZ).toBe(0);
    expect(ball.velocityY).toBeLessThan(1);
  });
});

describe('stepBall: walls', () => {
  it('the back glass reflects the ball', () => {
    const ball = makeBall({ y: courtLength - 0.04, velocityY: 5 });
    const events = stepBall(ball, deltaTime);
    expect(events).toMatchObject([{ type: PhysicsEventType.Wall, courtHalf: Team.First }]);
    expect(ball.velocityY).toBeLessThan(0);
    expect(Math.abs(ball.velocityY)).toBeCloseTo(5 * backWallRestitution, 0);
  });

  it('a ball above the back wall is out', () => {
    const ball = makeBall({ y: courtLength - 0.04, z: 5, velocityY: 5 });
    const events = stepBall(ball, deltaTime);
    expect(events).toEqual([{ type: PhysicsEventType.Out, courtHalf: Team.First }]);
    expect(ball.isOut).toBe(true);
  });

  it('the side glass reflects the ball', () => {
    const ball = makeBall({ x: 0.06, y: 18, velocityX: -5 });
    const events = stepBall(ball, deltaTime);
    expect(events).toMatchObject([{ type: PhysicsEventType.Wall, courtHalf: Team.First }]);
    expect(ball.velocityX).toBeGreaterThan(0);
  });

  it('the side mesh gives a weaker rebound than the glass', () => {
    const glass = makeBall({ x: 0.06, y: 18, velocityX: -5 });
    const mesh = makeBall({ x: 0.06, y: 12, velocityX: -5 });
    stepBall(glass, deltaTime);
    stepBall(mesh, deltaTime);
    expect(mesh.velocityX).toBeGreaterThan(0);
    expect(mesh.velocityX).toBeLessThan(glass.velocityX);
  });

  it('a wall event tells the mesh from the glass', () => {
    const [glass] = stepBall(makeBall({ x: 0.06, y: 18, velocityX: -5 }), deltaTime);
    expect(glass).toMatchObject({ isMesh: false });
    const [mesh] = stepBall(makeBall({ x: 0.06, y: 12, velocityX: -5 }), deltaTime);
    expect(mesh).toMatchObject({ isMesh: true });
  });

  it('an out ball does not report further bounces', () => {
    const ball = makeBall({ z: 0.01, velocityZ: -5, isOut: true });
    expect(stepBall(ball, deltaTime)).toEqual([]);
  });
});

describe('stepBall: beside the court', () => {
  it('a ball over a side wall leaves the court still in play', () => {
    const ball = makeBall({ x: 0.04, y: 14, z: 3.5, velocityX: -5 });
    expect(stepBall(ball, deltaTime)).toEqual([
      { type: PhysicsEventType.Exit, courtHalf: Team.First },
    ]);
    expect(ball.isOut).toBe(false);
  });

  it('a low ball leaves the court through the opening at the net', () => {
    const ball = makeBall({ x: courtWidth - 0.04, y: netY + 0.5, velocityX: 5 });
    expect(stepBall(ball, deltaTime)).toEqual([
      { type: PhysicsEventType.Exit, courtHalf: Team.First },
    ]);
  });

  it('the mesh above the opening stops the ball', () => {
    const z = sideOpening.height + 0.5;
    const ball = makeBall({ x: courtWidth - 0.04, y: netY + 0.5, z, velocityX: 5 });
    expect(stepBall(ball, deltaTime)).toMatchObject([{ type: PhysicsEventType.Wall }]);
    expect(ball.velocityX).toBeLessThan(0);
  });

  it('flies back into the court over the wall', () => {
    const ball = makeBall({ x: -0.04, y: 14, z: 3.5, velocityX: 5 });
    expect(stepBall(ball, deltaTime)).toEqual([]);
    expect(ball.x).toBeGreaterThan(0);
  });

  it('striking the wall from outside, the ball bounces off it out of play', () => {
    const ball = makeBall({ x: -0.04, y: 14, velocityX: 5 });
    expect(stepBall(ball, deltaTime)).toEqual([
      { type: PhysicsEventType.Out, courtHalf: Team.First },
    ]);
    expect(ball.isOut).toBe(true);
    expect(ball.velocityX).toBeLessThan(0);
  });

  it('flying into the stands, the ball drops in front of them out of play', () => {
    const ball = makeBall({ x: -stands.firstOffset + 0.02, y: 14, velocityX: -5 });
    expect(stepBall(ball, deltaTime)).toEqual([
      { type: PhysicsEventType.Stands, courtHalf: Team.First },
    ]);
    expect(ball.isOut).toBe(true);
    expect(ball.x).toBe(-stands.firstOffset);
    expect(ball.velocityX).toBeGreaterThan(0);
  });

  it('a ball already out, through a broken pane, strikes the stands once', () => {
    const start = { x: courtWidth + stands.firstOffset - 0.02, y: 18, velocityX: 5, isOut: true };
    const ball = makeBall(start);
    expect(stepBall(ball, deltaTime)).toEqual([
      { type: PhysicsEventType.Stands, courtHalf: Team.First },
    ]);
    expect(stepBall(ball, deltaTime)).toEqual([]);
    expect(ball.velocityX).toBeLessThan(0);
  });

  it('there are no stands past the ends of the court', () => {
    const ball = makeBall({ x: -stands.firstOffset, y: -1, velocityX: -5, isOut: true });
    expect(stepBall(ball, deltaTime)).toEqual([]);
    expect(ball.velocityX).toBeLessThan(0);
  });

  it('past the end of the court the ball is out of play', () => {
    const ball = makeBall({ x: -1, y: courtLength - 0.02, velocityY: 5 });
    expect(stepBall(ball, deltaTime)).toEqual([
      { type: PhysicsEventType.Out, courtHalf: Team.First },
    ]);
  });
});

describe('stepBall: net', () => {
  it('a low ball hits the net and drops back on its side', () => {
    const ball = makeBall({ y: netY + 0.05, z: netHeight / 3, velocityY: -10 });
    const events = stepBall(ball, deltaTime);
    expect(events).toHaveLength(1);
    const [event] = events;
    expect(event).toMatchObject({ type: PhysicsEventType.Net, courtHalf: Team.First });
    if (event.type !== PhysicsEventType.Net) {
      return;
    }
    expect(event.netImpactSpeed).toBeCloseTo(10, 0);
    // Going toward smaller y.
    expect(event.netDirection).toBe(-1);
    expect(ball.y).toBeCloseTo(netY + netHit.pushOut);
    expect(ball.velocityY).toBeGreaterThan(0);
  });

  it('a high ball passes over the net', () => {
    const ball = makeBall({ y: netY + 0.05, z: 2, velocityY: -10 });
    expect(stepBall(ball, deltaTime)).toEqual([]);
    expect(ball.y).toBeLessThan(netY);
  });
});

describe('launchVelocity', () => {
  it('a flat launch goes straight to the aim with full speed', () => {
    const velocity = launchVelocity(makeBall(), 5, 5, 0, 10);
    expect(velocity.velocityX).toBeCloseTo(0);
    expect(velocity.velocityY).toBeCloseTo(-10);
    expect(velocity.velocityZ).toBeCloseTo(0);
  });

  it('keeps the total speed at any angle and direction', () => {
    const velocity = launchVelocity(makeBall(), 2, 3, 30, 12);
    expect(Math.hypot(velocity.velocityX, velocity.velocityY, velocity.velocityZ)).toBeCloseTo(12);
    expect(velocity.velocityZ).toBeCloseTo(6);
  });

  it('aiming at the ball itself does not produce NaN', () => {
    const velocity = launchVelocity(makeBall(), 5, 15, 45, 10);
    expect(Number.isNaN(velocity.velocityX)).toBe(false);
    expect(velocity.velocityZ).toBeCloseTo(10 * Math.SQRT1_2);
  });
});

describe('predictBounce', () => {
  it('does not modify the given ball', () => {
    const ball = makeBall({ velocityY: -10, velocityZ: 3 });
    const copy = { ...ball };
    predictBounce(ball, Team.First);
    expect(ball).toEqual(copy);
  });

  it('a shot into the opponent glass has no valid bounce', () => {
    expect(predictBounce(makeBall({ velocityY: -30, velocityZ: 4 }), Team.First)).toBeNull();
  });

  it('a shot off the hitter own mesh has no valid bounce', () => {
    const ball = makeBall({ x: 0.5, y: 14, velocityX: -8, velocityY: -12, velocityZ: 3 });
    expect(predictBounce(ball, Team.First)).toBeNull();
  });

  it('a shot bouncing in the opponent half has a valid bounce there', () => {
    const bounce = predictBounce(makeBall({ velocityY: -12, velocityZ: 3 }), Team.First);
    expect(bounce).not.toBeNull();
    expect(bounce?.[1]).toBeLessThan(netY);
  });
});

describe('stepBall: heavy and curving balls', () => {
  it('a heavy ball falls faster', () => {
    const normal = makeBall();
    const heavy = makeBall({ weight: 2 });
    stepBall(normal, deltaTime);
    stepBall(heavy, deltaTime);
    expect(heavy.velocityZ).toBeLessThan(normal.velocityZ);
  });

  it('a kicking ball flies straight and kicks sideways off its bounce', () => {
    const ball = makeBall({ velocityY: -10, kick: 4 });
    stepBall(ball, deltaTime);
    expect(ball.velocityX).toBe(0);
    const bouncing = makeBall({ z: 0.01, velocityZ: -5, kick: 4 });
    stepBall(bouncing, deltaTime);
    expect(bouncing.velocityX).toBeGreaterThan(0);
    expect(bouncing.kick).toBe(0);
  });

  it('the first bounce kills a heavy ball', () => {
    const normal = makeBall({ z: 0.01, velocityZ: -5 });
    const heavy = makeBall({ z: 0.01, velocityZ: -5, weight: 2 });
    stepBall(normal, deltaTime);
    stepBall(heavy, deltaTime);
    expect(heavy.velocityZ).toBeLessThan(normal.velocityZ);
    expect(heavy.weight).toBe(1);
  });

  it('a wall event tells which wall and how hard', () => {
    const ball = makeBall({ y: courtLength - 0.04, velocityY: 5 });
    const [event] = stepBall(ball, deltaTime);
    expect(event.type).toBe(PhysicsEventType.Wall);
    if (event.type !== PhysicsEventType.Wall) {
      return;
    }
    expect(event.wallHit.wall).toBe(CourtWall.Near);
    expect(event.wallHit.impactSpeed).toBeCloseTo(5, 0);
  });
});
