// The game's palette: assets/palettes/apollo.gpl, which the artist draws with in LibreSprite. Every
// color the game draws comes from it. Its colors are named after their ramp and their step on it,
// dark to light: `green0`…`green5`.

import source from '../../assets/palettes/apollo.gpl?raw';
import { parseGimpPalette } from '../utils/color.js';

export const ramps = ['blue', 'green', 'brown', 'orange', 'red', 'purple', 'gray'] as const;
export type Ramp = (typeof ramps)[number];

/** Each ramp's colors, dark to light, as '#rrggbb': `palette.green[3]`. */
export const palette = parseGimpPalette(source) as Record<Ramp, string[]>;

/**
 * A color covering `alpha` 0..1 of the pixels, in the order of the Bayer pattern: dithered
 * instead of mixed with what is under it.
 */
export type DitheredColor = { color: string; alpha: number };
/** What a shape is filled with: a color, or a dithered color. */
export type Paint = string | DitheredColor;

/** Where a color of the palette lies: its ramp's colors, dark to light, and its step on it. */
export type RampPlace = { colors: readonly string[]; step: number };

/** Each color of the palette → where it lies. */
export const placeOf: ReadonlyMap<string, RampPlace> = new Map(
  ramps.flatMap((ramp) =>
    palette[ramp].map((color, step) => [color, { colors: palette[ramp], step }] as const),
  ),
);
