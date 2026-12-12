import { describe, expect, it } from 'vitest';
import { kitCount } from '../../config/opponents.js';
import { kitColors } from '../../config/palettes.js';
import { startMatch } from '../../game/match/match.js';
import { matchState, teamPlayers } from '../../game/state.js';
import { GameMode } from '../../game/types.js';
import { playerLookOf } from './teamLook.js';

describe('the looks of the players', () => {
  it('have a color for each kit', () => {
    expect(kitColors).toHaveLength(kitCount);
  });

  it('stay the same through the match', () => {
    startMatch(GameMode.DoublesWithBot, true);
    const [player] = matchState.players;
    expect(playerLookOf(player)).toBe(playerLookOf(player));
  });

  it('give partners different hair', () => {
    for (let match = 0; match < 30; match++) {
      startMatch(GameMode.DoublesWithBot, true);
      for (const team of [0, 1] as const) {
        const [first, second] = teamPlayers(team).map(playerLookOf);
        expect(first.appearance.hairStyle).not.toBe(second.appearance.hairStyle);
      }
    }
  });
});
