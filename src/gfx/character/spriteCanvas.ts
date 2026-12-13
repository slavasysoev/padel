import type { Position } from '../../utils/geometry.js';
import { channelsOf } from '../../utils/color.js';
import { spriteRims } from '../../config/palettes.js';
import { opaque, pixelBytes } from '../canvas.js';
import { spriteGrid } from './types.js';
import { linearInterpolation } from '../../utils/math.js';
import type { Projected } from './view.js';

export type Shape = { x: number; y: number; width: number; height: number };
/** |u|^exponent + |v|^exponent ≤ 1: 2 — an ellipse, more — squarer. */
type Oval = { x: number; y: number; radiusX: number; radiusY: number; exponent: number };
/** A level of the torso drawn in the sprite: its center and half its width. */
export type Section = Position & { halfWidth: number };
/** Spacing of the points a solid shape is drawn with, sprite units. */
export const sampleStep = 0.4;

/** Each color's RGBA bytes, to put a sprite at once. */
const colorBytes = new Map<string, Uint8ClampedArray>();

function bytesOf(color: string): Uint8ClampedArray {
  let bytes = colorBytes.get(color);
  if (!bytes) {
    bytes = new Uint8ClampedArray([...channelsOf(color), opaque]);
    colorBytes.set(color, bytes);
  }
  return bytes;
}

function isInGrid(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < spriteGrid.width && y < spriteGrid.height;
}

/** The color of a body at its edge facing the light. */
export function litEdge(color: string): string {
  const rim = spriteRims[color] as string | undefined;
  if (!rim) {
    throw new Error(`${color} is not a color of the palette`);
  }
  return rim;
}

/** Pixel grid of colors (null — transparent) with shape helpers in sprite units. */
export class SpriteCanvas {
  readonly pixels: (string | null)[] = new Array<string | null>(
    spriteGrid.width * spriteGrid.height,
  ).fill(null);

  constructor(readonly scale: number) {}

