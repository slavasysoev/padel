import { beforeEach, describe, expect, it } from 'vitest';
import {
  deucePoints,
  pointsToWinGame,
  setLengths,
  tiebreakPointsToWin,
} from '../../config/rules.js';
import { buildPlayers } from '../match/roster.js';
import { resolvePending } from './scoring.js';
import { isTiebreak, pointStake, Stake } from './stakes.js';
import { displayState, matchState, menuState } from '../state.js';
import { GameMode, Phase, Team } from '../types.js';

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
  matchState.servingTeam = Team.First;
  matchState.serverIndexByTeam = [0, 0];
  matchState.points = [0, 0];
  matchState.games = [0, 0];
  matchState.setScores = [];
  matchState.faults = 0;
  matchState.pendingResult = null;
});

describe('resolvePending', () => {
  it('a point goes to the winner and the next serve is set up', () => {
    winPoint(Team.Second);
    expect(matchState.points).toEqual([0, 1]);
    expect(matchState.phase).toBe(Phase.Walk);
    expect(matchState.pendingResult).toBeNull();
  });

  it('a second serve keeps the score', () => {
    matchState.faults = 1;
    matchState.pendingResult = { kind: 'secondServe' };
    resolvePending();
    expect(matchState.points).toEqual([0, 0]);
    expect(matchState.faults).toBe(1);
    expect(matchState.phase).toBe(Phase.Walk);
  });

  it('a point clears the faults', () => {
    matchState.faults = 1;
    winPoint(Team.First);
    expect(matchState.faults).toBe(0);
  });
});

describe('games', () => {
  function reachDeuce(): void {
    for (let point = 0; point < deucePoints; point++) {
      winPoint(Team.First);
      winPoint(Team.Second);
    }
  }

  it('at deuce the next point gives advantage, not the game', () => {
    reachDeuce();
    winPoint(Team.Second);
    expect(matchState.games).toEqual([0, 0]);
    expect(matchState.points).toEqual([deucePoints, deucePoints + 1]);
  });

  it('equal points before deuce stay as they are', () => {
    winPoint(Team.First);
    winPoint(Team.Second);
    expect(matchState.points).toEqual([1, 1]);
  });

  it('losing the advantage goes back to deuce', () => {
    reachDeuce();
    winPoint(Team.Second);
    winPoint(Team.First);
    expect(matchState.points).toEqual([deucePoints, deucePoints]);
    winPoint(Team.First);
    winPoint(Team.Second);
    expect(matchState.points).toEqual([deucePoints, deucePoints]);
    expect(matchState.games).toEqual([0, 0]);
  });

  it('winning the point on advantage wins the game', () => {
    reachDeuce();
    winPoint(Team.Second);
    winPoint(Team.Second);
    expect(matchState.games).toEqual([0, 1]);
    expect(matchState.points).toEqual([0, 0]);
  });

  it('the serve passes to the other team, and the team rotates its server', () => {
    winGame(Team.First);
    expect(matchState.servingTeam).toBe(Team.Second);
    expect(matchState.serverIndexByTeam).toEqual([1, 0]);
    winGame(Team.First);
    expect(matchState.servingTeam).toBe(Team.First);
    expect(matchState.serverIndexByTeam).toEqual([1, 1]);
  });
});

const target = setLengths[0];

