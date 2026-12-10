import { describe, expect, it } from 'vitest';
import {
  blinkFrame,
  clamp,
  degreesToRadians,
  isBeaconOn,
  itemAt,
  linearInterpolation,
  modulo,
  radiansToDegrees,
} from './math.js';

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

  it('clamp keeps a value within the bounds', () => {
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(11, 0, 10)).toBe(10);
  });

  it('itemAt picks the item that far along the list', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(itemAt(items, 0)).toBe('a');
    expect(itemAt(items, 0.5)).toBe('c');
    expect(itemAt(items, 1)).toBe('d');
  });

  it('modulo stays from 0 up to the divisor for negative values too', () => {
    expect(modulo(7, 5)).toBe(2);
    expect(modulo(-1, 5)).toBe(4);
    expect(modulo(-5, 5)).toBe(0);
  });

  it('isBeaconOn is lit at the start of every period', () => {
    expect(isBeaconOn(0, 2, 0.25)).toBe(true);
    expect(isBeaconOn(0.6, 2, 0.25)).toBe(false);
    expect(isBeaconOn(2.4, 2, 0.25)).toBe(true);
  });

  it('blinkFrame switches between 0 and 1 fps times a second', () => {
    expect(blinkFrame(0, 2)).toBe(0);
    expect(blinkFrame(0.6, 2)).toBe(1);
    expect(blinkFrame(1.1, 2)).toBe(0);
  });
});
