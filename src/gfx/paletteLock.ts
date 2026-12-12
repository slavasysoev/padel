// The palette holds on screen: each pixel turns into the nearest color of the palette, so whatever
// the drawing blends — light, shadows, glows — only the palette's colors are seen. Darkness takes a
// color down its own ramp, as a pixel artist shades, instead of mixing it with black.

import { palette, ramps } from '../config/palette.js';
import { type Channels, channelsOf, oklabOf } from '../utils/color.js';
import { alphaByte, opaque, pixelBytes } from './canvas.js';

/** A color is looked up by the top bits of its channels: 5 bits each, a table of 32768. */
const byteBits = 8;
const keptBits = 5;
const droppedBits = byteBits - keptBits;
const keptMask = (1 << keptBits) - 1;
/** Red, green and blue; the alpha byte sits above them. */
const channelCount = 3;
/** How bright a pixel of light looks, in 256ths: its channels weighed as the eye weighs them. */
const lumaWeights = { red: 77, green: 150, blue: 29 };

/** Every color of the palette, ramp by ramp, with its step on its ramp, dark to light. */
const entries = ramps.flatMap((ramp) => palette[ramp].map((color, step) => ({ color, step })));
/** Channel key → the index of the nearest entry. */
const nearest = buildNearest();
/** The deepest a color can go down its ramp: the longest ramp's length less one. */
const deepest = Math.max(...entries.map(({ step }) => step));
/** Steps down × entry index → that many steps down the entry's ramp, as an opaque pixel. */
const darkened = buildDarkened();

/** Locks the whole canvas to the palette, every color `steps` down its ramp. */
export function lockToPalette(context: CanvasRenderingContext2D, steps = 0): void {
  const { width, height } = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  lockPixels(image.data, steps);
  context.putImageData(image, 0, 0);
}

/**
 * Locks the canvas to the palette in the light of `light`, a canvas of the same size: where it is
 * black a color goes `darkest` steps down its ramp, where white it stays.
 */
export function lockInLight(
  context: CanvasRenderingContext2D,
  light: CanvasRenderingContext2D,
  darkest: number,
): void {
  const { width, height } = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  lockPixels(image.data, darkest, light.getImageData(0, 0, width, height).data);
  context.putImageData(image, 0, 0);
}

/**
 * Image data, red, green, blue and alpha bytes per pixel: each pixel seen turns into an opaque
 * palette color `steps` down its ramp; with `light`, image data of the same size, only as far down
 * as the light at the pixel is dark. Clear pixels stay clear.
 */
export function lockPixels(
  data: Uint8ClampedArray,
  steps: number,
  light?: Uint8ClampedArray,
): void {
  // The image data is little-endian on every platform the game runs on: a pixel reads 0xAABBGGRR.
  const pixels = new Uint32Array(data.buffer, data.byteOffset, data.length / pixelBytes);
  for (let index = 0; index < pixels.length; index++) {
    const pixel = pixels[index];
    if (pixel >>> (alphaByte * byteBits) === 0) {
      continue;
    }
    const red = (pixel >> droppedBits) & keptMask;
    const green = (pixel >> (byteBits + droppedBits)) & keptMask;
    const blue = (pixel >> (2 * byteBits + droppedBits)) & keptMask;
    const entry = nearest[(((red << keptBits) | green) << keptBits) | blue];
    const shade = light ? stepsInLight(light, index * pixelBytes, steps) : steps;
    pixels[index] = darkened[Math.min(shade, deepest) * entries.length + entry];
  }
}

/** How many steps down the light at byte `at` takes a color: `darkest` where it is black. */
function stepsInLight(light: Uint8ClampedArray, at: number, darkest: number): number {
  if (light[at + alphaByte] === 0) {
    return 0;
  }
  const luma =
    (light[at] * lumaWeights.red +
      light[at + 1] * lumaWeights.green +
      light[at + 2] * lumaWeights.blue) >>
    byteBits;
  return Math.round(((opaque - luma) * darkest) / opaque);
}

function buildNearest(): Uint8Array {
  const labs = entries.map(({ color }) => oklabOf(channelsOf(color)));
  const half = 1 << (droppedBits - 1);
  const lookup = new Uint8Array(1 << (channelCount * keptBits));
  for (let key = 0; key < lookup.length; key++) {
    const channels: Channels = [2, 1, 0].map(
      (shift) => (((key >> (shift * keptBits)) & keptMask) << droppedBits) | half,
    );
    const lab = oklabOf(channels);
    let nearestDistance = Infinity;
    labs.forEach((other, index) => {
      const distance = other.reduce((sum, value, axis) => sum + (value - lab[axis]) ** 2, 0);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        lookup[key] = index;
      }
    });
  }
  return lookup;
}

function buildDarkened(): Uint32Array {
  const lookup = new Uint32Array((deepest + 1) * entries.length);
  for (let steps = 0; steps <= deepest; steps++) {
    entries.forEach(({ step }, index) => {
      // A ramp's entries stand in a row, darkest first: going down is going back along the row.
      const [red, green, blue] = channelsOf(entries[index - Math.min(steps, step)].color);
      lookup[steps * entries.length + index] =
        ((opaque << (channelCount * byteBits)) |
          (blue << (2 * byteBits)) |
          (green << byteBits) |
          red) >>>
        0;
    });
  }
  return lookup;
}
