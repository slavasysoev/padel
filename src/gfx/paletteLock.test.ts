import { describe, expect, it } from 'vitest';
import { palette, ramps } from '../config/palette.js';
import { channelsOf } from '../utils/color.js';
import { lockPixels } from './paletteLock.js';

const opaqueOf = (color: string): number[] => [...channelsOf(color), 255];

function locked(pixels: number[][], steps = 0, light?: number[][]): number[] {
  const data = new Uint8ClampedArray(pixels.flat());
  lockPixels(data, steps, light && new Uint8ClampedArray(light.flat()));
  return [...data];
}

describe('lockPixels', () => {
  it('keeps the colors of the palette as they are', () => {
    const pixels = ramps.flatMap((ramp) => palette[ramp].map(opaqueOf));
    expect(locked(pixels)).toEqual(pixels.flat());
  });

  it('turns any other color into the nearest of the palette, opaque, and leaves clear ones', () => {
    const pixels = [
      [255, 255, 255, 255],
      [0, 0, 0, 128],
      [10, 200, 30, 0],
    ];
    expect(locked(pixels)).toEqual([
      ...opaqueOf(palette.gray[9]),
      ...opaqueOf(palette.gray[0]),
      10,
      200,
      30,
      0,
    ]);
  });

  it('darkens a color down its own ramp, stopping at its darkest', () => {
    const pixels = [opaqueOf(palette.green[4]), opaqueOf(palette.red[1])];
    expect(locked(pixels, 2)).toEqual([...opaqueOf(palette.green[2]), ...opaqueOf(palette.red[0])]);
  });

  it('darkens by the light: fully in black, not at all in white or where it is clear', () => {
    const pixels = [
      opaqueOf(palette.blue[5]),
      opaqueOf(palette.blue[5]),
      opaqueOf(palette.blue[5]),
    ];
    const light = [
      [0, 0, 0, 255],
      [255, 255, 255, 255],
      [0, 0, 0, 0],
    ];
    expect(locked(pixels, 3, light)).toEqual([
      ...opaqueOf(palette.blue[2]),
      ...opaqueOf(palette.blue[5]),
      ...opaqueOf(palette.blue[5]),
    ]);
  });
});
