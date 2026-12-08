import { beforeEach, describe, expect, it } from 'vitest';
import { courtLength } from '../../config/court.js';
import { glass } from '../../config/physics.js';
import { paneAt, renewAllGlass, replaceBrokenGlass, strikeGlass } from './glass.js';
import { CourtWall, type Ball } from '../types.js';

/** A ball that has just bounced off the far back glass. */
function ballAtFarWall(): Ball {
  return {
    x: 5,
    y: 0.05,
    z: 1.5,
    velocityX: 0,
    velocityY: 10,
    velocityZ: 0,
    spin: 0,
    weight: 1,
    kick: 0,
    isOut: false,
    gravityScale: 1,
    pace: 1,
  };
}

const middleSpeed = (glass.crackSpeed + glass.breakSpeed) / 2;

describe('strikeGlass', () => {
  beforeEach(renewAllGlass);

  it('a slow ball leaves the glass whole', () => {
    const ball = ballAtFarWall();
    expect(strikeGlass({ wall: CourtWall.Far, impactSpeed: glass.crackSpeed }, ball)).toBeNull();
    expect(paneAt(CourtWall.Far, ball.x)?.cracks).toEqual([]);
  });

  it('any ball shakes the pane, the faster the longer', () => {
    const ball = ballAtFarWall();
    const pane = paneAt(CourtWall.Far, ball.x);
    strikeGlass({ wall: CourtWall.Far, impactSpeed: glass.crackSpeed / 2 }, ball);
    expect(pane?.trembleRemaining).toBeCloseTo(glass.trembleTime / 2);
    strikeGlass({ wall: CourtWall.Far, impactSpeed: glass.breakSpeed }, ball);
    expect(pane?.trembleRemaining).toBe(glass.trembleTime);
  });

  it('a fast ball cracks the pane where it struck, taking strength by how much faster', () => {
    const ball = ballAtFarWall();
    const pane = strikeGlass({ wall: CourtWall.Far, impactSpeed: middleSpeed }, ball);
    expect(pane).toBe(paneAt(CourtWall.Far, ball.x));
    expect(pane?.strength).toBeCloseTo(1 / 2);
    expect(pane?.cracks).toEqual([{ along: ball.x, z: ball.z, size: 1 / 2 }]);
    expect(pane?.isBroken).toBe(false);
    expect(ball.isOut).toBe(false);
  });

  it('cracks add up until the pane breaks and the ball flies out through it', () => {
    const ball = ballAtFarWall();
    strikeGlass({ wall: CourtWall.Far, impactSpeed: middleSpeed }, ball);
    const pane = strikeGlass({ wall: CourtWall.Far, impactSpeed: middleSpeed }, ball);
    expect(pane?.isBroken).toBe(true);
    expect(ball.isOut).toBe(true);
    expect(ball.velocityY).toBeCloseTo(-middleSpeed * glass.throughSpeed);
  });

  it('the side mesh does not crack', () => {
    const ball = { ...ballAtFarWall(), x: 0.05, y: courtLength / 2 };
    expect(paneAt(CourtWall.Left, ball.y)).toBeNull();
    expect(strikeGlass({ wall: CourtWall.Left, impactSpeed: glass.breakSpeed }, ball)).toBeNull();
  });
});

describe('replaceBrokenGlass', () => {
  beforeEach(renewAllGlass);

  it('renews a broken pane and keeps the cracks of a whole one', () => {
    const ball = ballAtFarWall();
    const broken = strikeGlass({ wall: CourtWall.Far, impactSpeed: glass.breakSpeed }, ball);
    const cracked = strikeGlass(
      { wall: CourtWall.Near, impactSpeed: middleSpeed },
      { ...ball, y: courtLength - 0.05 },
    );
    replaceBrokenGlass();
    expect(broken?.isBroken).toBe(false);
    expect(broken?.strength).toBe(1);
    expect(cracked?.cracks).toHaveLength(1);
  });
});
