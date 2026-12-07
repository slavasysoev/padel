import { describe, expect, it } from 'vitest';
import { rituals } from '../../config/render.js';
import { isWipingBrow } from './reactions.js';

describe('isWipingBrow', () => {
  it('wipes for the wipe time once a period', () => {
    expect(isWipingBrow(0, 0)).toBe(true);
    expect(isWipingBrow(rituals.wipeTime + 0.1, 0)).toBe(false);
    expect(isWipingBrow(rituals.period + 0.1, 0)).toBe(true);
  });

  it('the players take turns', () => {
    expect(isWipingBrow(0, 1)).toBe(false);
    expect(isWipingBrow(rituals.period - rituals.stagger, 1)).toBe(true);
  });
});
