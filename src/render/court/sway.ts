// The net and the chain-link mesh of the side walls give under the ball: the net's top is a
// string that a strike dents and sets rippling to the posts, a struck panel of the mesh trembles.
// They calm down on the game time.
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
import { drawingContext, renderOffscreen, sceneShade } from '../../gfx/canvas.js';
import { drawLine, fillPolygon } from '../../gfx/primitives.js';
import { projectToScreen, sidePanel } from '../../gfx/projection.js';
import { displayState } from '../../game/state.js';
import { CourtWall, ImpactKind, type Impact } from '../../game/types.js';
import type { Point } from '../../utils/geometry.js';
import { clamp, fullTurn } from '../../utils/math.js';
import {
  frameThickness,
  openingStretch,
  sidePostsBetween,
  sideWallStretches,
} from './background.js';
import { trembleOffset } from './glass.js';
import type { Theme } from '../themes/theme.js';

const netPoints = effects.net.points;
/** Distance between the points of the net's top, m. */
const netSpacing = courtWidth / (netPoints - 1);
/** Each point of the net's top: how far it is lowered, pixels (below 0 — raised); how fast, pixels/s. */
const netDrops = new Array<number>(netPoints).fill(0);
const netSpeeds = new Array<number>(netPoints).fill(0);
/** The slope of the net's top at each point, pixels/m: where the mesh is drawn toward the dent. */
const netSlopes = new Array<number>(netPoints).fill(0);
let isNetSwinging = false;
/** The string swings in steps this many times a second at least: longer ones would blow it up. */
const netStepsPerSecond = 240;
/** The net is at rest once no point is off by more than this, pixels, nor moves faster, pixels/s. */
const netRest = { drop: 0.3, speed: 8 };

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
  for (const impact of displayState.impacts) {
    if (impact.kind === ImpactKind.Net || impact.kind === ImpactKind.NetTouch) {
      strikeNet(impact);
    } else if (impact.kind === ImpactKind.Wall) {
      strikeMesh(impact);
    }
  }
  if (isNetSwinging) {
    swingNet(step);
  }
  for (const panel of meshPanels) {
    panel.remaining = Math.max(0, panel.remaining - step);
  }
}

/** The strike kicks the string down, most at the strike: the ball narrowly, a player widely. */
function strikeNet(impact: Impact): void {
  const { kickPerSpeed, width } =
    impact.kind === ImpactKind.NetTouch ? effects.net.body : effects.net.ball;
  const kick = kickPerSpeed * (impact.impactSpeed ?? 0);
  for (let index = 1; index < netPoints - 1; index++) {
    netSpeeds[index] += kick * Math.max(0, 1 - Math.abs(index * netSpacing - impact.x) / width);
  }
  isNetSwinging = true;
}

/**
 * Each point is pulled level with its neighbors (the wave along the string) and back to rest
 * (the spring of the net), and slows down; the posts hold the ends.
 */
function swingNet(step: number): void {
  const { waveSpeed, frequency, decay, maxPixels } = effects.net;
  const stiffness = (waveSpeed / netSpacing) ** 2;
  const spring = (fullTurn * frequency) ** 2;
  const substeps = Math.ceil(step * netStepsPerSecond);
  const time = step / substeps;
  for (let substep = 0; substep < substeps; substep++) {
    for (let index = 1; index < netPoints - 1; index++) {
      const drop = netDrops[index];
      const pull = stiffness * (netDrops[index - 1] + netDrops[index + 1] - 2 * drop);
      netSpeeds[index] += (pull - spring * drop - 2 * decay * netSpeeds[index]) * time;
    }
    for (let index = 1; index < netPoints - 1; index++) {
      netDrops[index] = clamp(netDrops[index] + netSpeeds[index] * time, -maxPixels, maxPixels);
    }
  }
  isNetSwinging =
    netDrops.some((drop) => Math.abs(drop) > netRest.drop) ||
    netSpeeds.some((speed) => Math.abs(speed) > netRest.speed);
  if (!isNetSwinging) {
    netDrops.fill(0);
    netSpeeds.fill(0);
  }
  for (let index = 0; index < netPoints; index++) {
    const before = Math.max(0, index - 1);
    const after = Math.min(netPoints - 1, index + 1);
    netSlopes[index] = (netDrops[after] - netDrops[before]) / ((after - before) * netSpacing);
  }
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

export function isNetMoving(): boolean {
  return isNetSwinging;
}

/** How far the net's top is lowered `x` m along it, pixels; below 0 — raised as it swings back. */
export function netDropAt(x: number): number {
  return alongNet(netDrops, x);
}

/**
 * How far the mesh `x` m along the net is drawn toward the dent, pixels, to larger x above 0:
 * the steeper the top there, the further.
 */
export function netCrumpleAt(x: number): number {
  return effects.net.crumple * alongNet(netSlopes, x);
}

/** The value `x` m along the net, between the two points of the string around it. */
function alongNet(values: number[], x: number): number {
  const position = clamp(x / netSpacing, 0, netPoints - 1);
  const index = Math.min(Math.floor(position), netPoints - 2);
  return values[index] + (values[index + 1] - values[index]) * (position - index);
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
