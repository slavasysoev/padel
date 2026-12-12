// The venue's light over its cycle: it darkens the scene down the colors' ramps, the sun turns,
// the floodlights shine in pools on the floor.
import { cameraPan } from '../../config/camera.js';
import {
  floodlightLook,
  rampShade,
  screenHeight,
  screenWidth,
  type LightCycle,
  type LightKeyframe,
  type ShadowCaster,
} from '../../config/render.js';
import { floodlightMasts } from '../../config/venue.js';
import { contextOf, createCanvas, drawingContext } from '../../gfx/canvas.js';
import { frame } from '../../gfx/frame.js';
import { bakeEllipseGlow, bakeGlow, bayerThreshold, seenThrough } from '../../gfx/dither.js';
import { drawRectangle } from '../../gfx/primitives.js';
import { floorEllipseAt } from '../../gfx/projection.js';
import { matchState } from '../../game/state.js';
import { channelsOf } from '../../utils/color.js';
import { clamp, linearInterpolation } from '../../utils/math.js';

/** Shadows fainter than this are not drawn. */
const minShadowAlpha = 0.01;
/** How bright a color looks: its channels weighed as the eye weighs them, 0..1 each. */
const lumaWeights = { red: 0.299, green: 0.587, blue: 0.114 };
const maxChannel = 255;
/** A pool's light reaches a player whose feet are where it is this bright. */
const poolReach = 1 / 2;

/** The light of this frame. */
export const light: {
  steps: number;
  poolSteps: number;
  floodlights: number;
  shadows: ShadowCaster[];
} = {
  /** How many steps down its ramp each color of the scene goes: 0 by day. */
  steps: 0,
  /** The same in the floodlights' pools. */
  poolSteps: 0,
  /** How bright the floodlights shine, 0..1. */
  floodlights: 0,
  /** The sun and the floodlights, those bright enough to cast a shadow. */
  shadows: [],
};

/** The floodlights' pools, with the camera pan margin: a pixel is the color or clear. */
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

/** How bright the color looks, 0..1. */
function brightnessOf(color: string): number {
  const [red, green, blue] = channelsOf(color);
  return (red * lumaWeights.red + green * lumaWeights.green + blue * lumaWeights.blue) / maxChannel;
}

/** How many steps down its ramp a color goes in light this bright, 0..1. */
function stepsIn(brightness: number): number {
  return Math.round((1 - Math.min(1, brightness)) * rampShade.darkest);
}

/** Sets the light for the point of the venue's cycle the match is at. */
export function updateLight(cycle: LightCycle): void {
  const { from, to, fraction } = cyclePosition(cycle, matchState.time - matchState.startTime);
  const brightness = linearInterpolation(brightnessOf(from.tint), brightnessOf(to.tint), fraction);
  light.floodlights = linearInterpolation(from.floodlights, to.floodlights, fraction);
  light.steps = stepsIn(brightness);
  light.poolSteps = stepsIn(
    brightness + brightnessOf(floodlightLook.poolColor) * light.floodlights,
  );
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

/** How many steps down the light takes what stands at the screen point: lit by a pool or not. */
export function stepsAt(x: number, y: number): number {
  return poolBrightnessAt(x, y) >= poolReach ? light.poolSteps : light.steps;
}

/** The landscape in the light outside the pools → the lit floors made of it, by the pools' steps. */
const litFloors = new WeakMap<HTMLCanvasElement, Map<number, HTMLCanvasElement>>();

/**
 * The landscape layer — `landscapeIn` gives it so many steps down — in the light, `deeper` steps
 * further down: its pools lit by the floodlights, the rest by the scene's light. Made once for each
 * pair of steps.
 */
export function litFloorOf(
  landscapeIn: (steps: number) => HTMLCanvasElement,
  deeper = 0,
): HTMLCanvasElement {
  const poolSteps = light.poolSteps + deeper;
  const landscape = landscapeIn(light.steps + deeper);
  if (poolSteps === light.steps + deeper) {
    return landscape;
  }
  let floors = litFloors.get(landscape);
  if (!floors) {
    floors = new Map();
    litFloors.set(landscape, floors);
  }
  let floor = floors.get(poolSteps);
  if (!floor) {
    floor = createCanvas(landscape.width, landscape.height);
    const context = contextOf(floor);
    poolLayer ??= buildPoolLayer();
    // The landscape's corner is the frame's with the margin, the pools' the screen's.
    context.drawImage(poolLayer, -frame.left, -frame.top);
    context.globalCompositeOperation = 'source-in';
    context.drawImage(landscapeIn(poolSteps), 0, 0);
    context.globalCompositeOperation = 'destination-over';
    context.drawImage(landscape, 0, 0);
    floors.set(poolSteps, floor);
  }
  return floor;
}

/** The lit lamps and the glow around them, over the light. */
export function drawLamps(): void {
  if (light.floodlights <= 0) {
    return;
  }
  halo ??= buildHalo();
  const glow = seenThrough(halo, light.floodlights);
  for (const mast of floodlightMasts.masts) {
    drawingContext.drawImage(
      glow,
      mast.x - floodlightLook.haloRadius,
      mast.topY - floodlightLook.haloRadius,
    );
    for (const lampX of lampXs(mast.x)) {
      drawRectangle(lampX, lampTopOf(mast), floodlightMasts.lampSize, floodlightMasts.lampSize, {
        color: floodlightLook.lampLit,
        alpha: light.floodlights,
      });
    }
  }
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

/** The pools of light on the floor, ellipses flattened by the view, fading to their edges. */
const poolEllipses = floodlightLook.pools.map((pool) =>
  floorEllipseAt(pool, floodlightLook.poolRadius),
);

/** How bright the pools are at the screen point, 0 out of them. */
function poolBrightnessAt(x: number, y: number): number {
  return poolEllipses.reduce((sum, pool) => {
    const distanceSquared = ((x - pool.x) / pool.radiusX) ** 2 + ((y - pool.y) / pool.radiusY) ** 2;
    return sum + Math.max(0, 1 - distanceSquared);
  }, 0);
}

function buildPoolLayer(): HTMLCanvasElement {
  const { marginX, marginY } = cameraPan;
  return bakeGlow(
    screenWidth + 2 * marginX,
    screenHeight + 2 * marginY,
    (x, y) => poolBrightnessAt(x - marginX, y - marginY),
    floodlightLook.poolColor,
    1,
  );
}

function buildHalo(): HTMLCanvasElement {
  return bakeEllipseGlow(
    floodlightLook.haloRadius,
    floodlightLook.haloRadius,
    floodlightLook.haloColor,
    floodlightLook.haloAlpha,
  );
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
