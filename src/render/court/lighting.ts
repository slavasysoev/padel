// The venue's light over its cycle: it tints the scene, the sun turns, the floodlights shine.
import { cameraPan } from '../../config/camera.js';
import {
  colors,
  floodlightLook,
  screenHeight,
  screenWidth,
  type LightCycle,
  type LightKeyframe,
  type ShadowCaster,
} from '../../config/render.js';
import { floodlightMasts } from '../../config/venue.js';
import {
  contextOf,
  createCanvas,
  drawingContext,
  keepFrameSize,
  opaque,
  pixelBytes,
} from '../../gfx/canvas.js';
import { frame } from '../../gfx/frame.js';
import { drawRectangle } from '../../gfx/primitives.js';
import { projectToScreen } from '../../gfx/projection.js';
import { matchState } from '../../game/state.js';
import { channelsOf, mixColors } from '../../utils/color.js';
import { clamp, linearInterpolation, modulo } from '../../utils/math.js';
import type { CameraView } from '../camera.js';

const hexRadix = 16;
/** Shadows fainter than this are not drawn. */
const minShadowAlpha = 0.01;
/** The tint of full daylight: the scene is left as is. */
const white = '#ffffff';
/** 4×4 Bayer matrix, one hex digit a cell: the order in which pixels light up as a glow brightens. */
const bayer = ['082a', 'c4e6', '3b19', 'f7d5'];
const bayerCells = bayer.length * bayer.length;

/** The light of this frame. */
export const light: { tint: string; floodlights: number; shadows: ShadowCaster[] } = {
  /** Multiplies the scene: white by day. */
  tint: white,
  /** How bright the floodlights shine, 0..1. */
  floodlights: 0,
  /** The sun and the floodlights, those bright enough to cast a shadow. */
  shadows: [],
};

/** The scene's light, before it multiplies the scene. */
const lightMap = createCanvas(1, 1);
const lightContext = keepFrameSize(contextOf(lightMap));
/** The floodlights' pools at full strength, with the camera pan margin; and the glow of a lamp bank. */
let poolLayer: HTMLCanvasElement | null = null;
let halo: HTMLCanvasElement | null = null;
/** The casters behind `light.shadows`, updated in place every frame. */
const sun: ShadowCaster = { right: 0, down: 0, alpha: 0 };
const floodlightCasters: ShadowCaster[] = floodlightLook.shadows.map((shadow) => ({ ...shadow }));

/** The keyframes around `elapsed` s into the cycle, `to` mixed in over `from` by `fraction`. */
export function cyclePosition<Keyframe extends LightKeyframe>(
  cycle: LightCycle<Keyframe>,
  elapsed: number,
): { from: Keyframe; to: Keyframe; fraction: number } {
  const cycles = elapsed / cycle.period;
  const cycleFraction = cycles - Math.floor(cycles);
  const { keyframes } = cycle;
  // The last keyframe is at 1, so a later one is always found.
  const nextIndex = keyframes.findIndex((keyframe) => keyframe.at > cycleFraction);
  const from = keyframes[nextIndex - 1];
  const to = keyframes[nextIndex];
  return { from, to, fraction: (cycleFraction - from.at) / (to.at - from.at) };
}

/** Sets the light for the point of the venue's cycle the match is at. */
export function updateLight(cycle: LightCycle): void {
  const { from, to, fraction } = cyclePosition(cycle, matchState.time - matchState.startTime);
  light.tint = mixColors(from.tint, to.tint, fraction);
  light.floodlights = linearInterpolation(from.floodlights, to.floodlights, fraction);
  sun.right = linearInterpolation(from.sun.right, to.sun.right, fraction);
  sun.down = linearInterpolation(from.sun.down, to.sun.down, fraction);
  sun.alpha = linearInterpolation(from.sun.alpha, to.sun.alpha, fraction);
  light.shadows.length = 0;
  if (sun.alpha > minShadowAlpha) {
    light.shadows.push(sun);
  }
  floodlightLook.shadows.forEach((shadow, index) => {
    const caster = floodlightCasters[index];
    caster.alpha = shadow.alpha * light.floodlights;
    if (caster.alpha > minShadowAlpha) {
      light.shadows.push(caster);
    }
  });
}

