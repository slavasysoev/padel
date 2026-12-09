import { beforeEach, describe, expect, it } from 'vitest';
import { bodyHit } from '../../config/players.js';
import { buildPlayers } from '../match/roster.js';
import { ball, matchState, rallyState } from '../state.js';
import { GameMode, Phase, Team } from '../types.js';
import { checkBodyHits } from './rally.js';

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.Singles, false);
  matchState.isDemo = true;
  matchState.phase = Phase.Rally;
  matchState.points = [0, 0];
  matchState.games = [0, 0];
  matchState.setScores = [];
  ball.isOut = false;
});

describe('a ball hitting a player', () => {
  it('bounces back instead of flying through', () => {
    const player = matchState.players[0];
    rallyState.lastHitTeam = player.team === Team.First ? Team.Second : Team.First;
    ball.x = player.x;
    ball.y = player.y + 0.1;
    ball.z = 0.5;
    ball.velocityX = 0;
    ball.velocityY = -10;
    checkBodyHits();
    expect(ball.velocityY).toBeCloseTo(10 * bodyHit.restitution);
    expect(ball.y).toBeGreaterThan(player.y + bodyHit.radius);
  });

  it('bounces off once the rally is over too', () => {
    const player = matchState.players[0];
    matchState.phase = Phase.TrainingPause;
    ball.x = player.x + 0.1;
    ball.y = player.y;
    ball.z = 0.5;
    ball.velocityX = -10;
    ball.velocityY = 0;
    checkBodyHits();
    expect(ball.velocityX).toBeGreaterThan(0);
    expect(matchState.phase).toBe(Phase.TrainingPause);
  });
});
