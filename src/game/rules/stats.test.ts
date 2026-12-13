import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { resetAbilitiesForPoint } from '../abilities/abilities.js';
import { markAbilityUsed } from '../abilities/status.js';
import { makePlayer } from '../players/players.js';
import { takeShotAbility } from '../abilities/shotAbilities.js';
import {
  abilityHighlights,
  matchStats,
  PointKind,
  pointKindOf,
  recordPoint,
  resetStats,
} from './stats.js';
import { rallyState } from '../state.js';
import { Ability, type Player, Team } from '../types.js';

function player(team: Team): Player {
  return makePlayer({ team: team, indexInTeam: 0, difficulty: difficulties[0], hasPartner: false });
}

/** A point in which the dash of each of `users` acted. */
function playPoint(winner: Team, ...users: Player[]): void {
  resetAbilitiesForPoint();
  for (const user of users) {
    markAbilityUsed(user, Ability.Dash);
  }
  recordPoint(winner, PointKind.Winner);
}

beforeEach(() => {
  resetStats();
  resetAbilitiesForPoint();
  rallyState.lastHitTeam = Team.First;
  rallyState.isServe = false;
  rallyState.hits = 0;
});

describe('ability stats', () => {
  it('counts the points won and lost with the ability', () => {
    const own = player(Team.First);
    playPoint(Team.First, own);
    playPoint(Team.Second, own);
    playPoint(Team.First, own);
    playPoint(Team.First);
    expect(matchStats.abilityTallies.get(own)?.get(Ability.Dash)).toEqual({ won: 2, lost: 1 });
  });

  it("counts each of the player's abilities apart", () => {
    const own = player(Team.First);
    markAbilityUsed(own, Ability.Stomp);
    markAbilityUsed(own, Ability.Dash);
    recordPoint(Team.First, PointKind.Winner);
    playPoint(Team.Second, own);
    expect(matchStats.abilityTallies.get(own)?.get(Ability.Stomp)).toEqual({ won: 1, lost: 0 });
    expect(matchStats.abilityTallies.get(own)?.get(Ability.Dash)).toEqual({ won: 1, lost: 1 });
    expect(abilityHighlights()).toEqual({
      best: { player: own, ability: Ability.Stomp },
      worst: { player: own, ability: Ability.Dash },
    });
  });

  it('counts an armed shot in the point it is hit in', () => {
    const own = player(Team.First);
    own.armedShot = Ability.FireBall;
    playPoint(Team.Second);
    resetAbilitiesForPoint();
    takeShotAbility(own);
    recordPoint(Team.First, PointKind.Winner);
    expect(matchStats.abilityTallies.get(own)?.get(Ability.FireBall)).toEqual({
      won: 1,
      lost: 0,
    });
  });

  it('names the best and the worst by points won minus lost', () => {
    const [steady, lucky, poor] = [player(Team.First), player(Team.First), player(Team.Second)];
    playPoint(Team.First, steady);
    playPoint(Team.First, steady, lucky);
    playPoint(Team.First, steady, poor);
    expect(abilityHighlights()).toEqual({
      best: { player: steady, ability: Ability.Dash },
      worst: { player: poor, ability: Ability.Dash },
    });
  });

  it('names nobody when there is nothing to compare', () => {
    const own = player(Team.First);
    playPoint(Team.First, own);
    expect(abilityHighlights()).toBeNull();
  });
});

describe('pointKindOf', () => {
  it('is a winner when the last hitter wins the point', () => {
    expect(pointKindOf(Team.First)).toBe(PointKind.Winner);
  });

  it('is an ace when that hitter was serving', () => {
    rallyState.isServe = true;
    expect(pointKindOf(Team.First)).toBe(PointKind.Ace);
  });

  it("is the loser's error when the other team wins", () => {
    expect(pointKindOf(Team.Second)).toBe(PointKind.Error);
  });
});

describe('recordPoint', () => {
  it('counts winners and aces for the winner, errors and double faults against the loser', () => {
    recordPoint(Team.First, PointKind.Winner);
    recordPoint(Team.First, PointKind.Ace);
    recordPoint(Team.First, PointKind.Error);
    recordPoint(Team.Second, PointKind.DoubleFault);
    expect(matchStats.pointsWon).toEqual([3, 1]);
    expect(matchStats.winners).toEqual([1, 0]);
    expect(matchStats.aces).toEqual([1, 0]);
    expect(matchStats.errors).toEqual([0, 1]);
    expect(matchStats.doubleFaults).toEqual([1, 0]);
  });

  it('counts only the point when the rally timed out', () => {
    recordPoint(Team.First, PointKind.TimedOut);
    expect(matchStats.pointsWon).toEqual([1, 0]);
    expect(matchStats.winners).toEqual([0, 0]);
    expect(matchStats.errors).toEqual([0, 0]);
  });

  it('keeps the longest rally, the serve counted as a stroke', () => {
    rallyState.hits = 6;
    recordPoint(Team.First, PointKind.Winner);
    rallyState.hits = 2;
    recordPoint(Team.First, PointKind.Winner);
    expect(matchStats.longestRally).toBe(7);
  });
});
