import { colors } from '../config/render.js';
import type { Point } from '../utils/geometry.js';
import { fullTurn } from '../utils/math.js';
import { drawingContext, setFrameTransform } from './canvas.js';
import type { Paint } from '../config/palette.js';
import { fillOf } from './dither.js';
import { frame } from './frame.js';
import { inLight } from './shade.js';
import { projectToScreen } from './projection.js';

/** Scanlines are sampled at the middle of a pixel row. */
const pixelCenterOffset = 0.5;
/**
 * Fills the rectangle with the paint, as the scene's light already shows it, at whole pixels: a
 * fraction would blur its edges.
 */
function fillArea(atX: number, atY: number, width: number, height: number, paint: Paint): void {
  drawingContext.fillStyle = fillOf(paint);
  drawingContext.fillRect(Math.round(atX), Math.round(atY), width, height);
}

export function drawRectangle(
  x: number,
  y: number,
  width: number,
  height: number,
  color: Paint,
): void {
  // Whole pixels at both edges: a fraction would blur an edge.
  const left = Math.round(x);
  const top = Math.round(y);
  fillArea(left, top, Math.round(x + width) - left, Math.round(y + height) - top, inLight(color));
}

/**
 * Bresenham line — no anti-aliasing; `thickness` grows it right and down.
 * `dash` — optional pattern in pixels along the line: drawn, then skipped.
 */
export function drawLine(
  from: Point,
  to: Point,
  color: Paint,
  thickness = 1,
  dash?: { drawn: number; skipped: number },
): void {
  let x = Math.round(from[0]);
  let y = Math.round(from[1]);
  const endX = Math.round(to[0]);
  const endY = Math.round(to[1]);
  const paint = inLight(color);
  const deltaX = Math.abs(endX - x);
  const deltaY = -Math.abs(endY - y);
  const stepX = x < endX ? 1 : -1;
  const stepY = y < endY ? 1 : -1;
  let error = deltaX + deltaY;
  for (let pixel = 0; ; pixel++) {
    if (!dash || pixel % (dash.drawn + dash.skipped) < dash.drawn) {
      fillArea(x, y, thickness, thickness, paint);
    }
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

/**
 * Fills the rectangles `addRects` adds to the path with the paint in one go: a canvas keeps what is
 * drawn on it as a list of calls, and a long list costs every time the canvas is drawn.
 */
function fillRects(paint: Paint, addRects: () => void): void {
  drawingContext.beginPath();
  addRects();
  drawingContext.fillStyle = fillOf(paint);
  drawingContext.fill();
}

/** Scanline fill of a convex polygon — crisp pixel edges. */
export function fillPolygon(
  points: Point[],
  color: Paint,
  pattern?: (x: number, y: number) => boolean,
): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minY = Math.min(minY, point[1]);
    maxY = Math.max(maxY, point[1]);
  }
  fillRects(inLight(color), () => {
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
        drawingContext.rect(startX, y, endX - startX, 1);
      } else {
        for (let x = startX; x < endX; x++) {
          if (pattern(x, y)) {
            drawingContext.rect(x, y, 1, 1);
          }
        }
      }
    }
  });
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
      fillArea(x + column, y + row, 1, 1, inLight(palette[key]));
    }
  }
}

/** Single-color bitmap from strings: '#' is a filled cell of `scale` x `scale` pixels. */
export function drawBitmap(
  rows: readonly string[],
  color: Paint,
  x: number,
  y: number,
  scale = 1,
): void {
  const paint = inLight(color);
  for (let row = 0; row < rows.length; row++) {
    for (let column = 0; column < rows[row].length; column++) {
      if (rows[row][column] === '#') {
        fillArea(x + column * scale, y + row * scale, scale, scale, paint);
      }
    }
  }
}

/** Framed panel: a dark outline, a colored border and the background inside. */
export function drawPanel(
  x: number,
  y: number,
  width: number,
  height: number,
  background: string,
  border: string,
): void {
  drawRectangle(x - 1, y - 1, width + 2, height + 2, colors.outline);
  drawRectangle(x, y, width, height, border);
  drawRectangle(x + 1, y + 1, width - 2, height - 2, background);
}

/** Pixel disc of radius `radius` around (centerX, centerY). */
export function fillCircle(centerX: number, centerY: number, radius: number, color: Paint): void {
  fillEllipse(centerX, centerY, radius, radius, color);
}

/** Pixel ellipse with half-axes radiusX and radiusY. */
export function fillEllipse(
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  color: Paint,
): void {
  const x = Math.round(centerX);
  const y = Math.round(centerY);
  fillRects(inLight(color), () => {
    for (let row = -radiusY; row <= radiusY; row++) {
      const halfWidth = Math.round(
        radiusX * Math.sqrt(Math.max(0, 1 - (row * row) / (radiusY * radiusY))),
      );
      // A radius may be a fraction, the rows may not.
      drawingContext.rect(x - halfWidth, y + Math.round(row), halfWidth * 2 + 1, 1);
    }
  });
}

/** A round lump of foliage (or cloud): center and radius, pixels. */
export type Blob = { x: number; y: number; radius: number };

// Foliage shading: each layer is a shifted, shrunk copy of the blobs.
const foliageShadow = { x: 2, y: 3, shrink: 0 };
const foliageMiddle = { x: 1, y: 1, shrink: 1 };
const foliageLight = { x: -1, y: -1, shrink: 3 };
const foliageHighlight = { x: -3, y: -3, shrink: 7 };

/**
 * Layered blobs lit from the top left: trees, bushes and clouds.
 * palette: shadow, middle, light, highlight.
 */
export function drawFoliage(blobs: readonly Blob[], palette: readonly string[]): void {
  const layers = [foliageShadow, foliageMiddle, foliageLight, foliageHighlight];
  layers.forEach((layer, layerIndex) => {
    for (const blob of blobs) {
      const radius = blob.radius - layer.shrink;
      // The light layer is never dropped: small blobs keep a 1-pixel highlight.
      const shownRadius = layer === foliageLight ? Math.max(1, radius) : radius;
      if (shownRadius > 0) {
        fillCircle(blob.x + layer.x, blob.y + layer.y, shownRadius, palette[layerIndex]);
      }
    }
  });
}

/** Width of a cross, pixels: an arm of a pixel each way from the center. */
const crossSize = 3;

/** A plus centered on (x, y): a sparkle or a bright star. */
export function drawCross(x: number, y: number, color: Paint): void {
  drawRectangle(x - 1, y, crossSize, 1, color);
  drawRectangle(x, y - 1, 1, crossSize, color);
}

/** The whole frame in one paint, whatever the transform; for flashes and tints. */
export function fillScreen(paint: Paint): void {
  drawingContext.save();
  setFrameTransform();
  drawRectangle(frame.left, frame.top, frame.width, frame.height, paint);
  drawingContext.restore();
}

/**
 * A dotted ring on the floor around (x, y) of `radius` m: `points` dots `width` pixels wide, their
 * colors cycling through `palette`.
 */
export function drawFloorRing(
  x: number,
  y: number,
  radius: number,
  points: number,
  palette: readonly Paint[],
  width = 1,
): void {
  for (let point = 0; point < points; point++) {
    const angle = (point / points) * fullTurn;
    const [screenX, screenY] = projectToScreen(
      x + Math.cos(angle) * radius,
      y + Math.sin(angle) * radius,
      0,
    );
    drawRectangle(screenX, screenY, width, 1, palette[point % palette.length]);
  }
}
