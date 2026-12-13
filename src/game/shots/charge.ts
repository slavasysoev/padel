// Charging a hit: hold the key to build power, release it to hit. Used by serves and rally hits.
import { chargeTime } from '../../config/players.js';
import { held, released } from '../../input/keyboard.js';
import type { HumanPlayer, StrokeKind } from '../types.js';

export function beginCharge(player: HumanPlayer, stroke: StrokeKind): void {
  player.isCharging = true;
  player.chargeStroke = stroke;
  player.chargeElapsed = 0;
}

/** Advances the charge; returns true when the hit must happen: key released or full charge. */
export function advanceCharge(
  player: HumanPlayer,
  keys: readonly string[],
  deltaTime: number,
): boolean {
  player.chargeElapsed += deltaTime;
  return released(keys) || !held(keys) || player.chargeElapsed >= chargeTime;
}

/** Charge level, 0..1. */
export function chargeFraction(player: HumanPlayer): number {
  return Math.min(1, player.chargeElapsed / chargeTime);
}
