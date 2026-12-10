// Painting pixel by pixel, for textures: the pixels are gathered in image data and drawn at once.
import type { Channels } from '../utils/color.js';
import type { Point, Position } from '../utils/geometry.js';
import { contextOf, createCanvas, drawingContext, opaque, pixelBytes } from './canvas.js';
import { floorPointAt, floorQuad } from './projection.js';

/**
 * The color of the pixel at (x, y), screen coordinates, with an opacity of 0..255 as an optional
 * fourth channel; null leaves it empty.
 */
export type PixelColor = (x: number, y: number) => Channels | null;

export type PixelBounds = { left: number; top: number; width: number; height: number };

/** The whole pixels covering the corners. */
export function boundsOf(corners: readonly Point[]): PixelBounds {
  const xs = corners.map((corner) => corner[0]);
  const ys = corners.map((corner) => corner[1]);
  const left = Math.floor(Math.min(...xs));
  const top = Math.floor(Math.min(...ys));
  return {
    left,
    top,
    width: Math.ceil(Math.max(...xs)) - left,
    height: Math.ceil(Math.max(...ys)) - top,
  };
}

/** A canvas of the bounds' size with the pixels painted. */
export function bakePixels(
  { left, top, width, height }: PixelBounds,
  colorAt: PixelColor,
): HTMLCanvasElement {
  const canvas = createCanvas(width, height);
  const context = contextOf(canvas);
  const image = context.createImageData(width, height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const color = colorAt(left + column, top + row);
      if (color) {
        const [red, green, blue, alpha = opaque] = color;
        image.data.set([red, green, blue, alpha], (row * width + column) * pixelBytes);
      }
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

export function paintPixels(bounds: PixelBounds, colorAt: PixelColor): void {
  if (bounds.width <= 0 || bounds.height <= 0) {
    return;
  }
  drawingContext.drawImage(bakePixels(bounds, colorAt), bounds.left, bounds.top);
}

/**
 * Paints the rectangle of the floor between x fromX..toX and y fromY..toY, meters: `colorAt` gets
 * the point of the floor seen at the pixel.
 */
export function paintFloor(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  colorAt: (point: Position, x: number, y: number) => Channels,
): void {
  paintPixels(boundsOf(floorQuad(fromX, fromY, toX, toY)), (x, y) => {
    const point = floorPointAt(x + 1 / 2, y + 1 / 2);
    const isInside = point.x >= fromX && point.x < toX && point.y >= fromY && point.y < toY;
    return isInside ? colorAt(point, x, y) : null;
  });
}
