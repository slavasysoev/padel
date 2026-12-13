// The plan a pair of bots plays to, on top of each one's style: after a lost game they change it.
import { Tactic } from '../../config/bots.js';
import { randomPick } from '../../utils/random.js';
import { opponentOf } from '../courtGeometry.js';
import { matchState } from '../state.js';
import type { Team } from '../types.js';

/** Points the team has won less lost with the tactic in the match. */
function balanceOf(team: Team, tactic: Tactic): number {
  return matchState.tacticBalances[team][tactic] ?? 0;
}

/** Counts a point for the tactics it was played with. */
export function recordTactics(winner: Team): void {
  const loser = opponentOf(winner);
  const { tactics, tacticBalances } = matchState;
  tacticBalances[winner][tactics[winner]] = balanceOf(winner, tactics[winner]) + 1;
  tacticBalances[loser][tactics[loser]] = balanceOf(loser, tactics[loser]) - 1;
}

/** The team lost a game: it goes over to the other tactic that has done best, any of them if equal. */
export function changeTactic(team: Team): void {
  const others = Object.values(Tactic).filter((tactic) => tactic !== matchState.tactics[team]);
  const best = Math.max(...others.map((tactic) => balanceOf(team, tactic)));
  matchState.tactics[team] = randomPick(
    others.filter((tactic) => balanceOf(team, tactic) === best),
  );
}
