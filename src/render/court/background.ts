// The baked world behind the players: the theme's picture of its surroundings with the court and
// the frames of its walls on it (the glass and the mesh are drawn live, see glass.ts and sway.ts),
// and the stands with the crowd in its latest mood, redrawn when the crowd changes.
import { cameraPan } from '../../config/camera.js';
import { backWallHeight, courtLength, courtWidth, netY, sideOpening } from '../../config/court.js';
import { screenHeight, screenWidth } from '../../config/render.js';
import { backPostStep, paving, sidePostStep, stands } from '../../config/venue.js';
import {
  contextOf,
  createCanvas,
  drawFrameLayer,
  drawingContext,
  drawInto,
  keepFrameSize,
  renderFrameLayer,
  sceneShade,
} from '../../gfx/canvas.js';
import { frame, onFrameResize } from '../../gfx/frame.js';
import { drawLine } from '../../gfx/primitives.js';
import { floorDepthAt, projectToScreen } from '../../gfx/projection.js';
import type { Point } from '../../utils/geometry.js';
import type { CrowdLook, CrowdMode } from '../crowd/spectators.js';
import { drawSegmentCrowd, drawStandsLayer } from '../crowd/stands.js';
import type { Theme, WallPalette } from '../themes/theme.js';
import { litFloorOf } from './lighting.js';

const marginX = cameraPan.marginX;
const marginY = cameraPan.marginY;

type BackdropEdges = { left: number; right: number; bottom: number };

/** The edges of the baked world, screen pixels: larger than the frame by the camera pan margin. */
export function backdropEdges(): BackdropEdges {
  return {
    left: frame.left - marginX,
    right: frame.right + marginX,
    bottom: frame.bottom + marginY,
  };
}

/** Where a floor ends toward the camera, m along the court: at `y`, or further to reach the bottom edge. */
export function nearFloorEdge(y: number): number {
  return Math.max(y, floorDepthAt(backdropEdges().bottom));
}

type PavingEdges = { left: number; right: number; far: number; near: number };

/** The floor around the court that each theme paves its own way, meters. */
export function pavingEdges(): PavingEdges {
  return {
    left: -paving.sideMargin,
    right: courtWidth + paving.sideMargin,
    far: -paving.farMargin,
    near: nearFloorEdge(courtLength + paving.nearMargin),
  };
}

/** How far what stands at `x` in a bottom corner of the screen is moved to the frame's corner, pixels. */
export function cornerShift(x: number): Point {
  const shiftX = x < screenWidth / 2 ? frame.left : frame.right - screenWidth;
  return [shiftX, frame.bottom - screenHeight];
}

export const frameThickness = 2;

/** The opening of a side wall at the net, m along it. */
export const openingStretch = {
  from: netY - sideOpening.halfWidth,
  to: netY + sideOpening.halfWidth,
};

/** A side wall's stretches either side of its opening at the net, m along it. */
export const sideWallStretches = [
  { from: 0, to: openingStretch.from },
  { from: openingStretch.to, to: courtLength },
];

/** Where the posts of a side wall stand from `from` to `to` m: at both ends and every `sidePostStep` m between. */
export function sidePostsBetween(from: number, to: number): number[] {
  const posts = [from];
  for (let y = (Math.floor(from / sidePostStep) + 1) * sidePostStep; y < to; y += sidePostStep) {
    posts.push(y);
  }
  posts.push(to);
  return posts;
}

/**
 * Everything but the spectators, baked once per theme and shade of the light: the layers between
 * the stand segments' spectators, the first with the landscape under the stands. By
 * `steps|index`.
 */
const standsLayers = new Map<Theme, Map<string, HTMLCanvasElement>>();
onFrameResize(() => {
  standsLayers.clear();
});

/** The one canvas the background is redrawn into: larger than the frame by the pan margin. */
const backgroundCanvas = createCanvas(1, 1);
const backgroundContext = keepFrameSize(contextOf(backgroundCanvas), marginX, marginY);

/**
 * The world behind the players at the theme's venue for one crowd mood frame, with `standShare`
 * of the crowd standing and looking where `look` says, in the light of the scene. The canvas is
 * larger than the frame by the camera pan margin on each side; it is the same one every time, so
 * draw it before the next redraw.
 */
export function redrawBackground(
  theme: Theme,
  mode: CrowdMode,
  frameIndex: number,
  standShare: number,
  look: CrowdLook,
): HTMLCanvasElement {
  const { width, height } = backgroundCanvas;
  const landscape = (steps: number): HTMLCanvasElement => landscapeIn(theme, steps);
  drawInto(
    backgroundContext,
    () => {
      drawingContext.clearRect(frame.left - marginX, frame.top - marginY, width, height);
      for (let index = 0; index <= stands.segments.length; index++) {
        // The bottom one is the floor, lit by the floodlights' pools.
        const layer = index === 0 ? litFloorOf(landscape) : layerIn(theme, sceneShade, index);
        drawFrameLayer(layer, marginX, marginY);
        if (index < stands.segments.length) {
          drawSegmentCrowd(index, mode, frameIndex, standShare, look);
        }
      }
    },
    sceneShade,
  );
  return backgroundCanvas;
}

/**
 * The theme's landscape with the court, `steps` down in the light: the bottom layer, the floor the
 * shadows fall on.
 */
export function landscapeIn(theme: Theme, steps: number): HTMLCanvasElement {
  return layerIn(theme, steps, 0);
}

/** The `index`th of the theme's baked layers, `steps` down in the light. */
function layerIn(theme: Theme, steps: number, index: number): HTMLCanvasElement {
  let layers = standsLayers.get(theme);
  if (!layers) {
    layers = new Map();
    standsLayers.set(theme, layers);
  }
  const key = `${steps}|${index}`;
  let layer = layers.get(key);
  if (!layer) {
    const draw = (): void => {
      if (index === 0) {
        drawLandscape(theme);
      }
      drawStandsLayer(index, theme.stands);
    };
    layer = renderFrameLayer(draw, marginX, marginY, steps);
    layers.set(key, layer);
  }
  return layer;
}

/** The theme's backdrop with the court on it, and what stands beside the court. */
function drawLandscape(theme: Theme): void {
  theme.drawBackdrop();
  theme.drawBesideCourt();
}

/** Top rail: a bar with a lit edge. */
function drawRail(from: Point, to: Point, palette: WallPalette): void {
  drawLine(from, to, palette.frame, frameThickness);
  drawLine(from, to, palette.light);
}

/** The posts and the top rail: in the backdrop picture, and drawn anew over a ball behind them. */
export function drawFarWall(palette: WallPalette): void {
  for (let x = 0; x <= courtWidth; x += backPostStep) {
    drawLine(
      projectToScreen(x, 0, 0),
      projectToScreen(x, 0, backWallHeight),
      palette.frame,
      frameThickness,
    );
  }
  drawRail(
    projectToScreen(0, 0, backWallHeight),
    projectToScreen(courtWidth, 0, backWallHeight),
    palette,
  );
}
