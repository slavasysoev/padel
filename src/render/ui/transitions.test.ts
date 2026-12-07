import { describe, expect, it } from 'vitest';
import { motion } from '../../config/render.js';
import { curtainBarHeight, elapsedSinceChange, popOffset, slideOffset } from './transitions.js';

describe('elapsedSinceChange', () => {
  it('is not animated for the first value, counts from a change', () => {
    expect(elapsedSinceChange('a', '0', 5)).toBe(Infinity);
    expect(elapsedSinceChange('a', '0', 6)).toBe(Infinity);
    expect(elapsedSinceChange('a', '15', 7)).toBe(0);
    expect(elapsedSinceChange('a', '15', 7.5)).toBe(0.5);
  });

  it('keeps its keys apart', () => {
    elapsedSinceChange('b', '1', 0);
    elapsedSinceChange('c', '1', 0);
    expect(elapsedSinceChange('b', '2', 1)).toBe(0);
    expect(elapsedSinceChange('c', '1', 1)).toBe(Infinity);
  });
});

describe('popOffset', () => {
  it('hops up to the height and settles', () => {
    expect(popOffset(0)).toBe(0);
    expect(popOffset(motion.popTime / 2)).toBe(-motion.popHeight);
    expect(popOffset(motion.popTime)).toBe(0);
    expect(popOffset(Infinity)).toBe(0);
  });
});

describe('slideOffset', () => {
  it('starts off the screen and ends in place', () => {
    expect(slideOffset(0, 100)).toBe(-100);
    expect(slideOffset(motion.slideTime, 100)).toBe(0);
    expect(slideOffset(Infinity, 100)).toBe(0);
  });
});

describe('curtainBarHeight', () => {
  it('starts closed, opens and stays open', () => {
    expect(curtainBarHeight(0)).toBeGreaterThan(0);
    expect(curtainBarHeight(motion.curtainTime / 2)).toBeLessThan(curtainBarHeight(0));
    expect(curtainBarHeight(motion.curtainTime)).toBe(0);
    expect(curtainBarHeight(Infinity)).toBe(0);
  });
});
