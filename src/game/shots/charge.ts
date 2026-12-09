// Charging a hit: hold the key to build power, release it to hit. Used by serves and rally hits.
import { chargeTime } from '../../config/players.js';
import { held, released } from '../../input/keyboard.js';
import type { Player } from '../types.js';

export function beginCharge(player: Player, isLob: boolean, isSlice: boolean): void {
  player.isCharging = true;
  player.chargeIsLob = isLob;
  player.chargeIsSlice = isSlice;
  player.chargeElapsed = 0;
}

/** Advances the charge; returns true when the hit must happen: key released or full charge. */
export function advanceCharge(player: Player, keys: readonly string[], deltaTime: number): boolean {
  player.chargeElapsed += deltaTime;
  return released(keys) || !held(keys) || player.chargeElapsed >= chargeTime;
}

/** Charge level, 0..1. */
export function chargeFraction(player: Player): number {
  return Math.min(1, player.chargeElapsed / chargeTime);
}
