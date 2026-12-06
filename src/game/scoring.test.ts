import { beforeEach, describe, expect, it } from 'vitest';
import { deucePoints, pointsToWinGame, setLengths } from '../config/rules.js';
import { buildPlayers } from './roster.js';
import { resolvePending } from './scoring.js';
import { pointStake, Stake } from './stakes.js';
import { matchState, menuState } from './state.js';
import { GameMode, Phase, type Team } from './types.js';

function winPoint(team: Team): void {
  matchState.pendingResult = { kind: 'point', winner: team };
  resolvePending();
}

function winGame(team: Team): void {
  for (let point = 0; point < pointsToWinGame; point++) {
    winPoint(team);
  }
}

beforeEach(() => {
  menuState.setLengthIndex = 0;
  matchState.players = buildPlayers(GameMode.Singles, false);
  matchState.phase = Phase.Rally;
  matchState.servingTeam = 0;
  matchState.serverIndexByTeam = [0, 0];
  matchState.points = [0, 0];
  matchState.games = [0, 0];
  matchState.setScores = [];
  matchState.faults = 0;
  matchState.pendingResult = null;
});

describe('resolvePending', () => {
  it('a point goes to the winner and the next serve is set up', () => {
    winPoint(1);
    expect(matchState.points).toEqual([0, 1]);
    expect(matchState.phase).toBe(Phase.Serve);
    expect(matchState.pendingResult).toBeNull();
  });

  it('a second serve keeps the score', () => {
    matchState.faults = 1;
    matchState.pendingResult = { kind: 'secondServe' };
    resolvePending();
    expect(matchState.points).toEqual([0, 0]);
    expect(matchState.faults).toBe(1);
    expect(matchState.phase).toBe(Phase.Serve);
  });

  it('a point clears the faults', () => {
    matchState.faults = 1;
    winPoint(0);
    expect(matchState.faults).toBe(0);
  });
});

describe('games', () => {
  function reachDeuce(): void {
    for (let point = 0; point < deucePoints; point++) {
      winPoint(0);
      winPoint(1);
    }
  }

  it('at deuce the next point gives advantage, not the game', () => {
    reachDeuce();
    winPoint(1);
    expect(matchState.games).toEqual([0, 0]);
    expect(matchState.points).toEqual([deucePoints, deucePoints + 1]);
  });

  it('losing the advantage goes back to deuce', () => {
    reachDeuce();
    winPoint(1);
    winPoint(0);
    expect(matchState.points).toEqual([deucePoints, deucePoints]);
    winPoint(0);
    winPoint(1);
    expect(matchState.points).toEqual([deucePoints, deucePoints]);
    expect(matchState.games).toEqual([0, 0]);
  });

  it('winning the point on advantage wins the game', () => {
    reachDeuce();
    winPoint(1);
    winPoint(1);
    expect(matchState.games).toEqual([0, 1]);
    expect(matchState.points).toEqual([0, 0]);
  });

  it('the serve passes to the other team, and the team rotates its server', () => {
    winGame(0);
    expect(matchState.servingTeam).toBe(1);
    expect(matchState.serverIndexByTeam).toEqual([1, 0]);
    winGame(0);
    expect(matchState.servingTeam).toBe(0);
    expect(matchState.serverIndexByTeam).toEqual([1, 1]);
  });
});

const target = setLengths[0];

function winSet(team: Team): void {
  for (let game = 0; game < target; game++) {
    winGame(team);
  }
}

describe('the set', () => {
  it('ends when a team reaches the target with a 2-game lead; the next one starts', () => {
    winSet(0);
    expect(matchState.setScores).toEqual([[target, 0]]);
    expect(matchState.games).toEqual([0, 0]);
    expect(matchState.phase).toBe(Phase.Serve);
  });

  it('goes on at target with a 1-game lead', () => {
    matchState.games = [target - 1, target - 1];
    winGame(1);
    expect(matchState.games).toEqual([target - 1, target]);
    expect(matchState.setScores).toEqual([]);
    winGame(1);
    expect(matchState.setScores).toEqual([[target - 1, target + 1]]);
  });

  it('ends at target + 1 even with a 1-game lead (tiebreak-free)', () => {
    matchState.games = [target, target];
    winGame(0);
    expect(matchState.setScores).toEqual([[target + 1, target]]);
  });

  it('uses the set length chosen in the menu', () => {
    menuState.setLengthIndex = 1;
    winSet(0);
    expect(matchState.setScores).toEqual([]);
  });

  it('the serve keeps alternating into the next set', () => {
    winSet(0);
    const servingTeam = matchState.servingTeam;
    winGame(0);
    expect(matchState.servingTeam).not.toBe(servingTeam);
  });
});

describe('the match', () => {
  it('is won in two straight sets', () => {
    winSet(1);
    winSet(1);
    expect(matchState.phase).toBe(Phase.GameOver);
    expect(matchState.winner).toBe(1);
  });

  it('at one set all goes to a third set', () => {
    winSet(0);
    winSet(1);
    expect(matchState.phase).toBe(Phase.Serve);
    winSet(0);
    expect(matchState.phase).toBe(Phase.GameOver);
    expect(matchState.winner).toBe(0);
    expect(matchState.setScores).toEqual([
      [target, 0],
      [0, target],
      [target, 0],
    ]);
  });
});

describe('pointStake', () => {
  const advantage = deucePoints + 1;

  it('is a set point at 40 and at advantage in the last game of a set', () => {
    matchState.games = [target - 1, 0];
    matchState.points = [deucePoints, deucePoints - 1];
    expect(pointStake()).toEqual({ team: 0, stake: Stake.Set });
    matchState.points = [advantage, deucePoints];
    expect(pointStake()).toEqual({ team: 0, stake: Stake.Set });
  });

  it("is nothing at deuce, at the opponent's game point and in an earlier game", () => {
    matchState.games = [target - 1, 0];
    matchState.points = [deucePoints, deucePoints];
    expect(pointStake()).toBeNull();
    matchState.points = [0, deucePoints];
    expect(pointStake()).toBeNull();
    matchState.games = [0, 0];
    matchState.points = [deucePoints, 0];
    expect(pointStake()).toBeNull();
  });

  it('is a set point for either team in the deciding game', () => {
    matchState.games = [target, target];
    matchState.points = [0, deucePoints];
    expect(pointStake()).toEqual({ team: 1, stake: Stake.Set });
    matchState.points = [deucePoints, 0];
    expect(pointStake()).toEqual({ team: 0, stake: Stake.Set });
  });

  it('is a match point only for a team a set up', () => {
    matchState.setScores = [[target, 0]];
    matchState.games = [target, target];
    matchState.points = [deucePoints, 0];
    expect(pointStake()).toEqual({ team: 0, stake: Stake.Match });
    matchState.points = [0, deucePoints];
    expect(pointStake()).toEqual({ team: 1, stake: Stake.Set });
  });
});
