// The charge bar hint: which power lands the charged shot in the court.
import { courtLength, serviceDistance } from '../../config/court.js';
import { inCourtPowerRange } from '../ball/power.js';
import { servePlan } from './serve.js';
import { chargingRallyPlan } from './shots.js';
import { matchState } from '../state.js';
import { Phase, type Player, isHuman } from '../types.js';

/** Power range for a human's charged shot; null — a bot, or no power lands it in. */
export function chargeHintRange(player: Player): { min: number; max: number } | null {
  if (!isHuman(player)) {
    return null;
  }
  if (matchState.phase === Phase.Serve) {
    return inCourtPowerRange(servePlan(), serviceDistance);
  }
  return inCourtPowerRange(chargingRallyPlan(player), courtLength / 2);
}