/**
 * Lights the world drawn so far (the sky is drawn later): multiplies it by the tint, brightened
 * where the floodlights shine on the court, then adds the glow of the lamps.
 * Draws in the world's transform.
 */
export function drawLighting(view: CameraView): void {
  if (light.tint === white && light.floodlights <= 0) {
    return;
  }
  lightContext.setTransform(1, 0, 0, 1, 0, 0);
  lightContext.globalCompositeOperation = 'source-over';
  lightContext.globalAlpha = 1;
  lightContext.fillStyle = light.tint;
  lightContext.fillRect(0, 0, frame.width, frame.height);
  if (light.floodlights > 0) {
    poolLayer ??= buildPoolLayer();
    lightContext.globalCompositeOperation = 'lighter';
    lightContext.globalAlpha = light.floodlights;
    lightContext.drawImage(
      poolLayer,
      -frame.left - cameraPan.marginX - view.x,
      -frame.top - cameraPan.marginY - view.y,
    );
  }
  // Only the world is lit: where nothing is drawn yet, the sky will show, as it is.
  lightContext.globalCompositeOperation = 'destination-in';
  lightContext.globalAlpha = 1;
  lightContext.drawImage(drawingContext.canvas, 0, 0);

  drawingContext.save();
  drawingContext.setTransform(1, 0, 0, 1, 0, 0);
  drawingContext.globalCompositeOperation = 'multiply';
  drawingContext.drawImage(lightMap, 0, 0);
  drawingContext.restore();

  if (light.floodlights > 0) {
    drawLamps();
  }
}

/**
 * The Bayer pattern's offset at the pixel, 0..1: added to a brightness scaled to steps before
 * flooring, it mixes neighboring steps into crisp pixels.
 */
export function bayerThreshold(x: number, y: number): number {
  const row = bayer[modulo(y, bayer.length)];
  const cell = parseInt(row[modulo(x, bayer.length)], hexRadix);
  return (cell + 1 / 2) / bayerCells;
}

/** The color of `palette` for a brightness of `share` 0..1 at the pixel, dithered into its neighbor. */
export function ditheredPick(
  palette: readonly string[],
  share: number,
  x: number,
  y: number,
): string {
  const step = Math.floor(share * (palette.length - 1) + bayerThreshold(x, y));
  return palette[clamp(step, 0, palette.length - 1)];
}

/**
 * A glow baked into a canvas: `brightnessAt` 0..1 of each pixel, drawn in `levels` steps of
 * `color`'s opacity, the steps mixed by the Bayer pattern into crisp pixels.
 */
