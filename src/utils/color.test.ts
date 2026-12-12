import { describe, expect, it } from 'vitest';
import { channelsOf, colorRamp, hslOf, oklabOf, parseGimpPalette, withAlpha } from './color.js';

describe('channelsOf', () => {
  it('splits #rrggbb into red, green and blue', () => {
    expect(channelsOf('#ff8001')).toEqual([255, 128, 1]);
  });
});

describe('withAlpha', () => {
  it('keeps the color and adds the transparency', () => {
    expect(withAlpha({ color: '#ff8001', alpha: 0.5 })).toBe('rgba(255,128,1,0.5)');
  });
});

describe('parseGimpPalette', () => {
  it('groups the named colors into ramps by their steps', () => {
    const source = 'GIMP Palette\n#Colors: 3\n255 128 1\tsun1\n0 0 0\tsun0\n16 32 48 sea0\n';
    expect(parseGimpPalette(source)).toEqual({ sun: ['#000000', '#ff8001'], sea: ['#102030'] });
  });
});

describe('oklabOf', () => {
  it('matches the reference values of black, white and red', () => {
    const expectLab = (channels: number[], expected: number[]): void => {
      oklabOf(channels).forEach((value, axis) => {
        expect(value).toBeCloseTo(expected[axis], 4);
      });
    };
    expectLab([0, 0, 0], [0, 0, 0]);
    expectLab([255, 255, 255], [1, 0, 0]);
    expectLab([255, 0, 0], [0.62796, 0.22486, 0.12585]);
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
