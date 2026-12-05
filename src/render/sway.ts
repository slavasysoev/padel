// The net and the chain-link mesh of the side walls give under the ball: the net's top sags where
// the ball struck it and swings back and forth, a struck panel of the mesh trembles. They calm
// down on the game time.
import { cameraPan } from '../config/camera.js';
import { courtLength, courtWidth, sideGlassLength, sideWallHeight } from '../config/court.js';
import { colors, effects } from '../config/render.js';
import { meshPeriod, sidePostStep } from '../config/venue.js';
import { drawingContext, renderOffscreen } from '../gfx/canvas.js';
import { drawLine, fillPolygon } from '../gfx/primitives.js';
import { projectToScreen, sideWall } from '../gfx/projection.js';
import { displayState } from '../game/state.js';
import { CourtWall, ImpactKind, type Impact } from '../game/types.js';
import { fullTurn } from '../utils/math.js';
import { frameThickness } from './background.js';
import { trembleOffset } from './glass.js';

/** The last strike into the net: where along it, m; the sag it began with, pixels; time left, s. */
const netSag = { x: 0, depth: 0, remaining: 0 };

/** A rectangle on the screen, pixels. */
type ScreenRectangle = { left: number; top: number; width: number; height: number };

/**
 * A panel of the mesh between two posts, `from`..`to` m along its wall at `x`, and where it is on
 * the screen; how strong its tremble began, pixels, and the time left of it, s.
 */
type MeshPanel = {
  x: number;
  from: number;
  to: number;
  screen: ScreenRectangle;
  strength: number;
  remaining: number;
};

const meshPanels: MeshPanel[] = makeMeshPanels();
let meshLayer: HTMLCanvasElement | null = null;

function makeMeshPanels(): MeshPanel[] {
  const panels: MeshPanel[] = [];
  const count = Math.round((courtLength - 2 * sideGlassLength) / sidePostStep);
  for (const x of [0, courtWidth]) {
    for (let index = 0; index < count; index++) {
      const from = sideGlassLength + index * sidePostStep;
      const to = from + sidePostStep;
      panels.push({ x, from, to, screen: panelScreen(x, from, to), strength: 0, remaining: 0 });
    }
  }
  return panels;
}

/** The panel's pixel columns: on a side wall each column is at one depth, so panels do not share one. */
function panelScreen(x: number, from: number, to: number): ScreenRectangle {
  const corners = sideWall(x, from, to, sideWallHeight);
  const xs = corners.map(([cornerX]) => cornerX);
  const ys = corners.map(([, cornerY]) => cornerY);
  const left = Math.round(Math.min(...xs));
  const top = Math.floor(Math.min(...ys));
  return {
    left,
    top,
    width: Math.round(Math.max(...xs)) - left,
    height: Math.ceil(Math.max(...ys)) - top + 1,
  };
}

/** Takes this frame's strikes into the net and the mesh, and calms both by `step` s. */
export function updateSway(step: number): void {
  for (const impact of displayState.impacts) {
    if (impact.kind === ImpactKind.Net) {
      strikeNet(impact);
    } else if (impact.kind === ImpactKind.Wall) {
      strikeMesh(impact);
    }
  }
  netSag.remaining = Math.max(0, netSag.remaining - step);
  for (const panel of meshPanels) {
    panel.remaining = Math.max(0, panel.remaining - step);
  }
}

function strikeNet(impact: Impact): void {
  const { pixelsPerSpeed, maxPixels, duration } = effects.netSag;
  netSag.x = impact.x;
  netSag.depth = Math.min(maxPixels, (impact.impactSpeed ?? 0) * pixelsPerSpeed);
  netSag.remaining = duration;
}

/** The panel struck trembles, by how fast the ball was, and the panels beside it a little. */
function strikeMesh(impact: Impact): void {
  if (impact.wall !== CourtWall.Left && impact.wall !== CourtWall.Right) {
    return;
  }
  const x = impact.wall === CourtWall.Left ? 0 : courtWidth;
  const struck = meshPanels.find(
    (panel) => panel.x === x && impact.y >= panel.from && impact.y <= panel.to,
  );
  // The glass at the ends of the side wall.
  if (!struck) {
    return;
  }
  const { amplitude, fullSpeed, duration, neighborShare } = effects.meshTremble;
  const strength = amplitude * Math.min(1, (impact.impactSpeed ?? 0) / fullSpeed);
  for (const panel of meshPanels) {
    if (panel.x !== x || Math.abs(panel.from - struck.from) > sidePostStep) {
      continue;
    }
    const share = panel === struck ? 1 : neighborShare;
    panel.strength = Math.max(trembleStrengthOf(panel), strength * share);
    panel.remaining = duration;
  }
}

/** How strong the panel trembles now, pixels: it calms down as the tremble runs out. */
function trembleStrengthOf(panel: MeshPanel): number {
  return (panel.strength * panel.remaining) / effects.meshTremble.duration;
}

export function isNetSagging(): boolean {
  return netSag.remaining > 0;
}

/**
 * How far the net's top is lowered `x` m along it, pixels; below 0 — raised as it swings back.
 * It sags most at the strike and not at all at the posts.
 */
export function netSagAt(x: number): number {
  const { frequency, duration, spread } = effects.netSag;
  const elapsed = duration - netSag.remaining;
  const swing = Math.cos(fullTurn * frequency * elapsed) * (netSag.remaining / duration);
  const reach = Math.exp(-(((x - netSag.x) / spread) ** 2)) * Math.sin((Math.PI * x) / courtWidth);
  return netSag.depth * swing * reach;
}

/** The mesh of the side walls, each panel shifted by its tremble: over the baked walls. */
export function drawMesh(): void {
  meshLayer ??= renderOffscreen(bakeMesh, cameraPan.marginX, cameraPan.marginY);
  const { marginX, marginY } = cameraPan;
  if (meshPanels.every((panel) => panel.remaining <= 0)) {
    drawingContext.drawImage(meshLayer, -marginX, -marginY);
    return;
  }
  const { frequency } = effects.meshTremble;
  for (const panel of meshPanels) {
    const [shiftX, shiftY] = trembleOffset(trembleStrengthOf(panel), frequency);
    const { left, top, width, height } = panel.screen;
    drawingContext.drawImage(
      meshLayer,
      left + marginX,
      top + marginY,
      width,
      height,
      left + shiftX,
      top + shiftY,
      width,
      height,
    );
  }
}

/** The mesh's wire, but not under the rail on top of it (baked with the walls' frames). */
function bakeMesh(): void {
  for (const x of [0, courtWidth]) {
    fillPolygon(
      sideWall(x, sideGlassLength, courtLength - sideGlassLength, sideWallHeight),
      colors.wallFrame,
      (pixelX, pixelY) =>
        (pixelX + pixelY) % meshPeriod === 0 && (pixelX - pixelY) % meshPeriod === 0,
    );
    drawingContext.globalCompositeOperation = 'destination-out';
    drawLine(
      projectToScreen(x, 0, sideWallHeight),
      projectToScreen(x, courtLength, sideWallHeight),
      colors.wallFrame,
      frameThickness,
    );
    drawingContext.globalCompositeOperation = 'source-over';
  }
}
