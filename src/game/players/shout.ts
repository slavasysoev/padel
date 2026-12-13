// What the players shout, shown above their heads for a moment.
import { shoutTime } from '../../config/players.js';
import type { Player } from '../types.js';

/** What a winner of a point or the match shouts; calling the ball, and leaving it to the partner. */
export const winnerShout = 'VAMOS!';
export const callShout = 'MIA!';
export const leaveShout = 'TUYA!';

export function shout(player: Player, text: string): void {
  player.shout = text;
  player.shoutRemaining = shoutTime;
}
