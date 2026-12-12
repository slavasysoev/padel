// Seeing through: a color seen through is mixed with what is under it by its alpha. The Bayer
// pattern is left for mixing neighboring steps of a ramp into crisp pixels.
import type { Paint, TranslucentColor } from '../config/palette.js';
import { clamp, modulo } from '../utils/math.js';
import { channelsOf } from '../utils/color.js';
import { contextOf, createCanvas, opaque } from './canvas.js';
import { bakePixels } from './paint.js';

const hexRadix = 16;
/** 4×4 Bayer matrix, one hex digit a cell: the order in which pixels fill in as a color thickens. */
const bayer = ['082a', 'c4e6', '3b19', 'f7d5'];
const bayerSize = bayer.length;
const bayerCells = bayerSize * bayerSize;

/** Each cell's place in the order, 0..1, row by row: looked up for every pixel baked. */
const thresholds = bayer.map((row) =>
  Array.from({ length: bayerSize }, (_, x) => (parseInt(row[x], hexRadix) + 1 / 2) / bayerCells),
);

/**
 * The pixel's place in the Bayer pattern's order, 0..1: added to a brightness scaled to steps
 * before flooring, it mixes neighboring steps into crisp pixels.
 */
export function bayerThreshold(x: number, y: number): number {
  return thresholds[modulo(y, bayerSize)][modulo(x, bayerSize)];
}

/**
 * Alphas are told apart this finely: what is made for an alpha (a fill, a glow, an image seen
 * through) is made once for each step.
 */
const alphaSteps = 32;

/** `alpha` to the nearest step. */
function steppedAlpha(alpha: number): number {
  return clamp(Math.round(alpha * alphaSteps), 0, alphaSteps) / alphaSteps;
}

/** The same for paints that look the same: the alpha counts only to its step. */
export function keyOf(paint: Paint): string {
  return typeof paint === 'string' ? paint : `${paint.color}|${steppedAlpha(paint.alpha)}`;
}

const fills = new Map<string, string>();

/** The fill style of the paint: its color, with its alpha if seen through. */
export function fillOf(paint: Paint): string {
  if (typeof paint === 'string') {
    return paint;
  }
  const key = keyOf(paint);
  let fill = fills.get(key);
  if (!fill) {
    const [red, green, blue] = channelsOf(paint.color);
    fill = `rgba(${red}, ${green}, ${blue}, ${steppedAlpha(paint.alpha)})`;
    fills.set(key, fill);
  }
  return fill;
}

/** The paint seen `share` 0..1 as much. */
export function fadedBy(paint: Paint, share: number): TranslucentColor {
  if (typeof paint === 'string') {
    return { color: paint, alpha: share };
  }
  return { color: paint.color, alpha: paint.alpha * share };
}

/** image → alpha → the image seen through at it. */
const seenImages = new WeakMap<HTMLCanvasElement, Map<number, HTMLCanvasElement>>();

/** The image seen through at `alpha` 0..1; made once for each image and step of alpha. */
export function seenThrough(image: HTMLCanvasElement, alpha: number): HTMLCanvasElement {
  const stepped = steppedAlpha(alpha);
  if (stepped === 1) {
    return image;
  }
  let byAlpha = seenImages.get(image);
  if (!byAlpha) {
    byAlpha = new Map();
    seenImages.set(image, byAlpha);
  }
  let seen = byAlpha.get(stepped);
  if (!seen) {
    seen = createCanvas(image.width, image.height);
    const context = contextOf(seen);
    context.globalAlpha = stepped;
    context.drawImage(image, 0, 0);
    byAlpha.set(stepped, seen);
  }
  return seen;
}

/**
 * A glow baked into a canvas: `brightnessAt` 0..1 of each pixel, `color` seen through at
 * `alpha` of that.
 */
export function bakeGlow(
  width: number,
  height: number,
  brightnessAt: (x: number, y: number) => number,
  color: string,
  alpha: number,
): HTMLCanvasElement {
  const channels = channelsOf(color);
  const full = steppedAlpha(alpha) * opaque;
  return bakePixels({ left: 0, top: 0, width, height }, (x, y) => {
    const seen = Math.round(full * clamp(brightnessAt(x, y), 0, 1));
    return seen > 0 ? [...channels, seen] : null;
  });
}

/** An ellipse of light fading to its edge, its center in the middle of the canvas. */
export function bakeEllipseGlow(
  radiusX: number,
  radiusY: number,
  color: string,
  alpha: number,
): HTMLCanvasElement {
  return bakeGlow(
    2 * radiusX + 1,
    2 * radiusY + 1,
    (x, y) => 1 - Math.hypot((x - radiusX) / radiusX, (y - radiusY) / radiusY),
    color,
    alpha,
  );
}
