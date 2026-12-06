import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../config/bots.js';
import { resetAbilitiesForPoint } from './abilities.js';
import { makePlayer } from './players.js';
import { takeShotAbility } from './shotAbilities.js';
import {
  abilityHighlights,
  matchStats,
  PointKind,
  pointKindOf,
  recordPoint,
  resetStats,
} from './stats.js';
import { rallyState } from './state.js';
import { Ability, type Player, type Team } from './types.js';

function player(team: Team): Player {
  return makePlayer(team, 0, null, 0, difficulties[0], false);
}

/** A point in which the abilities of `users` acted. */
function playPoint(winner: Team, ...users: Player[]): void {
  resetAbilitiesForPoint();
  for (const user of users) {
    rallyState.abilityUsers.add(user);
  }
  recordPoint(winner, PointKind.Winner);
}

beforeEach(() => {
  resetStats();
  resetAbilitiesForPoint();
  rallyState.lastHitTeam = 0;
  rallyState.isServe = false;
  rallyState.hits = 0;
});

describe('ability stats', () => {
  it('counts the points won and lost with the ability', () => {
    const own = player(0);
    playPoint(0, own);
    playPoint(1, own);
    playPoint(0, own);
    playPoint(0);
    expect(matchStats.abilityTallies.get(own)).toEqual({ won: 2, lost: 1 });
  });

  it('counts an armed shot in the point it is hit in', () => {
    const own = player(0);
    own.armedShot = Ability.FireBall;
    playPoint(1);
    resetAbilitiesForPoint();
    takeShotAbility(own);
    recordPoint(0, PointKind.Winner);
    expect(matchStats.abilityTallies.get(own)).toEqual({ won: 1, lost: 0 });
  });

  it('names the best and the worst by points won minus lost', () => {
    const [steady, lucky, poor, idle] = [player(0), player(0), player(1), player(1)];
    playPoint(0, steady);
    playPoint(0, steady, lucky);
    playPoint(0, steady, poor);
    expect(abilityHighlights([steady, lucky, poor, idle])).toEqual({ best: steady, worst: poor });
  });

  it('names nobody when there is nothing to compare', () => {
    const own = player(0);
    playPoint(0, own);
    expect(abilityHighlights([own, player(1)])).toBeNull();
  });
});

describe('pointKindOf', () => {
  it('is a winner when the last hitter wins the point', () => {
    expect(pointKindOf(0)).toBe(PointKind.Winner);
  });

  it('is an ace when that hitter was serving', () => {
    rallyState.isServe = true;
    expect(pointKindOf(0)).toBe(PointKind.Ace);
  });

  it("is the loser's error when the other team wins", () => {
    expect(pointKindOf(1)).toBe(PointKind.Error);
  });
});

describe('recordPoint', () => {
  it('counts winners and aces for the winner, errors and double faults against the loser', () => {
    recordPoint(0, PointKind.Winner);
    recordPoint(0, PointKind.Ace);
    recordPoint(0, PointKind.Error);
    recordPoint(1, PointKind.DoubleFault);
    expect(matchStats.pointsWon).toEqual([3, 1]);
    expect(matchStats.winners).toEqual([1, 0]);
    expect(matchStats.aces).toEqual([1, 0]);
    expect(matchStats.errors).toEqual([0, 1]);
    expect(matchStats.doubleFaults).toEqual([1, 0]);
  });

  it('counts only the point when the rally timed out', () => {
    recordPoint(0, PointKind.TimedOut);
    expect(matchStats.pointsWon).toEqual([1, 0]);
    expect(matchStats.winners).toEqual([0, 0]);
    expect(matchStats.errors).toEqual([0, 0]);
  });

  it('keeps the longest rally, the serve counted as a stroke', () => {
    rallyState.hits = 6;
    recordPoint(0, PointKind.Winner);
    rallyState.hits = 2;
    recordPoint(0, PointKind.Winner);
    expect(matchStats.longestRally).toBe(7);
  });
});
