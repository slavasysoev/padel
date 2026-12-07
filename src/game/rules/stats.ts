// What the match is remembered by: how its points were won and how the abilities fared, shown
// when it is over.
import { opponentOf } from '../geometry.js';
import { rallyState } from '../state.js';
import type { Player, Score, Team } from '../types.js';

/**
 * How a point was decided: a winner (the last hitter put the ball away), an ace (a serve nobody
 * returned), the loser's own error (net, out, a touch of the net or of the ball), a double fault,
 * or the rally timed out.
 */
export const PointKind = {
  Winner: 'winner',
  Ace: 'ace',
  Error: 'error',
  DoubleFault: 'doubleFault',
  TimedOut: 'timedOut',
} as const;
export type PointKind = (typeof PointKind)[keyof typeof PointKind];

/** Points a player's team won and lost with the player's ability at work. */
export type AbilityTally = { won: number; lost: number };

/** Counts by team; errors and double faults are counted against the team that made them. */
export type MatchStats = {
  pointsWon: Score;
  winners: Score;
  aces: Score;
  errors: Score;
  doubleFaults: Score;
  /** Strokes of the longest rally, the serve included. */
  longestRally: number;
  abilityTallies: Map<Player, AbilityTally>;
};

function emptyStats(): MatchStats {
  return {
    pointsWon: [0, 0],
    winners: [0, 0],
    aces: [0, 0],
    errors: [0, 0],
    doubleFaults: [0, 0],
    longestRally: 0,
    abilityTallies: new Map(),
  };
}

export const matchStats: MatchStats = emptyStats();

export function resetStats(): void {
  Object.assign(matchStats, emptyStats());
}

/** What the point is, from who won it, when the caller doesn't know better. */
export function pointKindOf(winner: Team): PointKind {
  if (winner !== rallyState.lastHitTeam) {
    return PointKind.Error;
  }
  return rallyState.isServe ? PointKind.Ace : PointKind.Winner;
}

export function recordPoint(winner: Team, kind: PointKind): void {
  const loser = opponentOf(winner);
  matchStats.pointsWon[winner]++;
  if (kind === PointKind.Winner) {
    matchStats.winners[winner]++;
  } else if (kind === PointKind.Ace) {
    matchStats.aces[winner]++;
  } else if (kind === PointKind.Error) {
    matchStats.errors[loser]++;
  } else if (kind === PointKind.DoubleFault) {
    matchStats.doubleFaults[loser]++;
  }
  matchStats.longestRally = Math.max(matchStats.longestRally, rallyState.hits + 1);
  for (const player of rallyState.abilityUsers) {
    const tally = matchStats.abilityTallies.get(player) ?? { won: 0, lost: 0 };
    tally[player.team === winner ? 'won' : 'lost']++;
    matchStats.abilityTallies.set(player, tally);
  }
}

/**
 * Whose ability did best and worst, by points won minus lost, among those who used theirs; null —
 * they all did equally well.
 */
export function abilityHighlights(players: Player[]): { best: Player; worst: Player } | null {
  const ranked = players
    .flatMap((player) => {
      const tally = matchStats.abilityTallies.get(player);
      return tally ? [{ player, balance: tally.won - tally.lost }] : [];
    })
    .sort((first, second) => second.balance - first.balance);
  if (ranked.length === 0 || ranked[0].balance === ranked[ranked.length - 1].balance) {
    return null;
  }
  return { best: ranked[0].player, worst: ranked[ranked.length - 1].player };
}
