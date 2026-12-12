import { describe, expect, it } from 'vitest';
import { channelsOf, parseGimpPalette } from './color.js';

describe('channelsOf', () => {
  it('splits #rrggbb into red, green and blue', () => {
    expect(channelsOf('#ff8001')).toEqual([255, 128, 1]);
  });
});

describe('parseGimpPalette', () => {
  it('groups the named colors into ramps by their steps', () => {
    const source = 'GIMP Palette\n#Colors: 3\n255 128 1\tsun1\n0 0 0\tsun0\n16 32 48 sea0\n';
    expect(parseGimpPalette(source)).toEqual({ sun: ['#000000', '#ff8001'], sea: ['#102030'] });
  });
});
