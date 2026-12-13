import { describe, expect, it } from 'vitest';
import { courtLength, netY } from '../config/court.js';
import {
  courtHalfOf,
  distanceToNet,
  forwardOf,
  opponentOf,
  yFromBaseline,
  yFromNet,
} from './courtGeometry.js';
import { Team } from './types.js';

describe('geometry', () => {
  it('opponentOf swaps teams', () => {
    expect(opponentOf(Team.First)).toBe(Team.Second);
    expect(opponentOf(Team.Second)).toBe(Team.First);
  });

  it('courtHalfOf: the first team has the bottom half and the net line, the second the top', () => {
    expect(courtHalfOf(netY + 1)).toBe(Team.First);
    expect(courtHalfOf(netY - 1)).toBe(Team.Second);
    expect(courtHalfOf(netY)).toBe(Team.First);
  });

  it('forwardOf points toward the opponent', () => {
    expect(netY + forwardOf(Team.First)).toBeLessThan(netY);
    expect(netY + forwardOf(Team.Second)).toBeGreaterThan(netY);
  });

  it('yFromNet and yFromBaseline place points on the team own half', () => {
    expect(yFromNet(Team.First, 3)).toBe(netY + 3);
    expect(yFromNet(Team.Second, 3)).toBe(netY - 3);
    expect(yFromBaseline(Team.First, 2)).toBe(courtLength - 2);
    expect(yFromBaseline(Team.Second, 2)).toBe(2);
    expect(distanceToNet(yFromNet(Team.Second, 4))).toBe(4);
  });
});
