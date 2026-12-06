import { describe, expect, it } from 'vitest';
import { rituals } from '../config/render.js';
import { SwingPose } from '../gfx/characterSprites.js';
import { isWipingBrow, reactionPoseOf } from './reactions.js';

describe('reactionPoseOf', () => {
  it('after their own error the first player holds their head, the partner spreads their arms', () => {
    expect(reactionPoseOf(true, 0)).toBe(SwingPose.Despair);
    expect(reactionPoseOf(true, 1)).toBe(SwingPose.Shrug);
  });

  it('after a point won off them it is the other way round', () => {
    expect(reactionPoseOf(false, 0)).toBe(SwingPose.Shrug);
    expect(reactionPoseOf(false, 1)).toBe(SwingPose.Despair);
  });
});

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