export function bakeGlow(
  width: number,
  height: number,
  brightnessAt: (x: number, y: number) => number,
  color: string,
  alpha: number,
  levels: number,
): HTMLCanvasElement {
  const canvas = createCanvas(width, height);
  const context = contextOf(canvas);
  const image = context.createImageData(width, height);
  const [red, green, blue] = channelsOf(color);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const brightness = Math.min(1, brightnessAt(x, y));
      if (brightness <= 0) {
        continue;
      }
      const level =
        Math.min(levels, Math.floor(brightness * levels + bayerThreshold(x, y))) / levels;
      const index = (y * width + x) * pixelBytes;
      image.data.set([red, green, blue, Math.round(opaque * alpha * level)], index);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** An ellipse of light fading to its edge, its center in the middle of the canvas. */
export function bakeEllipseGlow(
  radiusX: number,
  radiusY: number,
  color: string,
  alpha: number,
  levels: number,
): HTMLCanvasElement {
  return bakeGlow(
    2 * radiusX + 1,
    2 * radiusY + 1,
    (x, y) => 1 - Math.hypot((x - radiusX) / radiusX, (y - radiusY) / radiusY),
    color,
    alpha,
    levels,
  );
}

/** The pools of light on the floor, ellipses flattened by the view, fading to their edges. */
function buildPoolLayer(): HTMLCanvasElement {
  const { marginX, marginY } = cameraPan;
  const radius = floodlightLook.poolRadius;
  const pools = floodlightLook.pools.map(({ x, y }) => {
    const [centerX, centerY] = projectToScreen(x, y, 0);
    return {
      centerX: centerX + marginX,
      centerY: centerY + marginY,
      radiusX: projectToScreen(x + radius, y, 0)[0] - centerX,
      radiusY: (projectToScreen(x, y + radius, 0)[1] - projectToScreen(x, y - radius, 0)[1]) / 2,
    };
  });
  return bakeGlow(
    screenWidth + 2 * marginX,
    screenHeight + 2 * marginY,
    (x, y) =>
      pools.reduce((sum, pool) => {
        const distanceSquared =
          ((x - pool.centerX) / pool.radiusX) ** 2 + ((y - pool.centerY) / pool.radiusY) ** 2;
        return sum + Math.max(0, 1 - distanceSquared);
      }, 0),
    floodlightLook.poolColor,
    1,
    floodlightLook.poolLevels,
  );
}

function buildHalo(): HTMLCanvasElement {
  return bakeEllipseGlow(
    floodlightLook.haloRadius,
    floodlightLook.haloRadius,
    floodlightLook.haloColor,
    floodlightLook.haloAlpha,
    floodlightLook.haloLevels,
  );
}

/** The lit lamps and the glow around them. */
function drawLamps(): void {
  drawingContext.save();
  drawingContext.globalAlpha = light.floodlights;
  for (const mast of floodlightMasts.masts) {
    halo ??= buildHalo();
    drawingContext.globalCompositeOperation = 'lighter';
    drawingContext.drawImage(
      halo,
      mast.x - floodlightLook.haloRadius,
      mast.topY - floodlightLook.haloRadius,
    );
    drawingContext.globalCompositeOperation = 'source-over';
    for (const lampX of lampXs(mast.x)) {
      drawRectangle(
        lampX,
        lampTopOf(mast),
        floodlightMasts.lampSize,
        floodlightMasts.lampSize,
        floodlightLook.lampLit,
      );
    }
  }
  drawingContext.restore();
}

/** The bank of lamps on top of a mast, unlit; at night the lighting draws them lit over it. */
export function drawLampBank(mast: { x: number; topY: number }, frameColor: string): void {
  const { lampSize, lampGap } = floodlightMasts;
  const lamps = lampXs(mast.x);
  const bankLeft = lamps[0] - lampGap;
  const bankWidth = lamps[lamps.length - 1] + lampSize + lampGap - bankLeft;
  const lampTop = lampTopOf(mast);
  drawRectangle(bankLeft, lampTop - lampGap, bankWidth, lampSize + 2 * lampGap, frameColor);
  for (const lampX of lamps) {
    drawRectangle(lampX, lampTop, lampSize, lampSize, colors.lampUnlit);
  }
}

/** Top edge of the lamps of the mast, pixels: the bank sits centered on the mast's top. */
function lampTopOf(mast: { topY: number }): number {
  return mast.topY - Math.floor(floodlightMasts.lampSize / 2);
}

/** Left edges of the lamps in the bank centered on `centerX`, pixels. */
function lampXs(centerX: number): number[] {
  const { lamps, lampSize, lampGap } = floodlightMasts;
  const width = lamps * lampSize + (lamps - 1) * lampGap;
  const left = Math.round(centerX - width / 2);
  return Array.from({ length: lamps }, (_, index) => left + index * (lampSize + lampGap));
}
