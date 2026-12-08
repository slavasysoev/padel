import { beforeEach, describe, expect, it } from 'vitest';
import { bodyHit, duck } from '../../config/players.js';
import { buildPlayers } from '../match/roster.js';
import { ball, matchState, rallyState, teamPlayers } from '../state.js';
import { GameMode, Phase, type Player, Team } from '../types.js';
import { isDuckDue } from './duck.js';

let hitter: Player;
let partner: Player;

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.DoublesWithBot, false);
  matchState.phase = Phase.Rally;
  [hitter, partner] = teamPlayers(Team.First);
  rallyState.lastHitTeam = Team.First;
  rallyState.lastHitter = hitter;
  Object.assign(partner, { x: 5, y: 13 });
  // Over the partner in 0.2 s.
  Object.assign(ball, { x: 5, y: 16, z: 1.5, velocityX: 0, velocityY: -15, velocityZ: 1 });
});

describe('isDuckDue', () => {
  it("the hitter's partner ducks under a ball about to fly over them", () => {
    expect(isDuckDue(partner)).toBe(true);
    expect(isDuckDue(hitter)).toBe(false);
  });

  it('not under one aside, high above or too low to duck', () => {
    ball.x = 5 + duck.distance + 0.1;
    expect(isDuckDue(partner)).toBe(false);
    Object.assign(ball, { x: 5, z: duck.maxZ + 0.5 });
    expect(isDuckDue(partner)).toBe(false);
    ball.z = bodyHit.height - 0.3;
    expect(isDuckDue(partner)).toBe(false);
  });

  it("not under the opponents' ball", () => {
    rallyState.lastHitTeam = Team.Second;
    expect(isDuckDue(partner)).toBe(false);
  });
});
