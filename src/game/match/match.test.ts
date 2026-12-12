import { describe, expect, it } from 'vitest';
import { kitCount, teamAdjectives, teamNouns } from '../../config/opponents.js';
import { startMatch } from './match.js';
import { matchState } from '../state.js';
import { GameMode } from '../types.js';

function nameParts(): string[] {
  return matchState.opponents.name.split(' ');
}

describe("the bots' team", () => {
  it('has fifty different adjectives and nouns', () => {
    expect(new Set(teamAdjectives).size).toBe(50);
    expect(new Set(teamNouns).size).toBe(50);
  });

  it('is named after several animals in doubles, in one of the kits', () => {
    startMatch(GameMode.DoublesWithBot, false);
    const [adjective, noun] = nameParts();
    expect(teamAdjectives).toContain(adjective);
    expect(noun.endsWith('S')).toBe(true);
    expect(teamNouns).toContain(noun.slice(0, -1));
    for (const kit of [matchState.opponents.shirt, matchState.opponents.shorts]) {
      expect(Number.isInteger(kit) && kit >= 0 && kit < kitCount).toBe(true);
    }
  });

  it('is named after one animal in singles', () => {
    startMatch(GameMode.Singles, false);
    expect(teamNouns).toContain(nameParts()[1]);
  });
});

describe('our team', () => {
  it('is named after an adjective and an animal, like the bots', () => {
    startMatch(GameMode.DoublesWithBot, false);
    const [adjective, noun] = matchState.ownName.split(' ');
    expect(teamAdjectives).toContain(adjective);
    expect(teamNouns).toContain(noun.slice(0, -1));
  });
});