describe('the tiebreak', () => {
  beforeEach(() => {
    matchState.games = [target, target];
    matchState.servingTeam = Team.First;
    matchState.tiebreakFirstServer = Team.First;
  });

  function winPoints(team: Team, count: number): void {
    for (let point = 0; point < count; point++) {
      winPoint(team);
    }
  }

  it('is won at 7 points with a 2-point lead, and the winner takes the set', () => {
    winPoints(Team.First, tiebreakPointsToWin);
    expect(matchState.setScores).toEqual([[target + 1, target]]);
    expect(matchState.points).toEqual([0, 0]);
  });

  it('has no deuce: it goes on at 6:6 until one team leads by two', () => {
    for (let point = 0; point < tiebreakPointsToWin - 1; point++) {
      winPoint(Team.First);
      winPoint(Team.Second);
    }
    expect(matchState.points).toEqual([tiebreakPointsToWin - 1, tiebreakPointsToWin - 1]);
    winPoint(Team.First);
    expect(matchState.setScores).toEqual([]);
    winPoint(Team.First);
    expect(matchState.setScores).toEqual([[target + 1, target]]);
  });

  it('the serve goes one point, then two to each team', () => {
    const servers: number[] = [];
    for (let point = 0; point < 5; point++) {
      servers.push(matchState.servingTeam);
      winPoint(point % 2 === 0 ? Team.First : Team.Second);
    }
    expect(servers).toEqual([0, 1, 1, 0, 0]);
  });

  it('the team that received first serves first in the next set', () => {
    winPoints(Team.First, tiebreakPointsToWin);
    expect(matchState.servingTeam).toBe(Team.Second);
  });

  it('starts when a game makes target-all, announced by the banner', () => {
    matchState.games = [target - 1, target];
    matchState.points = [0, 0];
    winGame(Team.First);
    expect(displayState.banner).toBe('TIEBREAK');
    expect(matchState.tiebreakFirstServer).toBe(matchState.servingTeam);
  });
});

function winSet(team: Team): void {
  for (let game = 0; game < target; game++) {
    winGame(team);
  }
}

describe('the set', () => {
  it('ends when a team reaches the target with a 2-game lead; the next one starts', () => {
    winSet(Team.First);
    expect(matchState.setScores).toEqual([[target, 0]]);
    expect(matchState.games).toEqual([0, 0]);
    expect(matchState.phase).toBe(Phase.Walk);
  });

  it('goes on at target with a 1-game lead', () => {
    matchState.games = [target - 1, target - 1];
    winGame(Team.Second);
    expect(matchState.games).toEqual([target - 1, target]);
    expect(matchState.setScores).toEqual([]);
    winGame(Team.Second);
    expect(matchState.setScores).toEqual([[target - 1, target + 1]]);
  });

  it('at target-all the set goes to a tiebreak, not to one more game', () => {
    matchState.games = [target - 1, target];
    winGame(Team.First);
    expect(matchState.games).toEqual([target, target]);
    expect(matchState.setScores).toEqual([]);
    expect(isTiebreak(matchState.games)).toBe(true);
  });

  it('uses the set length chosen in the menu', () => {
    menuState.setLengthIndex = 1;
    winSet(Team.First);
    expect(matchState.setScores).toEqual([]);
  });

  it('the serve keeps alternating into the next set', () => {
    winSet(Team.First);
    const servingTeam = matchState.servingTeam;
    winGame(Team.First);
    expect(matchState.servingTeam).not.toBe(servingTeam);
  });
});

describe('the match', () => {
  it('is won in two straight sets', () => {
    winSet(Team.Second);
    winSet(Team.Second);
    expect(matchState.phase).toBe(Phase.GameOver);
    expect(matchState.winner).toBe(Team.Second);
  });

  it('at one set all goes to a third set', () => {
    winSet(Team.First);
    winSet(Team.Second);
    expect(matchState.phase).toBe(Phase.Walk);
    winSet(Team.First);
    expect(matchState.phase).toBe(Phase.GameOver);
    expect(matchState.winner).toBe(Team.First);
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
    expect(pointStake()).toEqual({ team: Team.First, stake: Stake.Set });
    matchState.points = [advantage, deucePoints];
    expect(pointStake()).toEqual({ team: Team.First, stake: Stake.Set });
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

  it('is a set point for either team in the tiebreak', () => {
    matchState.games = [target, target];
    matchState.points = [0, tiebreakPointsToWin - 1];
    expect(pointStake()).toEqual({ team: Team.Second, stake: Stake.Set });
    matchState.points = [tiebreakPointsToWin - 1, 0];
    expect(pointStake()).toEqual({ team: Team.First, stake: Stake.Set });
    matchState.points = [deucePoints, 0];
    expect(pointStake()).toBeNull();
  });

  it('is a match point only for a team a set up', () => {
    matchState.setScores = [[target, 0]];
    matchState.games = [target, target];
    matchState.points = [tiebreakPointsToWin - 1, 0];
    expect(pointStake()).toEqual({ team: Team.First, stake: Stake.Match });
    matchState.points = [0, tiebreakPointsToWin - 1];
    expect(pointStake()).toEqual({ team: Team.Second, stake: Stake.Set });
  });
});
