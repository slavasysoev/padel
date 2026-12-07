import { describe, expect, it } from 'vitest';
import { SwingPose } from '../gfx/characterSprites.js';
import { SwingStyle } from '../game/types.js';
import { strokeKeysOf } from './strokes.js';

const low = 1;
const high = 2.4;
const posesOf = (style: SwingStyle, isBackhand: boolean, contactZ: number): SwingPose[] =>
  strokeKeysOf(style, isBackhand, contactZ).map((key) => key.swing);

describe('the poses of a stroke', () => {
  it('overhead and in a dejada are their own on each side', () => {
    const styles = [
      SwingStyle.Smash,
      SwingStyle.Bandeja,
      SwingStyle.Vibora,
      SwingStyle.Rulo,
      SwingStyle.Dejada,
    ];
    for (const style of styles) {
      const forehand = posesOf(style, false, high);
      const backhand = posesOf(style, true, high);
      backhand.forEach((pose, index) => {
        expect(pose).not.toBe(forehand[index]);
      });
    }
  });

  it('for a lob at a high ball are taken back and meet it overhead', () => {
    expect(posesOf(SwingStyle.Lob, false, high).slice(0, 2)).toEqual([
      SwingPose.OverBack,
      SwingPose.OverHit,
    ]);
    expect(posesOf(SwingStyle.Lob, false, low)[0]).toBe(SwingPose.LowBack);
  });
});
