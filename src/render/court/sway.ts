// The chain-link mesh of the side walls gives under the ball: a struck panel trembles. The net
// gives too (see netSwing.ts). They calm down on the game time.
import { cameraPan } from '../../config/camera.js';
import {
  courtLength,
  courtWidth,
  sideGlassLength,
  sideOpening,
  sideWallHeight,
} from '../../config/court.js';
import { effects } from '../../config/render.js';
import { meshPeriod } from '../../config/venue.js';
import { countDown } from '../../utils/math.js';
import { drawingContext, renderOffscreen, sceneShade } from '../../gfx/canvas.js';
import { drawLine, fillPolygon } from '../../gfx/primitives.js';
import { projectToScreen, sidePanel } from '../../gfx/projection.js';
import { frameOutput } from '../../game/state.js';
import { CourtWall, GameEventKind, type GameEventOf } from '../../game/types.js';
import type { Point } from '../../utils/geometry.js';
import {
  frameThickness,
  openingStretch,
  sidePostsBetween,
  sideWallStretches,
} from './background.js';
import { trembleOffset } from './glass.js';
import { isNetMoving, strikeNet, swingNet } from './netSwing.js';
import type { Theme } from '../themes/theme.js';

/** A rectangle on the screen, pixels. */
type ScreenRectangle = { left: number; top: number; width: number; height: number };

/**
 * A panel of the mesh between two posts or above the opening, `from`..`to` m along its wall at `x`, and where it is on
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
/** The mesh in each theme's color, baked once. */
/** Each theme's mesh, baked in each shade of the light, by its steps. */
const meshLayers = new Map<Theme, HTMLCanvasElement[]>();

function makeMeshPanels(): MeshPanel[] {
  const panels: MeshPanel[] = [];
  for (const x of [0, courtWidth]) {
    const addPanel = (from: number, to: number): void => {
      panels.push({ x, from, to, screen: panelScreen(x, from, to), strength: 0, remaining: 0 });
    };
    for (const stretch of meshStretches()) {
      const posts = sidePostsBetween(stretch.from, stretch.to);
      for (let index = 0; index < posts.length - 1; index++) {
        addPanel(posts[index], posts[index + 1]);
      }
    }
    addPanel(openingStretch.from, openingStretch.to);
  }
  return panels;
}

/** The side walls' stretches between the glass at their ends. */
function meshStretches(): { from: number; to: number }[] {
  return sideWallStretches.map(({ from, to }) => ({
    from: Math.max(from, sideGlassLength),
    to: Math.min(to, courtLength - sideGlassLength),
  }));
}

/** The panel's pixel columns: on a side wall each column is at one depth, so panels do not share one. */
function panelScreen(x: number, from: number, to: number): ScreenRectangle {
  const corners = sidePanel(x, from, to, 0, sideWallHeight);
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
  for (const event of frameOutput.events) {
    if (event.kind === GameEventKind.Net || event.kind === GameEventKind.NetTouch) {
      strikeNet(event);
    } else if (event.kind === GameEventKind.Wall) {
      strikeMesh(event);
    }
  }
  if (isNetMoving()) {
    swingNet(step);
  }
  for (const panel of meshPanels) {
    panel.remaining = countDown(panel.remaining, step);
  }
}

/** The panel struck trembles, by how fast the ball was, and the panels beside it a little. */
function strikeMesh(event: GameEventOf<typeof GameEventKind.Wall>): void {
  if (event.wall !== CourtWall.Left && event.wall !== CourtWall.Right) {
    return;
  }
  const x = event.wall === CourtWall.Left ? 0 : courtWidth;
  const struck = meshPanels.find(
    (panel) => panel.x === x && event.y >= panel.from && event.y <= panel.to,
  );
  // The glass at the ends of the side wall.
  if (!struck) {
    return;
  }
  const { amplitude, fullSpeed, duration, neighborShare } = effects.meshTremble;
  const strength = amplitude * Math.min(1, event.impactSpeed / fullSpeed);
  for (const panel of meshPanels) {
    if (panel.x !== x || panel.to < struck.from || panel.from > struck.to) {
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

/** The mesh of the side walls, each panel shifted by its tremble: over the baked walls. */
export function drawMesh(theme: Theme): void {
  const { marginX, marginY } = cameraPan;
  let layers = meshLayers.get(theme);
  if (!layers) {
    layers = [];
    meshLayers.set(theme, layers);
  }
  const shown = (layers[sceneShade] ??= renderOffscreen(
    () => {
      bakeMesh(theme.walls.frame);
    },
    marginX,
    marginY,
  ));
  if (meshPanels.every((panel) => panel.remaining <= 0)) {
    drawingContext.drawImage(shown, -marginX, -marginY);
    return;
  }
  const { frequency } = effects.meshTremble;
  for (const panel of meshPanels) {
    const [shiftX, shiftY] = trembleOffset(trembleStrengthOf(panel), frequency);
    const { left, top, width, height } = panel.screen;
    drawingContext.drawImage(
      shown,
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

function fillMesh(corners: Point[], color: string): void {
  fillPolygon(
    corners,
    color,
    (pixelX, pixelY) =>
      (pixelX + pixelY) % meshPeriod === 0 && (pixelX - pixelY) % meshPeriod === 0,
  );
}

/** The mesh's wire, but not under the rail on top of it (baked with the walls' frames). */
function bakeMesh(color: string): void {
  for (const x of [0, courtWidth]) {
    for (const { from, to } of meshStretches()) {
      fillMesh(sidePanel(x, from, to, 0, sideWallHeight), color);
    }
    const { from, to } = openingStretch;
    fillMesh(
      [
        projectToScreen(x, from, sideOpening.height),
        projectToScreen(x, to, sideOpening.height),
        projectToScreen(x, to, sideWallHeight),
        projectToScreen(x, from, sideWallHeight),
      ],
      color,
    );
    drawingContext.globalCompositeOperation = 'destination-out';
    drawLine(
      projectToScreen(x, 0, sideWallHeight),
      projectToScreen(x, courtLength, sideWallHeight),
      color,
      frameThickness,
    );
    drawingContext.globalCompositeOperation = 'source-over';
  }
}
