// The players' strength: spent by playing, it slows a tired player and spreads their shots.
import { stamina } from '../../config/players.js';
import { clamp, linearInterpolation } from '../../utils/math.js';
import { matchState } from '../state.js';
import type { Player } from '../types.js';

export function spendStamina(player: Player, amount: number): void {
  player.stamina = clamp(player.stamina - amount, 0, 1);
}

/** Everyone gets this much of their strength back. */
export function recoverStamina(amount: number): void {
  for (const player of matchState.players) {
    player.stamina = clamp(player.stamina + amount, 0, 1);
  }
}

/** 0 — fresh enough to play at full strength, 1 — spent. */
function tirednessOf(player: Player): number {
  return clamp(1 - player.stamina / stamina.tiredBelow, 0, 1);
}

export function staminaSpeedScale(player: Player): number {
  return linearInterpolation(1, stamina.minSpeedScale, tirednessOf(player));
}

export function staminaErrorScale(player: Player): number {
  return linearInterpolation(1, stamina.maxErrorScale, tirednessOf(player));
}

export function isTired(player: Player): boolean {
  return player.stamina < stamina.shownBelow;
}
