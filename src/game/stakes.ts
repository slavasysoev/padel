// What the score makes of a point: whether it wins the game, the set or the match.
import {
  minGameLead,
  minPointLead,
  pointsToWinGame,
  setLengths,
  setsToWinMatch,
} from '../config/rules.js';
import { opponentOf, teams } from './geometry.js';
import { matchState, menuState } from './state.js';
import type { Score, Team } from './types.js';

export const Stake = {
  Set: 'set',
  Match: 'match',
} as const;
export type Stake = (typeof Stake)[keyof typeof Stake];

export function isGameWon(points: Score, team: Team): boolean {
  return points[team] >= pointsToWinGame && points[team] - points[opponentOf(team)] >= minPointLead;
}

/** At target-all one more game decides the set. */
export function isSetWon(games: Score, team: Team): boolean {
  const target = setLengths[menuState.setLengthIndex];
  const lead = games[team] - games[opponentOf(team)];
  return (games[team] >= target && lead >= minGameLead) || games[team] >= target + 1;
}

export function setsWonBy(team: Team): number {
  return matchState.setScores.filter((games) => games[team] > games[opponentOf(team)]).length;
}

/** The team a single point away from the set or the match, if any. */
export function pointStake(): { team: Team; stake: Stake } | null {
  const team = teams.find(
    (candidate) =>
      isGameWon(withOneMore(matchState.points, candidate), candidate) &&
      isSetWon(withOneMore(matchState.games, candidate), candidate),
  );
  if (team === undefined) {
    return null;
  }
  return { team, stake: setsWonBy(team) + 1 >= setsToWinMatch ? Stake.Match : Stake.Set };
}

function withOneMore(score: Score, team: Team): Score {
  return team === 0 ? [score[0] + 1, score[1]] : [score[0], score[1] + 1];
}
