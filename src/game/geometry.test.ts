import { describe, expect, it } from 'vitest';
import { courtLength, netY } from '../config/court.js';
import {
  courtHalfOf,
  distanceToNet,
  forwardOf,
  opponentOf,
  yFromBaseline,
  yFromNet,
} from './geometry.js';

describe('geometry', () => {
  it('opponentOf swaps teams', () => {
    expect(opponentOf(0)).toBe(1);
    expect(opponentOf(1)).toBe(0);
  });

  it('courtHalfOf: bottom half is team 0, top half is team 1, the net line is team 0', () => {
    expect(courtHalfOf(netY + 1)).toBe(0);
    expect(courtHalfOf(netY - 1)).toBe(1);
    expect(courtHalfOf(netY)).toBe(0);
  });

  it('forwardOf points toward the opponent', () => {
    expect(netY + forwardOf(0)).toBeLessThan(netY);
    expect(netY + forwardOf(1)).toBeGreaterThan(netY);
  });

  it('yFromNet and yFromBaseline place points on the team own half', () => {
    expect(yFromNet(0, 3)).toBe(netY + 3);
    expect(yFromNet(1, 3)).toBe(netY - 3);
    expect(yFromBaseline(0, 2)).toBe(courtLength - 2);
    expect(yFromBaseline(1, 2)).toBe(2);
    expect(distanceToNet(yFromNet(1, 4))).toBe(4);
  });
});
