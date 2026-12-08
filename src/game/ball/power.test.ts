import { describe, expect, it } from 'vitest';
import { arenaGravity } from '../../config/arenas.js';
import { powerShot } from '../../config/abilities.js';
import { netY } from '../../config/court.js';
import { drive, lobSpec, porCuatro } from '../../config/shots.js';
import { launchVelocity } from './physics.js';
import {
  botPower,
  inCourtPowerRange,
  landingDepth,
  launchBall,
  launchSpeed,
  powerShotPlan,
  type ShotPlan,
} from './power.js';
import { type Ball, Team } from '../types.js';

const from: Ball = {
  x: 5,
  y: 17,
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
};

const drivePlan: ShotPlan = { from, team: Team.First, aimX: 5, aimY: 3, trajectory: drive.normal };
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
    const smashFromLow: ShotPlan = { ...drivePlan, trajectory: porCuatro.trajectory };
    expect(inCourtPowerRange(smashFromLow, 9)).toBeNull();
  });
});

describe('powerShotPlan', () => {
  it('flies faster and lands where the plain hit does, within the tolerance', () => {
    const power = 0.6;
    const plain = landingDepth(drivePlan, power);
    const powered = powerShotPlan(drivePlan, power);
    expect(plain).not.toBeNull();
    expect(launchSpeed(powered.trajectory, power)).toBeGreaterThan(
      launchSpeed(drivePlan.trajectory, power),
    );
    expect(powered.trajectory.spin).toBe(powerShot.spin);
    const target = Math.max(plain ?? 0, powerShot.minDepth);
    expect(landingDepth(powered, power)).toBeCloseTo(target, 0);
    expect(Math.abs((landingDepth(powered, power) ?? Infinity) - target)).toBeLessThan(
      powerShot.landingTolerance,
    );
  });

  it('never drops shorter than the minimum depth', () => {
    // A power that drops the plain drive short of the minimum depth.
    const power = inCourtPowerRange(drivePlan, powerShot.minDepth / 2)?.max ?? NaN;
    expect(landingDepth(drivePlan, power)).toBeLessThan(powerShot.minDepth);
    const depth = landingDepth(powerShotPlan(drivePlan, power), power);
    expect(depth).toBeGreaterThan(powerShot.minDepth - powerShot.landingTolerance);
  });

  it('is left as it is when no faster launch clears the net', () => {
    const intoNet: ShotPlan = { ...lobPlan, aimY: netY - 2 };
    expect(landingDepth(intoNet, 0)).toBeLessThan(0);
    expect(powerShotPlan(intoNet, 0)).toBe(intoNet);
  });

  it('only speeds up a plan flying into the glass', () => {
    const intoGlass: ShotPlan = { ...lobPlan, trajectory: { ...lobSpec, angle: 20 } };
    expect(landingDepth(intoGlass, 1)).toBeNull();
    const powered = powerShotPlan(intoGlass, 1);
    expect(powered.trajectory.angle).toBe(intoGlass.trajectory.angle);
    expect(powered.trajectory.speedAtFull).toBeCloseTo(
      intoGlass.trajectory.speedAtFull * powerShot.speedScale,
    );
  });
});

describe('weaker gravity', () => {
  const floating: ShotPlan = {
    ...drivePlan,
    from: { ...from, gravityScale: arenaGravity.station },
  };

  it('lands a shot where the Earth gravity does', () => {
    for (const plan of [drivePlan, lobPlan]) {
      const onEarth = landingDepth(plan, 0.5);
      const floatingPlan = { ...plan, from: { ...plan.from, gravityScale: arenaGravity.station } };
      expect(landingDepth(floatingPlan, 0.5)).toBeCloseTo(onEarth ?? NaN, 0);
    }
  });

  it('launches the ball slower, so that it hangs in the air longer', () => {
    const onEarth = { ...from };
    const onStation = { ...from, gravityScale: arenaGravity.station };
    launchBall(onEarth, drivePlan, 0.5, 0);
    launchBall(onStation, floating, 0.5, 0);
    expect(onStation.velocityY).toBeCloseTo(onEarth.velocityY * Math.sqrt(arenaGravity.station));
  });
});
