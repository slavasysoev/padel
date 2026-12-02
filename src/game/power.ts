import { powerSpec } from '../config/shots.js';
import { lerp } from '../utils/math.js';

/** Drive, smash and serve speed multiplier for the hit power 0..1. */
export function powerSpeedScale(power: number): number {
  return lerp(powerSpec.speedMin, powerSpec.speedMax, power);
}

/** Lob depth multiplier for the hit power 0..1. */
export function powerLobDepthScale(power: number): number {
  return lerp(powerSpec.lobDepthMin, powerSpec.lobDepthMax, power);
}

/** Shot spread multiplier for the hit power 0..1: a strong hit is less accurate. */
export function powerErrorScale(power: number): number {
  return 1 + powerSpec.errorMax * power * power;
}
