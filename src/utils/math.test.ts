import { describe, expect, it } from 'vitest';
import { degreesToRadians, linearInterpolation, radiansToDegrees } from './math.js';

describe('math', () => {
  it('converts degrees and radians both ways', () => {
    expect(degreesToRadians(180)).toBeCloseTo(Math.PI);
    expect(radiansToDegrees(Math.PI / 2)).toBeCloseTo(90);
    expect(radiansToDegrees(degreesToRadians(37))).toBeCloseTo(37);
  });

  it('linearInterpolation hits the ends and the middle', () => {
    expect(linearInterpolation(2, 6, 0)).toBe(2);
    expect(linearInterpolation(2, 6, 1)).toBe(6);
    expect(linearInterpolation(2, 6, 0.5)).toBe(4);
  });
});
