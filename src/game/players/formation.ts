// Where the pair of bots waits for the ball: at the net to press, back to defend. Singles and
// pairs of humans keep to their home.
import { formation } from '../../config/bots.js';
import { clamp } from '../../utils/math.js';
import { distanceToNet, opponentOf, teams, yFromNet } from '../courtGeometry.js';
import { ball, matchState, rallyState, teamPlayers } from '../state.js';
import { Formation, isHuman, Phase, type Intercept, type Player, type Team } from '../types.js';
import { predictIntercepts, slackOf } from './interception.js';

/**
 * Where the team just hit to is going to meet the ball: the first point one of its players gets to
 * in time; undefined — there is none, or the ball is a fault.
 */
function predictMeeting(): Intercept | undefined {
  const team = opponentOf(rallyState.lastHitTeam);
  const intercepts = predictIntercepts({ ...ball }, team, {
    lastHitTeam: rallyState.lastHitTeam,
    bounces: 0,
    isServe: rallyState.isServe,
    isNetTouched: false,
  });
  return intercepts?.find((intercept) =>
    teamPlayers(team).some((player) => slackOf(player, intercept, player.skill.reactionDelay) <= 0),
  );
}

/** How far from the net the team's player nearest to it stands. */
function nearestToNet(team: Team): number {
  return Math.min(...teamPlayers(team).map((player) => distanceToNet(player.y)));
}

/**
 * The pair follows its own slow deep ball to the net, and drops back when lobbed there. Otherwise it
 * presses when the opponents are all back, defends when one is at the net.
 */
function formationOf(team: Team, meeting: Intercept | undefined): Formation {
  if (teamPlayers(team).length < 2) {
    return Formation.Hold;
  }
  if (meeting && distanceToNet(meeting.y) > formation.deepZone) {
    const isHitter = team === rallyState.lastHitTeam;
    if (isHitter && meeting.time >= formation.approachTime) {
      return Formation.Push;
    }
    if (!isHitter && nearestToNet(team) < formation.netZone) {
      return Formation.Drop;
    }
  }
  const nearest = nearestToNet(opponentOf(team));
  if (nearest < formation.netZone) {
    return Formation.Drop;
  }
  return nearest > formation.deepZone ? Formation.Push : Formation.Hold;
}

/** Decided as the ball is hit: the pairs don't shuffle about while it flies. */
export function updateFormations(): void {
  const meeting = predictMeeting();
  for (const team of teams) {
    rallyState.formationByTeam[team] = formationOf(team, meeting);
  }
}

export function resetFormations(): void {
  rallyState.formationByTeam = [Formation.Hold, Formation.Hold];
}

/**
 * The y a bot waits at in a rally. The partner of a human stands as far from the net as the
 * human does, within the pair's range; otherwise the pair's formation sets it.
 */
export function waitingYOf(player: Player): number {
  if (matchState.phase !== Phase.Rally) {
    return player.homeY;
  }
  const human = teamPlayers(player.team).find(isHuman);
  if (human) {
    const distance = clamp(distanceToNet(human.y), formation.pushDistance, formation.dropDistance);
    return yFromNet(player.team, distance);
  }
  const teamFormation = rallyState.formationByTeam[player.team];
  if (teamFormation === Formation.Push) {
    return yFromNet(player.team, formation.pushDistance);
  }
  if (teamFormation === Formation.Drop) {
    return yFromNet(player.team, formation.dropDistance);
  }
  return player.homeY;
}
