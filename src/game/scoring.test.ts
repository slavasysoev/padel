import { beforeEach, describe, expect, it } from 'vitest';
import { deucePoints, pointsToWinGame, setLengths } from '../config/rules.js';
import { buildPlayers } from './roster.js';
import { resolvePending } from './scoring.js';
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

describe('the set', () => {
  const target = setLengths[0];

  it('ends when a team reaches the target with a 2-game lead', () => {
    for (let game = 0; game < target; game++) {
      winGame(0);
    }
    expect(matchState.phase).toBe(Phase.GameOver);
    expect(matchState.winner).toBe(0);
  });

  it('goes on at target with a 1-game lead', () => {
    matchState.games = [target - 1, target - 1];
    winGame(1);
    expect(matchState.games).toEqual([target - 1, target]);
    expect(matchState.phase).not.toBe(Phase.GameOver);
    winGame(1);
    expect(matchState.phase).toBe(Phase.GameOver);
    expect(matchState.winner).toBe(1);
  });

  it('ends at target + 1 even with a 1-game lead (tiebreak-free)', () => {
    matchState.games = [target, target];
    winGame(0);
    expect(matchState.games).toEqual([target + 1, target]);
    expect(matchState.phase).toBe(Phase.GameOver);
    expect(matchState.winner).toBe(0);
  });

  it('uses the set length chosen in the menu', () => {
    menuState.setLengthIndex = 1;
    for (let game = 0; game < target; game++) {
      winGame(0);
    }
    expect(matchState.phase).not.toBe(Phase.GameOver);
  });
});
