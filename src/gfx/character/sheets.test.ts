import { describe, expect, it } from 'vitest';
import { palette, ramps } from '../../config/palette.js';
import { anchorColors, keyColors, keyOutline } from './sheets.js';

describe('the key colors', () => {
  it('are each one role, none a color of the game', () => {
    const keys = [
      ...[...keyColors.values()].flatMap(({ color, rim }) => [color, rim]),
      keyOutline,
      ...Object.values(anchorColors),
    ];
    expect(keys.every((key) => /^#[0-9a-f]{6}$/.test(key))).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
    const gameColors = new Set(ramps.flatMap((ramp) => palette[ramp]));
    expect(keys.filter((key) => gameColors.has(key))).toEqual([]);
  });
});
