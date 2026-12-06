import { beforeEach, describe, expect, it } from 'vitest';
import { formation } from '../config/bots.js';
import { resetFormations, updateFormations, waitingYOf } from './formation.js';
import { buildPlayers } from './roster.js';
import { distanceToNet, yFromNet } from './geometry.js';
import { matchState, rallyState, teamPlayers } from './state.js';
import { Formation, GameMode, Phase, type Team } from './types.js';

function placeTeam(team: Team, distance: number): void {
  for (const player of teamPlayers(team)) {
    player.y = yFromNet(team, distance);
  }
}

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.DoublesWithBot, true);
  matchState.phase = Phase.Rally;
  resetFormations();
});

describe('a pair of bots', () => {
  it('presses when the opponents are all back', () => {
    placeTeam(0, formation.deepZone + 1);
    updateFormations();
    expect(rallyState.formations[1]).toBe(Formation.Push);
    expect(distanceToNet(waitingYOf(teamPlayers(1)[0]))).toBeCloseTo(formation.pushDistance);
  });

  it('defends when an opponent is at the net', () => {
    placeTeam(0, formation.deepZone + 1);
    teamPlayers(0)[0].y = yFromNet(0, formation.netZone - 1);
    updateFormations();
    expect(rallyState.formations[1]).toBe(Formation.Drop);
    expect(distanceToNet(waitingYOf(teamPlayers(1)[1]))).toBeCloseTo(formation.dropDistance);
  });

  it('keeps its home otherwise', () => {
    placeTeam(0, (formation.netZone + formation.deepZone) / 2);
    updateFormations();
    const bot = teamPlayers(1)[0];
    expect(rallyState.formations[1]).toBe(Formation.Hold);
    expect(waitingYOf(bot)).toBe(bot.homeY);
  });

  it('keeps its home before the rally', () => {
    placeTeam(0, formation.deepZone + 1);
    updateFormations();
    matchState.phase = Phase.Serve;
    const bot = teamPlayers(1)[0];
    expect(waitingYOf(bot)).toBe(bot.homeY);
  });
});

describe('the partner of a human', () => {
  it('stands as far from the net as the human', () => {
    matchState.isDemo = false;
    matchState.players = buildPlayers(GameMode.DoublesWithBot, false);
    const [you, bot] = teamPlayers(0);
    you.y = yFromNet(0, 5);
    expect(distanceToNet(waitingYOf(bot))).toBeCloseTo(5);
    you.y = yFromNet(0, 1);
    expect(distanceToNet(waitingYOf(bot))).toBeCloseTo(formation.pushDistance);
    you.y = yFromNet(0, 9.5);
    expect(distanceToNet(waitingYOf(bot))).toBeCloseTo(formation.dropDistance);
  });
});
