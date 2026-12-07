import { beforeEach, describe, expect, it } from 'vitest';
import { matchPointSlowMotion, setLengths, tiebreakPointsToWin } from '../../config/rules.js';
import { endPoint } from './rally.js';
import { buildPlayers } from '../match/roster.js';
import { displayState, matchState, menuState } from '../state.js';
import { GameMode, Phase, Team } from '../types.js';

const target = setLengths[0];

beforeEach(() => {
  menuState.setLengthIndex = 0;
  matchState.players = buildPlayers(GameMode.Singles, false);
  matchState.isDemo = false;
  matchState.phase = Phase.Rally;
  matchState.setScores = [[target, 0]];
  matchState.games = [target, target];
  matchState.points = [tiebreakPointsToWin - 1, 0];
  displayState.slowMotionRemaining = 0;
});

describe('the point that wins the match', () => {
  it('is played in slow motion', () => {
    endPoint(Team.First, '');
    expect(displayState.slowMotionRemaining).toBe(matchPointSlowMotion.duration);
  });

  it('is not slowed when the other team wins the point', () => {
    endPoint(Team.Second, '');
    expect(displayState.slowMotionRemaining).toBe(0);
  });

  it('is not slowed when it only wins a set', () => {
    matchState.setScores = [];
    endPoint(Team.First, '');
    expect(displayState.slowMotionRemaining).toBe(0);
  });

  it('is not slowed in the demo', () => {
    matchState.isDemo = true;
    endPoint(Team.First, '');
    expect(displayState.slowMotionRemaining).toBe(0);
  });
});
