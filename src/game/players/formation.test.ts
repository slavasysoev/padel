import { beforeEach, describe, expect, it } from 'vitest';
import { formation } from '../../config/bots.js';
import { resetFormations, updateFormations, waitingYOf } from './formation.js';
import { buildPlayers } from '../match/roster.js';
import { distanceToNet, yFromNet } from '../geometry.js';
import { matchState, rallyState, teamPlayers } from '../state.js';
import { Formation, GameMode, Phase, Team } from '../types.js';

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
    placeTeam(Team.First, formation.deepZone + 1);
    updateFormations();
    expect(rallyState.formationByTeam[Team.Second]).toBe(Formation.Push);
    expect(distanceToNet(waitingYOf(teamPlayers(Team.Second)[0]))).toBeCloseTo(
      formation.pushDistance,
    );
  });

  it('defends when an opponent is at the net', () => {
    placeTeam(Team.First, formation.deepZone + 1);
    teamPlayers(Team.First)[0].y = yFromNet(Team.First, formation.netZone - 1);
    updateFormations();
    expect(rallyState.formationByTeam[Team.Second]).toBe(Formation.Drop);
    expect(distanceToNet(waitingYOf(teamPlayers(Team.Second)[1]))).toBeCloseTo(
      formation.dropDistance,
    );
  });

  it('keeps its home otherwise', () => {
    placeTeam(Team.First, (formation.netZone + formation.deepZone) / 2);
    updateFormations();
    const bot = teamPlayers(Team.Second)[0];
    expect(rallyState.formationByTeam[Team.Second]).toBe(Formation.Hold);
    expect(waitingYOf(bot)).toBe(bot.homeY);
  });

  it('keeps its home before the rally', () => {
    placeTeam(Team.First, formation.deepZone + 1);
    updateFormations();
    matchState.phase = Phase.Serve;
    const bot = teamPlayers(Team.Second)[0];
    expect(waitingYOf(bot)).toBe(bot.homeY);
  });
});

describe('the partner of a human', () => {
  it('stands as far from the net as the human', () => {
    matchState.isDemo = false;
    matchState.players = buildPlayers(GameMode.DoublesWithBot, false);
    const [you, bot] = teamPlayers(Team.First);
    you.y = yFromNet(Team.First, 5);
    expect(distanceToNet(waitingYOf(bot))).toBeCloseTo(5);
    you.y = yFromNet(Team.First, 1);
    expect(distanceToNet(waitingYOf(bot))).toBeCloseTo(formation.pushDistance);
    you.y = yFromNet(Team.First, 9.5);
    expect(distanceToNet(waitingYOf(bot))).toBeCloseTo(formation.dropDistance);
  });
});
