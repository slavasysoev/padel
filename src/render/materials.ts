// The tones of the textures: a share of light picks a tone of the material's ramp.
import { ditherSpread } from '../config/materials.js';
import { placeOf } from '../config/palette.js';
import { channelsOf, type Channels } from '../utils/color.js';
import { clamp } from '../utils/math.js';
import { bayerThreshold } from '../gfx/dither.js';

/** A material's ramp: the tones of the palette's ramp its color is on, and that color's step. */
export type MaterialRamp = { tones: Channels[]; step: number };

const ramps = new Map<string, MaterialRamp>();

export function rampOf(color: string): MaterialRamp {
  let ramp = ramps.get(color);
  if (!ramp) {
    const place = placeOf.get(color);
    if (!place) {
      throw new Error(`${color} is not a color of the palette`);
    }
    ramp = { tones: place.colors.map(channelsOf), step: place.step };
    ramps.set(color, ramp);
  }
  return ramp;
}

/**
 * The tone of `ramp` for the pixel, `shift` tones from its color (negative toward the shadows),
 * dithered into its neighbor.
 */
export function toneAt(ramp: MaterialRamp, shift: number, x: number, y: number): Channels {
  const tone = Math.round(ramp.step + shift + (bayerThreshold(x, y) - 1 / 2) * ditherSpread);
  return ramp.tones[clamp(tone, 0, ramp.tones.length - 1)];
}
