import { describe, expect, it } from 'vitest';
import { channelsOf, colorRamp, hslOf } from './color.js';

describe('channelsOf', () => {
  it('splits #rrggbb into red, green and blue', () => {
    expect(channelsOf('#ff8001')).toEqual([255, 128, 1]);
  });
});

describe('colorRamp', () => {
  const ramp = colorRamp('#4a9a4c', 7);

  it('keeps the color in the middle', () => {
    channelsOf('#4a9a4c').forEach((channel, index) => {
      expect(Math.abs(ramp[3][index] - channel)).toBeLessThanOrEqual(1);
    });
  });

  it('goes from dark to light', () => {
    const lightness = ramp.map((tone) => hslOf(tone)[2]);
    expect(lightness).toEqual([...lightness].sort((first, second) => first - second));
  });

  it('turns the shadows of a green toward blue and its lights toward yellow', () => {
    const [middle] = hslOf(ramp[3]);
    expect(hslOf(ramp[0])[0]).toBeGreaterThan(middle);
    expect(hslOf(ramp[6])[0]).toBeLessThan(middle);
  });
});
