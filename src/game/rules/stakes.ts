// What the score makes of a point: whether it wins the game, the set or the match.
import {
  minGameLead,
  minPointLead,
  pointsToWinGame,
  setLengths,
  setsToWinMatch,
  tiebreakPointsToWin,
} from '../../config/rules.js';
import { opponentOf, teams } from '../courtGeometry.js';
import { matchState, menuState } from '../state.js';
import { type Score, Team } from '../types.js';

export const Stake = {
  Set: 'set',
  Match: 'match',
} as const;
export type Stake = (typeof Stake)[keyof typeof Stake];

/** Games a set is played to, as chosen in the menu. */
function targetGames(): number {
  return setLengths[menuState.setLengthIndex];
}

/** At target-all in games the next game is a tiebreak. */
export function isTiebreak(games: Score): boolean {
  const target = targetGames();
  return games[Team.First] === target && games[Team.Second] === target;
}

/** Whether the points win the game being played now: a tiebreak goes to more points. */
export function isGameWon(points: Score, team: Team): boolean {
  const pointsToWin = isTiebreak(matchState.games) ? tiebreakPointsToWin : pointsToWinGame;
  return points[team] >= pointsToWin && points[team] - points[opponentOf(team)] >= minPointLead;
}

/** The tiebreak's winner has one game more than the target, so that wins the set too. */
export function isSetWon(games: Score, team: Team): boolean {
  const target = targetGames();
  const lead = games[team] - games[opponentOf(team)];
  return (games[team] >= target && lead >= minGameLead) || games[team] >= target + 1;
}

export function setsWonBy(team: Team): number {
  return matchState.setScores.filter((games) => games[team] > games[opponentOf(team)]).length;
}

/** Whether the next point, won by the team, wins them the game. */
export function isGamePoint(team: Team): boolean {
  return isGameWon(withOneMore(matchState.points, team), team);
}

/** The team a single point away from the set or the match, if any. */
export function pointStake(): { team: Team; stake: Stake } | null {
  const team = teams.find(
    (candidate) =>
      isGamePoint(candidate) && isSetWon(withOneMore(matchState.games, candidate), candidate),
  );
  if (team === undefined) {
    return null;
  }
  return { team, stake: setsWonBy(team) + 1 >= setsToWinMatch ? Stake.Match : Stake.Set };
}

function withOneMore(score: Score, team: Team): Score {
  if (team === Team.First) {
    return [score[Team.First] + 1, score[Team.Second]];
  }
  return [score[Team.First], score[Team.Second] + 1];
}
