// What the match is remembered by: how its points were won and how the abilities fared, shown
// when it is over.
import { opponentOf } from '../courtGeometry.js';
import { rallyState } from '../state.js';
import type { Ability, Player, Score, Team } from '../types.js';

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

/** Points a player's team won and lost with an ability of the player's at work. */
export type AbilityTally = { won: number; lost: number };

/** An ability of the player's. */
export type OwnAbility = { player: Player; ability: Ability };

/** Counts by team; errors and double faults are counted against the team that made them. */
export type MatchStats = {
  pointsWon: Score;
  winners: Score;
  aces: Score;
  errors: Score;
  doubleFaults: Score;
  /** Strokes of the longest rally, the serve included. */
  longestRally: number;
  abilityTallies: Map<Player, Map<Ability, AbilityTally>>;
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
  for (const [player, used] of rallyState.abilitiesUsed) {
    const tallies = matchStats.abilityTallies.get(player) ?? new Map<Ability, AbilityTally>();
    matchStats.abilityTallies.set(player, tallies);
    for (const ability of used) {
      const tally = tallies.get(ability) ?? { won: 0, lost: 0 };
      tally[player.team === winner ? 'won' : 'lost']++;
      tallies.set(ability, tally);
    }
  }
}

/**
 * Which abilities did best and worst, by points won minus lost, among those used; null — they all
 * did equally well.
 */
export function abilityHighlights(): { best: OwnAbility; worst: OwnAbility } | null {
  const ranked = [...matchStats.abilityTallies]
    .flatMap(([player, tallies]) =>
      [...tallies].map(([ability, { won, lost }]) => ({
        own: { player, ability },
        balance: won - lost,
      })),
    )
    .sort((first, second) => second.balance - first.balance);
  if (ranked.length === 0 || ranked[0].balance === ranked[ranked.length - 1].balance) {
    return null;
  }
  return { best: ranked[0].own, worst: ranked[ranked.length - 1].own };
}
