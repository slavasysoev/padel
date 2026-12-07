// Where the pair of bots waits for the ball: at the net to press, back to defend. Singles and
// pairs of humans keep to their home.
import { formation } from '../../config/bots.js';
import { clamp } from '../../utils/math.js';
import { distanceToNet, opponentOf, teams, yFromNet } from '../geometry.js';
import { matchState, rallyState, teamPlayers } from '../state.js';
import { Formation, Phase, type Player, type Team } from '../types.js';

/** The pair presses when the opponents are all back, defends when one is at the net. */
function formationOf(team: Team): Formation {
  if (teamPlayers(team).length < 2) {
    return Formation.Hold;
  }
  const depths = teamPlayers(opponentOf(team)).map((opponent) => distanceToNet(opponent.y));
  const nearest = Math.min(...depths);
  if (nearest < formation.netZone) {
    return Formation.Drop;
  }
  return nearest > formation.deepZone ? Formation.Push : Formation.Hold;
}

/** Decided as the ball is hit: the pairs don't shuffle about while it flies. */
export function updateFormations(): void {
  for (const team of teams) {
    rallyState.formationByTeam[team] = formationOf(team);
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
  const human = teamPlayers(player.team).find((other) => other.controls);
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
