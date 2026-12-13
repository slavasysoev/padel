import { beforeEach, describe, expect, it } from 'vitest';
import { flinch, netTouch } from '../../config/players.js';
import { touchNet } from '../players/bounds.js';
import { checkNetTouches, endPoint } from './rally.js';
import { buildPlayers } from '../match/roster.js';
import { pointOutcome, displayState, matchState, rallyState } from '../state.js';
import { PointKind } from './stats.js';
import { GameMode, Phase, Team } from '../types.js';

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.Singles, false);
  matchState.isDemo = true;
  matchState.phase = Phase.Rally;
  matchState.points = [0, 0];
  matchState.games = [0, 0];
  matchState.setScores = [];
});

describe('endPoint', () => {
  it('a point won off the last hitter is their own error', () => {
    rallyState.lastHitTeam = Team.First;
    endPoint(Team.Second, 'NET');
    expect(pointOutcome.isOwnError).toBe(true);
  });

  it("a point won by the last hitter is not the loser's error", () => {
    rallyState.lastHitTeam = Team.Second;
    endPoint(Team.Second, 'TWO BOUNCES');
    expect(pointOutcome.isOwnError).toBe(false);
  });
});

describe('the stands after a point', () => {
  it('cheer a point that was won', () => {
    endPoint(Team.Second, 'TWO BOUNCES', PointKind.Winner);
    expect(displayState.cheerRemaining).toBeGreaterThan(0);
    expect(displayState.groanRemaining).toBe(0);
  });

  it('groan at one given away', () => {
    endPoint(Team.Second, 'NET', PointKind.Error);
    expect(displayState.groanRemaining).toBeGreaterThan(0);
    expect(displayState.cheerRemaining).toBe(0);
  });
});

describe('a player at fault with their body', () => {
  it('shows running into the net', () => {
    const [player] = matchState.players;
    touchNet(player, netTouch.minSpeed);
    checkNetTouches();
    expect(player.netTouchRemaining).toBe(flinch.netTouchTime);
  });
});
