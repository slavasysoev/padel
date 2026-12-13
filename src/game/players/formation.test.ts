import { beforeEach, describe, expect, it } from 'vitest';
import { formation } from '../../config/bots.js';
import { centerX } from '../../config/court.js';
import { drive, lobSpec, type Trajectory } from '../../config/shots.js';
import { botPower, launchBall } from '../ball/power.js';
import { resetFormations, updateFormations, waitingYOf } from './formation.js';
import { buildPlayers } from '../match/roster.js';
import { rallyPlan } from '../shots/shots.js';
import { distanceToNet, yFromNet } from '../courtGeometry.js';
import { ball, matchState, rallyState, teamPlayers } from '../state.js';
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
  // A ball at rest is met nowhere: only where the players stand counts.
  Object.assign(ball, { velocityX: 0, velocityY: 0, velocityZ: 0, isOut: false });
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

describe('a ball hit deep', () => {
  /** The first team hits from its back to the opponents at the net. */
  function hitDeep(trajectory: Trajectory): void {
    placeTeam(Team.First, 8);
    placeTeam(Team.Second, 3);
    Object.assign(ball, { x: centerX, y: yFromNet(Team.First, 8), z: 0.8 });
    const plan = rallyPlan(ball, teamPlayers(Team.First)[0], trajectory, centerX, 8);
    launchBall(ball, plan, botPower(plan, 8, 0), 0);
    Object.assign(rallyState, { lastHitTeam: Team.First, isServe: false });
    updateFormations();
  }

  it('over the opponents at the net brings the pair there and sends them back', () => {
    hitDeep(lobSpec);
    expect(rallyState.formationByTeam).toEqual([Formation.Push, Formation.Drop]);
  });

  it('that they can volley changes nothing', () => {
    hitDeep(drive.normal);
    expect(rallyState.formationByTeam).toEqual([Formation.Drop, Formation.Push]);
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
