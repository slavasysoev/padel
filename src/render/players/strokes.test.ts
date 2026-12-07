import { describe, expect, it } from 'vitest';
import { SwingPose } from '../../gfx/character/types.js';
import { SwingStyle } from '../../game/types.js';
import { strokeKeysOf } from './strokes.js';

const low = 1;
const high = 2.4;
const posesOf = (style: SwingStyle, isBackhand: boolean, contactZ: number): SwingPose[] =>
  strokeKeysOf(style, isBackhand, contactZ).map((key) => key.swing);

describe('the poses of a stroke', () => {
  it('overhead, in a dejada and in a lob are their own on each side', () => {
    const styles = [
      SwingStyle.Smash,
      SwingStyle.Bandeja,
      SwingStyle.Vibora,
      SwingStyle.Rulo,
      SwingStyle.Dejada,
      SwingStyle.Lob,
      SwingStyle.Slice,
      SwingStyle.Chiquita,
      SwingStyle.Bajada,
      SwingStyle.PorCuatro,
      SwingStyle.Gancho,
    ];
    for (const style of styles) {
      const lowStyles: SwingStyle[] = [
        SwingStyle.Lob,
        SwingStyle.Slice,
        SwingStyle.Chiquita,
        SwingStyle.Bajada,
      ];
      const contactZ = lowStyles.includes(style) ? low : high;
      const forehand = posesOf(style, false, contactZ);
      const backhand = posesOf(style, true, contactZ);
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
