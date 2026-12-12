// Pictures drawn by the artist, from assets/: one LibreSprite file a venue, a layer of it for each
// depth the game draws at. Each file starts loading when its module asks for it, and the game starts
// once all have loaded.

import { readAseLayers } from './aseFile.js';
import { contextOf, createCanvas } from './canvas.js';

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
        contextOf(canvas).putImageData(image, 0, 0);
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