  box(shape: Shape, color: string): void {
    const left = Math.round(shape.x * this.scale);
    const right = Math.max(Math.round((shape.x + shape.width) * this.scale), left + 1);
    const top = Math.round(shape.y * this.scale);
    const bottom = Math.max(Math.round((shape.y + shape.height) * this.scale), top + 1);
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        this.set(spriteGrid.originX + x, spriteGrid.originY + y, color);
      }
    }
  }

  /**
   * Filled oval; colorAt picks the color by the position inside it (u, v in -1..1), null leaves
   * the pixel as it is.
   */
  oval(oval: Oval, colorAt: (u: number, v: number) => string | null): void {
    const centerX = oval.x * this.scale;
    const centerY = oval.y * this.scale;
    const radiusX = oval.radiusX * this.scale;
    const radiusY = oval.radiusY * this.scale;
    for (let y = Math.floor(centerY - radiusY); y <= Math.ceil(centerY + radiusY); y++) {
      for (let x = Math.floor(centerX - radiusX); x <= Math.ceil(centerX + radiusX); x++) {
        const u = (x + 1 / 2 - centerX) / radiusX;
        const v = (y + 1 / 2 - centerY) / radiusY;
        if (Math.abs(u) ** oval.exponent + Math.abs(v) ** oval.exponent > 1) {
          continue;
        }
        const color = colorAt(u, v);
        if (color) {
          this.set(spriteGrid.originX + x, spriteGrid.originY + y, color);
        }
      }
    }
  }

  /** A trapezoid from the `top` edge down to the `bottom` one; colorAt picks the color by u, −1..1 across it. */
  band(top: Section, bottom: Section, colorAt: (u: number) => string): void {
    const topY = top.y * this.scale;
    const bottomY = bottom.y * this.scale;
    for (let y = Math.round(topY); y < Math.round(bottomY); y++) {
      const fraction = (y + 1 / 2 - topY) / (bottomY - topY);
      const centerX = linearInterpolation(top.x, bottom.x, fraction) * this.scale;
      const halfWidth = linearInterpolation(top.halfWidth, bottom.halfWidth, fraction) * this.scale;
      for (let x = Math.floor(centerX - halfWidth); x <= Math.ceil(centerX + halfWidth); x++) {
        const u = (x + 1 / 2 - centerX) / halfWidth;
        if (Math.abs(u) <= 1) {
          this.set(spriteGrid.originX + x, spriteGrid.originY + y, colorAt(u));
        }
      }
    }
  }

  /** A stroke of square dabs from one point to another. */
  stroke(from: Position, to: Position, color: string, thickness = 2): void {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 2) + 1;
    for (let step = 0; step <= steps; step++) {
      const fraction = step / steps;
      this.box(
        {
          x: from.x + (to.x - from.x) * fraction - thickness / 2,
          y: from.y + (to.y - from.y) * fraction - thickness / 2,
          width: thickness,
          height: thickness,
        },
        color,
      );
    }
  }

  /**
   * A flat disc seen at an angle: `center` + `first`·s + `second`·t for s² + t² ≤ 1. colorAt
   * picks the color by s² + t² and the pixel's column and row.
   */
  disc(
    center: Position,
    first: Position,
    second: Position,
    colorAt: (radius: number, column: number, row: number) => string,
  ): void {
    const determinant = first.x * second.y - first.y * second.x;
    if (determinant === 0) {
      return;
    }
    const extentX = Math.hypot(first.x, second.x);
    const extentY = Math.hypot(first.y, second.y);
    for (
      let y = Math.floor((center.y - extentY) * this.scale);
      y <= (center.y + extentY) * this.scale;
      y++
    ) {
      for (
        let x = Math.floor((center.x - extentX) * this.scale);
        x <= (center.x + extentX) * this.scale;
        x++
      ) {
        const offsetX = (x + 1 / 2) / this.scale - center.x;
        const offsetY = (y + 1 / 2) / this.scale - center.y;
        const along = (offsetX * second.y - offsetY * second.x) / determinant;
        const across = (first.x * offsetY - first.y * offsetX) / determinant;
        const radius = along * along + across * across;
        if (radius <= 1) {
          this.set(spriteGrid.originX + x, spriteGrid.originY + y, colorAt(radius, x, y));
        }
      }
    }
  }

  /** The pixel under a spot; colorAt picks its color by the pixel's column and row. */
  plot(spot: Position, colorAt: (column: number, row: number) => string): void {
    const column = Math.floor(spot.x * this.scale);
    const row = Math.floor(spot.y * this.scale);
    this.set(spriteGrid.originX + column, spriteGrid.originY + row, colorAt(column, row));
  }

  /** The pixel under a spot, unless `depths` (by pixel) has a nearer spot there already. */
  plotNearest(spot: Projected, depths: Map<number, number>, color: string): void {
    const x = spriteGrid.originX + Math.floor(spot.x * this.scale);
    const y = spriteGrid.originY + Math.floor(spot.y * this.scale);
    const pixel = y * spriteGrid.width + x;
    if (isInGrid(x, y) && spot.depth >= (depths.get(pixel) ?? -Infinity)) {
      depths.set(pixel, spot.depth);
      this.pixels[pixel] = color;
    }
  }

  /**
   * The body's edge that faces the light, above and to the left, is lit; every empty pixel next to
   * a filled one becomes `color`, if any. `rimOf` gives the lit edge of a color.
   */
  outline(color: string | null, rimOf: (color: string) => string = litEdge): void {
    const filled = this.pixels.slice();
    const colorAt = (x: number, y: number): string | null =>
      isInGrid(x, y) ? filled[y * spriteGrid.width + x] : null;
    // Only the filled pixels and those next to them can change: the rest of the grid is skipped.
    let left = spriteGrid.width;
    let right = -1;
    let top = spriteGrid.height;
    let bottom = -1;
    filled.forEach((own, index) => {
      if (own) {
        const x = index % spriteGrid.width;
        const y = Math.floor(index / spriteGrid.width);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    });
    for (let y = Math.max(top - 1, 0); y <= Math.min(bottom + 1, spriteGrid.height - 1); y++) {
      for (let x = Math.max(left - 1, 0); x <= Math.min(right + 1, spriteGrid.width - 1); x++) {
        const index = y * spriteGrid.width + x;
        const own = filled[index];
        if (own) {
          if (!colorAt(x - 1, y) || !colorAt(x, y - 1)) {
            this.pixels[index] = rimOf(own);
          }
          continue;
        }
        const neighbor =
          colorAt(x - 1, y) ?? colorAt(x, y - 1) ?? colorAt(x + 1, y) ?? colorAt(x, y + 1);
        if (color && neighbor) {
          this.pixels[index] = color;
        }
      }
    }
  }

  /** RGBA bytes, row by row. */
  toBytes(): Uint8ClampedArray<ArrayBuffer> {
    const bytes = new Uint8ClampedArray(spriteGrid.width * spriteGrid.height * pixelBytes);
    this.pixels.forEach((color, index) => {
      if (color) {
        bytes.set(bytesOf(color), index * pixelBytes);
      }
    });
    return bytes;
  }

  private set(x: number, y: number, color: string): void {
    if (isInGrid(x, y)) {
      this.pixels[y * spriteGrid.width + x] = color;
    }
  }
}

export type Part = { depth: number; draw: () => void };

/** The shape moved to sit around `spot`. */
export function placed(shape: Shape, spot: Position): Shape {
  return { ...shape, x: spot.x + shape.x, y: spot.y + shape.y };
}
