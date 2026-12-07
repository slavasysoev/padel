// Headless bot matches for the ability balance check (scripts/balance.mjs): no screen, no keys.
import { Arena, arenaChoices } from '../../config/arenas.js';
import { difficulties, partnerDifficultyIndex } from '../../config/bots.js';
import { teams } from '../geometry.js';
import { startMatch } from './match.js';
import { makePlayer } from '../players/players.js';
import { setupServe } from '../shots/serve.js';
import { setsWonBy } from '../rules/stakes.js';
import { matchState, menuState } from '../state.js';
import { update } from './update.js';
import { type Ability, GameMode, Team } from '../types.js';

const framesPerSecond = 60;
const frameTime = 1 / framesPerSecond;

/**
 * Plays one set of bots of one skill and tells who won it: a whole match would widen every edge
 * and take longer. The abilities are dealt in the order of the players: two for singles, four
 * (two a team) for doubles; a player dealt null never uses theirs.
 */
export function playBotSet(abilities: (Ability | null)[]): Team {
  // The abilities are priced for the Earth's gravity.
  menuState.arenaIndex = arenaChoices.indexOf(Arena.Club);
  startMatch(GameMode.DoublesWithBot, true);
  if (abilities.length === teams.length) {
    matchState.players = teams.map((team) =>
      makePlayer(team, 0, null, 0, difficulties[partnerDifficultyIndex], false),
    );
  }
  // Straight to the first serve, without the intro.
  setupServe();
  matchState.players.forEach((player, index) => {
    const ability = abilities[index];
    if (ability === null) {
      player.abilityCooldownRemaining = Infinity;
    } else {
      player.ability = ability;
    }
  });
  while (matchState.setScores.length === 0) {
    update(frameTime);
  }
  return setsWonBy(Team.First) > 0 ? Team.First : Team.Second;
}
