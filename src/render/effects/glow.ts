// Light and bent air for the effects: dithered glows added onto the scene, soft puffs, blazes of
// rays and the rings of a shockwave. All in screen pixels, but the floor's pool of light.
import { drawingContext } from '../../gfx/canvas.js';
import { drawLine } from '../../gfx/primitives.js';
import { floorEllipseAt } from '../../gfx/projection.js';
import type { Position } from '../../utils/geometry.js';
import { fullTurn } from '../../utils/math.js';
import { hashRandom } from '../../utils/random.js';
import { bakeEllipseGlow } from '../court/lighting.js';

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

/** Steps of a glow's opacity, mixed by dithering. */
const glowLevels = 5;
/** A flare's core is this share of its glow. */
const coreShare = 0.45;
/** A ray starts this share of its length out, and is dashed so. */
const rayStartShare = 0.25;
const rayDash = { drawn: 3, skipped: 1 };

const sprites = new Map<string, HTMLCanvasElement>();

function glowSprite(radiusX: number, radiusY: number, color: string): HTMLCanvasElement {
  const key = `${radiusX} ${radiusY} ${color}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    sprite = bakeEllipseGlow(radiusX, radiusY, color, 1, glowLevels);
    sprites.set(key, sprite);
  }
  return sprite;
}

/** A soft ellipse of `color` painted over what is there: smoke, mist. */
export function drawPuff(
  x: number,
  y: number,
  radiusX: number,
  color: string,
  alpha: number,
  radiusY = radiusX,
): void {
  const across = Math.max(1, Math.round(radiusX));
  const down = Math.max(1, Math.round(radiusY));
  drawingContext.globalAlpha = alpha;
  drawingContext.drawImage(
    glowSprite(across, down, color),
    Math.round(x) - across,
    Math.round(y) - down,
  );
  drawingContext.globalAlpha = 1;
}

/** A puff of light: it adds to what is there. */
export function drawGlow(
  x: number,
  y: number,
  radiusX: number,
  color: string,
  alpha: number,
  radiusY = radiusX,
): void {
  drawingContext.globalCompositeOperation = 'lighter';
  drawPuff(x, y, radiusX, color, alpha, radiusY);
  drawingContext.globalCompositeOperation = 'source-over';
}

/** Light lying on the floor around the point, `radius` m. */
export function drawFloorGlow(at: Position, radius: number, color: string, alpha: number): void {
  const { x, y, radiusX, radiusY } = floorEllipseAt(at, radius);
  // Painted, not added: warm light added to a blue court would come out grey.
  drawPuff(x, y, radiusX, color, alpha, radiusY);
}

export function drawFlare(x: number, y: number, flare: Flare): void {
  const { radius, rays, rayLength, turn, seed, colors, alpha } = flare;
  // Painted, not added: light added to a bright court would burn out to white.
  drawPuff(x, y, radius, colors[1], alpha);
  drawGlow(x, y, radius * coreShare, colors[0], alpha);
  drawingContext.globalAlpha = alpha;
  for (let ray = 0; ray < rays; ray++) {
    const angle = ((ray + hashRandom(seed, ray)) / rays) * fullTurn + turn;
    const length = (rayLength * (1 + hashRandom(ray, seed))) / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    drawLine(
      [x + cos * length * rayStartShare, y + sin * length * rayStartShare],
      [x + cos * length, y + sin * length],
      colors[2],
      1,
      rayDash,
    );
  }
  drawingContext.globalAlpha = 1;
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
  drawingContext.beginPath();
  drawingContext.ellipse(x, y, radiusX, radiusY, 0, 0, fullTurn);
  drawingContext.ellipse(x, y, radiusX * innerShare, radiusY * innerShare, 0, 0, fullTurn);
  drawingContext.clip('evenodd');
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
