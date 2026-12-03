import { describe, expect, it } from 'vitest';
import { drive, lobSpec, smashSpec } from '../config/shots.js';
import { launchVelocity } from './physics.js';
import {
  botPower,
  inCourtPowerRange,
  landingDepth,
  launchBall,
  launchSpeed,
  type ShotPlan,
} from './power.js';
import type { Ball } from './types.js';

const from: Ball = {
  x: 5,
  y: 17,
  z: 1,
  velocityX: 0,
  velocityY: 0,
  velocityZ: 0,
  spin: 0,
  isOut: false,
};

const drivePlan: ShotPlan = { from, team: 0, aimX: 5, aimY: 3, trajectory: drive.normal };
const lobPlan: ShotPlan = { ...drivePlan, trajectory: lobSpec };

describe('launchSpeed', () => {
  it('runs from speedAtZero to speedAtFull', () => {
    expect(launchSpeed(drive.normal, 0)).toBe(drive.normal.speedAtZero);
    expect(launchSpeed(drive.normal, 1)).toBe(drive.normal.speedAtFull);
    expect(launchSpeed(drive.normal, 0.5)).toBeCloseTo(
      (drive.normal.speedAtZero + drive.normal.speedAtFull) / 2,
    );
  });
});

describe('launchBall', () => {
  it('without error launches exactly along the plan', () => {
    const ball = { ...from };
    launchBall(ball, drivePlan, 0.5, 0);
    const expected = launchVelocity(
      from,
      drivePlan.aimX,
      drivePlan.aimY,
      drive.normal.angle,
      launchSpeed(drive.normal, 0.5),
    );
    expect(ball.velocityX).toBeCloseTo(expected.velocityX);
    expect(ball.velocityY).toBeCloseTo(expected.velocityY);
    expect(ball.velocityZ).toBeCloseTo(expected.velocityZ);
    expect(ball.spin).toBe(drive.normal.spin);
  });
});

describe('landingDepth', () => {
  it('a harder lob lands deeper', () => {
    const soft = landingDepth(lobPlan, 0.2);
    const hard = landingDepth(lobPlan, 0.5);
    expect(soft).not.toBeNull();
    expect(hard).not.toBeNull();
    expect(hard).toBeGreaterThan(soft ?? Infinity);
  });

  it('a full-power drive does not bounce in the court', () => {
    expect(landingDepth(drivePlan, 1)).toBeNull();
  });
});

describe('botPower', () => {
  it('a perfect bot finds the power that lands the shot at the wanted depth', () => {
    const wantedDepth = 6;
    const power = botPower(lobPlan, wantedDepth, 0);
    expect(landingDepth(lobPlan, power)).toBeCloseTo(wantedDepth, 0);
  });

  it('stays within 0..1', () => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const power = botPower(lobPlan, 6, 1);
      expect(power).toBeGreaterThanOrEqual(0);
      expect(power).toBeLessThanOrEqual(1);
    }
  });
});

describe('inCourtPowerRange', () => {
  it('every power at the range ends lands in the court', () => {
    const maxDepth = 9;
    const range = inCourtPowerRange(lobPlan, maxDepth);
    expect(range).not.toBeNull();
    if (!range) {
      return;
    }
    expect(range.min).toBeLessThanOrEqual(range.max);
    for (const power of [range.min, range.max]) {
      const depth = landingDepth(lobPlan, power);
      expect(depth).not.toBeNull();
      expect(depth).toBeGreaterThanOrEqual(0);
      expect(depth).toBeLessThanOrEqual(maxDepth);
    }
  });

  it('is null when no power can land the shot', () => {
    // A downward smash from waist height: lands on the hitter own half or goes into the net.
    const smashFromLow: ShotPlan = { ...drivePlan, trajectory: smashSpec.trajectory };
    expect(inCourtPowerRange(smashFromLow, 9)).toBeNull();
  });
});
