// Headless bot matches for the ability balance check (scripts/balance.mjs): no screen, no keys.
import { difficulties, partnerDifficultyIndex } from '../config/bots.js';
import { teams } from './geometry.js';
import { startMatch } from './match.js';
import { makePlayer } from './players.js';
import { setupServe } from './serve.js';
import { matchState } from './state.js';
import { update } from './update.js';
import { type Ability, GameMode, Phase, type Team } from './types.js';

const framesPerSecond = 60;
const frameTime = 1 / framesPerSecond;

/**
 * Plays a match of bots of one skill to the end and tells who won. The abilities are dealt in
 * the order of the players: two for singles, four (two a team) for doubles; a player dealt null
 * never uses theirs.
 */
export function playBotMatch(abilities: (Ability | null)[]): Team {
  startMatch(GameMode.DoublesWithBot, true);
  if (abilities.length === teams.length) {
    matchState.players = teams.map((team) =>
      makePlayer(team, 0, null, 0, difficulties[partnerDifficultyIndex], false),
    );
    setupServe();
  }
  matchState.players.forEach((player, index) => {
    const ability = abilities[index];
    if (ability === null) {
      player.abilityCooldownRemaining = Infinity;
    } else {
      player.ability = ability;
    }
  });
  while (matchState.phase !== Phase.GameOver) {
    update(frameTime);
  }
  return matchState.winner;
}
