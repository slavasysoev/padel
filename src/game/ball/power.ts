// How hit power turns into a launch, and where that launch lands.
import { netY } from '../../config/court.js';
import { powerShot } from '../../config/abilities.js';
import { chargeHint, powerSpec, shotNoise, type Trajectory } from '../../config/shots.js';
import { clamp, linearInterpolation } from '../../utils/math.js';
import { normalNoise } from '../../utils/random.js';
import { forwardOf } from '../courtGeometry.js';
import { launchVelocity, predictBounce } from './physics.js';
import type { Ball, Team } from '../types.js';

/** A shot from `from` toward the aim point (aimX, aimY) along a trajectory. */
export type ShotPlan = {
  from: Ball;
  team: Team;
  aimX: number;
  aimY: number;
  trajectory: Trajectory;
};

export function launchSpeed(trajectory: Trajectory, power: number): number {
  return linearInterpolation(trajectory.speedAtZero, trajectory.speedAtFull, power);
}

/** Shot spread multiplier for the hit power 0..1: a strong hit is less accurate. */
function powerErrorScale(power: number): number {
  return 1 + powerSpec.errorMax * power * power;
}

/** Launches `ball` along the plan with spread `error`: direction, speed and lift all wander. */
export function launchBall(ball: Ball, plan: ShotPlan, power: number, error: number): void {
  error *= powerErrorScale(power);
  const speed =
    launchSpeed(plan.trajectory, power) * (1 + normalNoise() * error * shotNoise.speedMultiplier);
  const velocity = launchVelocity(
    ball,
    plan.aimX + normalNoise() * error,
    plan.aimY,
    plan.trajectory.angle,
    speed,
  );
  ball.velocityX = velocity.velocityX;
  ball.velocityY = velocity.velocityY;
  ball.velocityZ = velocity.velocityZ + normalNoise() * error * shotNoise.liftMultiplier;
  ball.spin = plan.trajectory.spin;
  ball.weight = plan.trajectory.weight;
  ball.kick = 0;
  ball.pace = 1;
}

/** Depth past the net where the shot first bounces (negative — the hitter's own half); null — glass or out. */
export function landingDepth(plan: ShotPlan, power: number): number | null {
  const probe = {
    ...plan.from,
    ...launchVelocity(
      plan.from,
      plan.aimX,
      plan.aimY,
      plan.trajectory.angle,
      launchSpeed(plan.trajectory, power),
    ),
    spin: plan.trajectory.spin,
    weight: plan.trajectory.weight,
    kick: 0,
    pace: 1,
    isOut: false,
  };
  const bounce = predictBounce(probe, plan.team);
  return bounce ? (bounce[1] - netY) * forwardOf(plan.team) : null;
}

const powerSearchSteps = 12;

/** The power that lands the shot at `depth`: the more steps, the more exactly. */
export function powerToDepth(plan: ShotPlan, depth: number, steps = powerSearchSteps): number {
  let low = 0;
  let high = 1;
  for (let step = 0; step < steps; step++) {
    const middle = (low + high) / 2;
    const landed = landingDepth(plan, middle);
    if (landed === null || landed > depth) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return (low + high) / 2;
}

/** The power a bot hits with meaning to hit with `power`: the worse its aim, the more it is off. */
export function misjudgedPower(power: number, aimError: number): number {
  return clamp(power + normalNoise() * powerSpec.botNoise * aimError, 0, 1);
}

/** The power that lands the shot at `depth`; the bot misjudges it more the worse its aim. */
export function botPower(plan: ShotPlan, depth: number, aimError: number): number {
  return misjudgedPower(powerToDepth(plan, depth), aimError);
}

/**
 * The plan as a power shot: as much faster as it can be, up to `speedScale` times, launched at
 * the angle that lands it where the plan lands at `power`, but no shorter than
 * `powerShot.minDepth`: a fast ball can't drop short. Where even that can't be done (a low
 * ball must rise over the net), it is sped up less, or not at all. A plan flying into the glass
 * or out is only sped up.
 */
export function powerShotPlan(
  plan: ShotPlan,
  power: number,
  speedScale = powerShot.speedScale,
): ShotPlan {
  const depth = landingDepth(plan, power);
  if (depth === null) {
    return { ...plan, trajectory: fasterTrajectory(plan.trajectory, speedScale) };
  }
  const target = Math.max(depth, powerShot.minDepth);
  const { speedBackoff, landingTolerance } = powerShot;
  const attempts = Math.round((speedScale - 1) / speedBackoff);
  for (let attempt = 0; attempt < attempts; attempt++) {
    const faster = {
      ...plan,
      trajectory: fasterTrajectory(plan.trajectory, speedScale - attempt * speedBackoff),
    };
    const flattened = flattenedTo(faster, power, target);
    const landed = landingDepth(flattened, power);
    if (landed !== null && Math.abs(landed - target) < landingTolerance) {
      return flattened;
    }
  }
  return plan;
}

function fasterTrajectory(trajectory: Trajectory, scale: number): Trajectory {
  return {
    ...trajectory,
    speedAtZero: trajectory.speedAtZero * scale,
    speedAtFull: trajectory.speedAtFull * scale,
    spin: powerShot.spin,
  };
}

/**
 * The plan launched at the angle, from `powerShot.minAngle` up to `powerShot.maxAngle`, that
 * lands it `target` deep at `power`; the higher the angle, the longer the shot.
 */
function flattenedTo(plan: ShotPlan, power: number, target: number): ShotPlan {
  let low = powerShot.minAngle;
  let high = Math.max(plan.trajectory.angle, powerShot.maxAngle);
  for (let step = 0; step < powerSearchSteps; step++) {
    const middle = (low + high) / 2;
    const landed = landingDepth(
      { ...plan, trajectory: { ...plan.trajectory, angle: middle } },
      power,
    );
    if (landed === null || landed > target) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return { ...plan, trajectory: { ...plan.trajectory, angle: (low + high) / 2 } };
}

/** Power range that lands the shot between the net and `maxDepth`; null — no power does. */
export function inCourtPowerRange(
  plan: ShotPlan,
  maxDepth: number,
): { min: number; max: number } | null {
  let min = Infinity;
  let max = -Infinity;
  for (let sample = 0; sample <= chargeHint.samples; sample++) {
    const power = sample / chargeHint.samples;
    const depth = landingDepth(plan, power);
    if (depth !== null && depth >= 0 && depth <= maxDepth) {
      min = Math.min(min, power);
      max = Math.max(max, power);
    }
  }
  return min <= max ? { min, max } : null;
}
