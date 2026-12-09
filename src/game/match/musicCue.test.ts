import { beforeEach, describe, expect, it } from 'vitest';
import { MusicCue } from '../../config/music.js';
import { pointsToWinGame, setLengths } from '../../config/rules.js';
import { matchState, menuState } from '../state.js';
import { GameMode, Phase, Team } from '../types.js';
import { musicCue } from './musicCue.js';

const target = setLengths[0];

/** The first team a point away from the set. */
function setPoint(): void {
  matchState.games = [target - 1, 0];
  matchState.points = [pointsToWinGame - 1, 0];
}

beforeEach(() => {
  menuState.isOpen = false;
  menuState.setLengthIndex = 0;
  matchState.isDemo = false;
  matchState.mode = GameMode.Singles;
  matchState.phase = Phase.Rally;
  matchState.points = [0, 0];
  matchState.games = [0, 0];
  matchState.setScores = [];
  matchState.pendingResult = null;
});

describe('musicCue', () => {
  it('plays the menu themes in the menu, also over a match', () => {
    setPoint();
    menuState.isOpen = true;
    expect(musicCue()).toBe(MusicCue.Menu);
  });

  it('is silent in an ordinary point', () => {
    expect(musicCue()).toBe(MusicCue.Silence);
  });

  it('builds tension on a set point and, a set up, on a match point', () => {
    setPoint();
    expect(musicCue()).toBe(MusicCue.SetPoint);
    matchState.setScores = [[target, 0]];
    expect(musicCue()).toBe(MusicCue.MatchPoint);
  });

  it('builds tension for the opponent being a point away too', () => {
    matchState.games = [0, target - 1];
    matchState.points = [0, pointsToWinGame - 1];
    expect(musicCue()).toBe(MusicCue.SetPoint);
  });

  it('goes quiet once the point is decided', () => {
    setPoint();
    matchState.pendingResult = { kind: 'point', winner: Team.Second };
    expect(musicCue()).toBe(MusicCue.Silence);
    matchState.pendingResult = { kind: 'secondServe' };
    expect(musicCue()).toBe(MusicCue.SetPoint);
  });

  it('ends the match with victory or defeat for the first team', () => {
    matchState.phase = Phase.GameOver;
    matchState.winner = Team.First;
    expect(musicCue()).toBe(MusicCue.Victory);
    matchState.winner = Team.Second;
    expect(musicCue()).toBe(MusicCue.Defeat);
  });

  it('is silent in a demo and in training', () => {
    setPoint();
    matchState.isDemo = true;
    expect(musicCue()).toBe(MusicCue.Silence);
    matchState.isDemo = false;
    matchState.mode = GameMode.Training;
    expect(musicCue()).toBe(MusicCue.Silence);
  });
});
