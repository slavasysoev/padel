// Darker in the palette's colors: each color steps down its own ramp, so nothing is mixed. The
// scene's light takes whatever is drawn in it `sceneShade` steps down.
import { type Paint, placeOf, type DitheredColor } from '../config/palette.js';
import { channelsOf, hexOf } from '../utils/color.js';
import { alphaByte, createCanvas, pixelsOf, putPixels, sceneShade } from './canvas.js';

const byteBits = 8;
const byteMask = 0xff;
const alphaShift = alphaByte * byteBits;
const alphaMask = byteMask << alphaShift;

/** The color `steps` down its ramp, the darkest staying; a color of no ramp stays as it is. */
export function darkerBy(color: string, steps: number): string {
  const place = placeOf.get(color);
  return place ? place.colors[Math.max(0, place.step - steps)] : color;
}

/** image → steps → the image that much darker. */
const darkened = new WeakMap<HTMLCanvasElement, Map<number, HTMLCanvasElement>>();

/** The image with each color `steps` down its ramp; made once for each image and steps. */
export function darkenedOf(image: HTMLCanvasElement, steps: number): HTMLCanvasElement {
  if (steps === 0) {
    return image;
  }
  let bySteps = darkened.get(image);
  if (!bySteps) {
    bySteps = new Map();
    darkened.set(image, bySteps);
  }
  let darker = bySteps.get(steps);
  if (!darker) {
    darker = createCanvas(image.width, image.height);
    const pixels = new ImageData(new Uint8ClampedArray(pixelsOf(image).data), image.width);
    // A pixel reads 0xAABBGGRR on every platform the game runs on.
    const words = new Uint32Array(pixels.data.buffer);
    // A picture has few colors and many pixels: each color is looked up once.
    const darkerWords = new Map<number, number>();
    for (let index = 0; index < words.length; index++) {
      const word = words[index];
      if (word >>> alphaShift === 0) {
        continue;
      }
      let darkerWord = darkerWords.get(word);
      if (darkerWord === undefined) {
        darkerWord = darkerWordOf(word, steps);
        darkerWords.set(word, darkerWord);
      }
      words[index] = darkerWord;
    }
    putPixels(darker, pixels);
    bySteps.set(steps, darker);
  }
  return darker;
}

/** The pixel word `steps` down its color's ramp, its alpha kept. */
function darkerWordOf(word: number, steps: number): number {
  const channels = [0, 1, 2].map((byte) => (word >>> (byte * byteBits)) & byteMask);
  const [red, green, blue] = channelsOf(darkerBy(hexOf(channels), steps));
  return ((word & alphaMask) | (blue << (2 * byteBits)) | (green << byteBits) | red) >>> 0;
}

/** The paint as the scene's light shows it. */
export function inLight(paint: string): string;
export function inLight(paint: DitheredColor): DitheredColor;
export function inLight(paint: Paint): Paint;
export function inLight(paint: Paint): Paint {
  if (sceneShade === 0) {
    return paint;
  }
  if (typeof paint === 'string') {
    return darkerBy(paint, sceneShade);
  }
  return { color: darkerBy(paint.color, sceneShade), alpha: paint.alpha };
}

/** A baked image as the scene's light shows it. */
export function imageInLight(image: HTMLCanvasElement): HTMLCanvasElement {
  return darkenedOf(image, sceneShade);
}
