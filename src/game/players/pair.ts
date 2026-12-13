// Who plays with whom: the partner, and the opponent across the net.
import { centerX } from '../../config/court.js';
import { opponentOf } from '../courtGeometry.js';
import { teamPlayers } from '../state.js';
import type { Player } from '../types.js';

/** The player of the pair whose home is on the high-x or the low-x half; the first if neither. */
export function playerOnSide(players: Player[], isHighX: boolean): Player {
  return players.find((player) => player.homeX > centerX === isHighX) ?? players[0];
}

export function partnerOf(player: Player): Player | undefined {
  return teamPlayers(player.team).find((other) => other !== player);
}

/** The opponent met at the net after the match: the pairs are matched from low x to high x. */
export function netOpponentOf(player: Player): Player {
  const byX = (first: Player, second: Player): number => first.x - second.x;
  const own = teamPlayers(player.team).sort(byX);
  const opponents = teamPlayers(opponentOf(player.team)).sort(byX);
  return opponents[Math.min(own.indexOf(player), opponents.length - 1)];
}
