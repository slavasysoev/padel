import { describe, expect, it } from 'vitest';
import { kitCount } from '../../config/opponents.js';
import { kitColors } from '../../config/palettes.js';
import { startMatch } from '../../game/match/match.js';
import { matchState } from '../../game/state.js';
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

  it('give each player of a match a character of their own', () => {
    for (let match = 0; match < 30; match++) {
      startMatch(GameMode.DoublesWithBot, true);
      const ids = matchState.players.map((player) => playerLookOf(player).drawn.character);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
