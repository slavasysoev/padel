// Pictures drawn by the artist, from assets/: LibreSprite files, a folder of them a venue, a layer
// of a picture for each depth the game draws at. Each file starts loading when its module asks for
// it, and the game starts once all have loaded.

import { hexOf } from '../utils/color.js';
import { readAseLayers } from './aseFile.js';
import { alphaByte, contextOf, createCanvas, pixelBytes, pixelsOf, putPixels } from './canvas.js';

const loading: Promise<void>[] = [];

/**
 * The .ase file at `url`: gives a layer of it by name, a canvas ready to draw once `picturesLoaded`
 * resolves. Ask for the layers when the module loads: a file without one of them fails the start.
 */
export function aseLayers(url: string): (name: string) => HTMLCanvasElement {
  const canvases = new Map<string, HTMLCanvasElement>();
  loading.push(
    (async () => {
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
      const layers = await readAseLayers(bytes);
      for (const [name, canvas] of canvases) {
        const layer = layers.get(name);
        if (!layer) {
          throw new Error(`${url} has no layer ${name}`);
        }
        canvas.width = layer.width;
        canvas.height = layer.height;
        const image = new ImageData(layer.data.slice(), layer.width, layer.height);
        putPixels(canvas, image);
      }
    })(),
  );
  return (name) => {
    let canvas = canvases.get(name);
    if (!canvas) {
      canvas = createCanvas(1, 1);
      canvases.set(name, canvas);
    }
    return canvas;
  };
}

export async function picturesLoaded(): Promise<void> {
  await Promise.all(loading);
}

/** What is drawn on a layer: the smallest image holding its pixels, and where it lies in the layer. */
export type DrawnPart = { image: HTMLCanvasElement; x: number; y: number };

/** The drawn part of a layer, once the pictures have loaded: of a thing that moves, drawn in its place. */
export function drawnPartOf(layer: HTMLCanvasElement): DrawnPart {
  const { data, width, height } = pixelsOf(layer);
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * pixelBytes + alphaByte] > 0) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
  }
  if (right < 0) {
    throw new Error('the layer has nothing drawn on it');
  }
  const image = createCanvas(right - left + 1, bottom - top + 1);
  contextOf(image).drawImage(layer, -left, -top);
  return { image, x: left, y: top };
}

/**
 * A picture read back into rows of keys, once the pictures have loaded, for the code that reshapes
 * it: a clear pixel is '.', a drawn one its color's key in `keys`, or '#' without them.
 */
export function rowsOf(image: HTMLCanvasElement, keys?: Record<string, string>): string[] {
  const { data, width, height } = pixelsOf(image);
  return Array.from({ length: height }, (_, y) => {
    let row = '';
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * pixelBytes;
      if (data[at + alphaByte] === 0) {
        row += '.';
      } else if (!keys) {
        row += '#';
      } else {
        const color = hexOf([data[at], data[at + 1], data[at + 2]]);
        const key = keys[color] as string | undefined;
        if (!key) {
          throw new Error(`the picture has a color ${color} it may not have`);
        }
        row += key;
      }
    }
    return row;
  });
}
