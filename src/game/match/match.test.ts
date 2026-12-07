import { describe, expect, it } from 'vitest';
import { kitColors, opponentAdjectives, opponentNouns } from '../../config/opponents.js';
import { startMatch } from './match.js';
import { matchState } from '../state.js';
import { GameMode } from '../types.js';

function nameParts(): string[] {
  return matchState.opponents.name.split(' ');
}

describe("the bots' team", () => {
  it('has fifty different adjectives and nouns', () => {
    expect(new Set(opponentAdjectives).size).toBe(50);
    expect(new Set(opponentNouns).size).toBe(50);
  });

  it('is named after several animals in doubles, in a kit of the listed colors', () => {
    startMatch(GameMode.DoublesWithBot, false);
    const [adjective, noun] = nameParts();
    expect(opponentAdjectives).toContain(adjective);
    expect(noun.endsWith('S')).toBe(true);
    expect(opponentNouns).toContain(noun.slice(0, -1));
    expect(kitColors).toContain(matchState.opponents.shirt);
    expect(kitColors).toContain(matchState.opponents.shorts);
  });

  it('is named after one animal in singles', () => {
    startMatch(GameMode.Singles, false);
    expect(opponentNouns).toContain(nameParts()[1]);
  });
});
