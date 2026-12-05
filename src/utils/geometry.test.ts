import { describe, expect, it } from 'vitest';
import { directionTo } from './geometry.js';

describe('directionTo', () => {
  it('points from one spot toward the other and measures the distance', () => {
    expect(directionTo({ x: 1, y: 1 }, { x: 4, y: 5 })).toEqual({ x: 0.6, y: 0.8, distance: 5 });
  });

  it('counts the same spot as 1 away, with no direction', () => {
    expect(directionTo({ x: 2, y: 3 }, { x: 2, y: 3 })).toEqual({ x: 0, y: 0, distance: 1 });
  });
});
