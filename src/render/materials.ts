// The tones of the textures: a share of light picks a tone of the material's ramp.
import { ditherSpread, rampTones } from '../config/materials.js';
import { colorRamp, type Channels } from '../utils/color.js';
import { clamp } from '../utils/math.js';
import { valueNoise } from '../utils/noise.js';
import { bayerThreshold } from './court/lighting.js';

const ramps = new Map<string, Channels[]>();

export function rampOf(color: string): Channels[] {
  let ramp = ramps.get(color);
  if (!ramp) {
    ramp = colorRamp(color, rampTones);
    ramps.set(color, ramp);
  }
  return ramp;
}

/**
 * The tone of `ramp` for the pixel, `shift` tones from its middle (negative toward the shadows),
 * dithered into its neighbor.
 */
export function toneAt(ramp: readonly Channels[], shift: number, x: number, y: number): Channels {
  const middle = (ramp.length - 1) / 2;
  const tone = Math.round(middle + shift + (bayerThreshold(x, y) - 1 / 2) * ditherSpread);
  return ramp[clamp(tone, 0, ramp.length - 1)];
}

/** The shift of tone of the patches `patchSize` across at the point, up to half of `patches`. */
export function patchShift(
  x: number,
  y: number,
  { patches, patchSize }: { patches: number; patchSize: number },
): number {
  return (valueNoise(x / patchSize, y / patchSize) - 1 / 2) * patches;
}
