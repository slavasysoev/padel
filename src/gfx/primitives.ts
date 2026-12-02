import type { Point } from '../utils/geometry.js';
import { drawingContext } from './canvas.js';

/** Scanlines are sampled at the middle of a pixel row. */
const pixelCenterOffset = 0.5;

export function drawRectangle(
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): void {
  drawingContext.fillStyle = color;
  drawingContext.fillRect(Math.round(x), Math.round(y), width, height);
}

/** Bresenham line — no anti-aliasing. */
export function drawLine(from: Point, to: Point, color: string): void {
  let x = Math.round(from[0]);
  let y = Math.round(from[1]);
  const endX = Math.round(to[0]);
  const endY = Math.round(to[1]);
  drawingContext.fillStyle = color;
  const deltaX = Math.abs(endX - x);
  const deltaY = -Math.abs(endY - y);
  const stepX = x < endX ? 1 : -1;
  const stepY = y < endY ? 1 : -1;
  let error = deltaX + deltaY;
  for (;;) {
    drawingContext.fillRect(x, y, 1, 1);
    if (x === endX && y === endY) {
      break;
    }
    const doubledError = 2 * error;
    if (doubledError >= deltaY) {
      error += deltaY;
      x += stepX;
    }
    if (doubledError <= deltaX) {
      error += deltaX;
      y += stepY;
    }
  }
}

/** Scanline fill of a convex polygon — crisp pixel edges. */
export function fillPolygon(
  points: Point[],
  color: string,
  pattern?: (x: number, y: number) => boolean,
): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minY = Math.min(minY, point[1]);
    maxY = Math.max(maxY, point[1]);
  }
  drawingContext.fillStyle = color;
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const sampleY = y + pixelCenterOffset;
    let leftEdgeX = Infinity;
    let rightEdgeX = -Infinity;
    for (let index = 0; index < points.length; index++) {
      const edgeStart = points[index];
      const edgeEnd = points[(index + 1) % points.length];
      if (
        (edgeStart[1] <= sampleY && edgeEnd[1] > sampleY) ||
        (edgeEnd[1] <= sampleY && edgeStart[1] > sampleY)
      ) {
        const x =
          edgeStart[0] +
          ((sampleY - edgeStart[1]) / (edgeEnd[1] - edgeStart[1])) * (edgeEnd[0] - edgeStart[0]);
        leftEdgeX = Math.min(leftEdgeX, x);
        rightEdgeX = Math.max(rightEdgeX, x);
      }
    }
    if (leftEdgeX > rightEdgeX) {
      continue;
    }
    const startX = Math.round(leftEdgeX);
    const endX = Math.round(rightEdgeX);
    if (!pattern) {
      drawingContext.fillRect(startX, y, endX - startX, 1);
    } else {
      for (let x = startX; x < endX; x++) {
        if (pattern(x, y)) {
          drawingContext.fillRect(x, y, 1, 1);
        }
      }
    }
  }
}

/** Sprite from strings: each character is a palette key, '.' is a transparent pixel. */
export function drawSprite(
  rows: readonly string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  flip = false,
): void {
  for (let row = 0; row < rows.length; row++) {
    const rowText = rows[row];
    const rowWidth = rowText.length;
    for (let column = 0; column < rowWidth; column++) {
      const key = rowText[flip ? rowWidth - 1 - column : column];
      if (key === '.') {
        continue;
      }
      drawingContext.fillStyle = palette[key];
      drawingContext.fillRect(x + column, y + row, 1, 1);
    }
  }
}

/** Single-color bitmap from strings: '#' is a filled cell of `scale` x `scale` pixels. */
export function drawBitmap(
  rows: readonly string[],
  color: string,
  x: number,
  y: number,
  scale = 1,
): void {
  drawingContext.fillStyle = color;
  for (let row = 0; row < rows.length; row++) {
    for (let column = 0; column < rows[row].length; column++) {
      if (rows[row][column] === '#') {
        drawingContext.fillRect(x + column * scale, y + row * scale, scale, scale);
      }
    }
  }
}

/** Framed panel for messages. */
export function drawPanel(
  x: number,
  y: number,
  width: number,
  height: number,
  background: string,
  border: string,
): void {
  drawRectangle(x, y, width, height, background);
  drawRectangle(x, y, width, 1, border);
  drawRectangle(x, y + height - 1, width, 1, border);
  drawRectangle(x, y, 1, height, border);
  drawRectangle(x + width - 1, y, 1, height, border);
}
