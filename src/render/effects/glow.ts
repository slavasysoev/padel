// Light and bent air for the effects: dithered glows painted over the scene, blazes of rays and
// the rings of a shockwave. All in screen pixels, but the floor's pool of light.
import type { TranslucentColor } from '../../config/palette.js';
import { drawingContext } from '../../gfx/canvas.js';
import { bakeEllipseGlow, fadedBy, keyOf } from '../../gfx/dither.js';
import { inLight } from '../../gfx/shade.js';
import { drawLine } from '../../gfx/primitives.js';
import { floorEllipseAt } from '../../gfx/projection.js';
import type { Position } from '../../utils/geometry.js';
import { fullTurn } from '../../utils/math.js';
import { hashRandom } from '../../utils/random.js';

/** A blaze of light; `colors` — its core, its light and its rays. */
export type Flare = {
  radius: number;
  rays: number;
  rayLength: number;
  turn: number;
  seed: number;
  colors: readonly string[];
  alpha: number;
};

/** A flare's core is this share of its glow. */
const coreShare = 0.45;
/** A ray starts this share of its length out, and is dashed so. */
const rayStartShare = 0.25;
const rayDash = { drawn: 3, skipped: 1 };

const sprites = new Map<string, HTMLCanvasElement>();

function glowSprite(radiusX: number, radiusY: number, paint: TranslucentColor): HTMLCanvasElement {
  const key = `${radiusX} ${radiusY} ${keyOf(paint)}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    sprite = bakeEllipseGlow(radiusX, radiusY, paint.color, paint.alpha);
    sprites.set(key, sprite);
  }
  return sprite;
}

/** A soft ellipse of the paint over what is there: smoke, mist, light. */
export function drawPuff(
  x: number,
  y: number,
  radiusX: number,
  paint: TranslucentColor,
  radiusY = radiusX,
): void {
  const across = Math.max(1, Math.round(radiusX));
  const down = Math.max(1, Math.round(radiusY));
  drawingContext.drawImage(
    glowSprite(across, down, inLight(paint)),
    Math.round(x) - across,
    Math.round(y) - down,
  );
}

/** Light lying on the floor around the point, `radius` m. */
export function drawFloorGlow(at: Position, radius: number, color: string, alpha: number): void {
  const { x, y, radiusX, radiusY } = floorEllipseAt(at, radius);
  drawPuff(x, y, radiusX, { color, alpha }, radiusY);
}

export function drawFlare(x: number, y: number, flare: Flare): void {
  const { radius, rays, rayLength, turn, seed, colors, alpha } = flare;
  drawPuff(x, y, radius, { color: colors[1], alpha });
  drawPuff(x, y, radius * coreShare, { color: colors[0], alpha });
  for (let ray = 0; ray < rays; ray++) {
    const angle = ((ray + hashRandom(seed, ray)) / rays) * fullTurn + turn;
    const length = (rayLength * (1 + hashRandom(ray, seed))) / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    drawLine(
      [x + cos * length * rayStartShare, y + sin * length * rayStartShare],
      [x + cos * length, y + sin * length],
      fadedBy(colors[2], alpha),
      1,
      rayDash,
    );
  }
}

/** Half the width of the ellipse's row `row` pixels from its middle row, whole pixels. */
function halfWidthAt(row: number, radiusX: number, radiusY: number): number {
  return Math.round(radiusX * Math.sqrt(Math.max(0, 1 - (row * row) / (radiusY * radiusY))));
}

/**
 * Clips to the ring between the ellipse and its `innerShare` copy, in whole pixels: a curved clip
 * would blur its edge into colors off the palette.
 */
function clipToRing(
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  innerShare: number,
): void {
  const x = Math.round(centerX);
  const y = Math.round(centerY);
  const innerY = radiusY * innerShare;
  drawingContext.beginPath();
  for (let row = -Math.round(radiusY); row <= Math.round(radiusY); row++) {
    const outer = halfWidthAt(row, radiusX, radiusY);
    const inner = Math.abs(row) < innerY ? halfWidthAt(row, radiusX * innerShare, innerY) : -1;
    // Left of the hole and right of it; a row past the hole is one span.
    drawingContext.rect(x - outer, y + row, outer - inner, 1);
    drawingContext.rect(x + inner + 1, y + row, outer - inner, 1);
  }
  drawingContext.clip();
}

/**
 * The air bent by a shockwave: what is drawn within a ring `width` pixels wide, `radiusX` by
 * `radiusY` out from the point, is magnified `strength` from it.
 */
export function drawWave(
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  width: number,
  strength: number,
): void {
  if (radiusX <= width || radiusY <= 1) {
    return;
  }
  const innerShare = 1 - width / radiusX;
  drawingContext.save();
  clipToRing(x, y, radiusX, radiusY, innerShare);
  const scale = 1 + strength;
  const { e: shiftX, f: shiftY } = drawingContext.getTransform();
  drawingContext.drawImage(
    drawingContext.canvas,
    x + shiftX - radiusX,
    y + shiftY - radiusY,
    2 * radiusX,
    2 * radiusY,
    x - radiusX * scale,
    y - radiusY * scale,
    2 * radiusX * scale,
    2 * radiusY * scale,
  );
  drawingContext.restore();
}
