// Headless bot matches for the ability balance check (scripts/balance.mjs): no screen, no keys.
import { Arena, arenaChoices } from '../../config/arenas.js';
import { difficulties, partnerDifficultyIndex } from '../../config/bots.js';
import { teams } from '../courtGeometry.js';
import { startMatch } from './match.js';
import { makePlayer } from '../players/players.js';
import { setupServe } from '../shots/serve.js';
import { setsWonBy } from '../rules/stakes.js';
import { matchState, menuState } from '../state.js';
import { update } from './update.js';
import { type Ability, GameMode, Team, noInput } from '../types.js';

const framesPerSecond = 60;
const frameTime = 1 / framesPerSecond;

/**
 * Plays one set of bots of one skill and tells who won it: a whole match would widen every edge
 * and take longer. `abilities` are those of each player, in the order of the players: two for
 * singles, four (two a team) for doubles.
 */
export function playBotSet(abilities: Ability[][]): Team {
  // The abilities are priced for the Earth's gravity.
  menuState.arenaIndex = arenaChoices.indexOf(Arena.Club);
  startMatch(GameMode.DoublesWithBot, true);
  if (abilities.length === teams.length) {
    matchState.players = teams.map((team) =>
      makePlayer({
        team,
        indexInTeam: 0,
        difficulty: difficulties[partnerDifficultyIndex],
        hasPartner: false,
      }),
    );
  }
  // Straight to the first serve, without the intro.
  setupServe();
  matchState.players.forEach((player, index) => {
    player.abilities = abilities[index].map((ability) => ({ ability, cooldownRemaining: 0 }));
  });
  while (matchState.setScores.length === 0) {
    update(frameTime, noInput);
  }
  return setsWonBy(Team.First) > 0 ? Team.First : Team.Second;
}
