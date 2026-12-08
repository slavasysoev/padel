import { beforeEach, describe, expect, it } from 'vitest';
import { Tactic } from '../../config/bots.js';
import { matchState } from '../state.js';
import { Team } from '../types.js';
import { changeTactic, recordTactics } from './tactics.js';

beforeEach(() => {
  matchState.tactics = [Tactic.Usual, Tactic.Usual];
  matchState.tacticBalances = [{}, {}];
});

describe('the tactic of a team', () => {
  it('counts the points played with it', () => {
    recordTactics(Team.First);
    recordTactics(Team.First);
    expect(matchState.tacticBalances).toEqual([{ usual: 2 }, { usual: -2 }]);
  });

  it('gives way to another after a lost game', () => {
    changeTactic(Team.Second);
    expect(matchState.tactics[Team.Second]).not.toBe(Tactic.Usual);
    expect(matchState.tactics[Team.First]).toBe(Tactic.Usual);
  });

  it('gives way to the one that has done best', () => {
    matchState.tactics[Team.Second] = Tactic.Short;
    matchState.tacticBalances[Team.Second] = { usual: -4, patient: -1, attacking: -3, short: 5 };
    changeTactic(Team.Second);
    expect(matchState.tactics[Team.Second]).toBe(Tactic.Patient);
  });
});
