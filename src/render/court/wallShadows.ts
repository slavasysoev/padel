// The shadows the walls cast on the floor, drawn anew every frame so that they turn with the sun:
// sparse through the glass, dotted through the mesh, solid under the posts and the top rails.
// A broken pane lets the light through.
import { cameraPan } from '../../config/camera.js';
import {
  backWallHeight,
  courtLength,
  courtWidth,
  sideGlassLength,
  sideWallHeight,
} from '../../config/court.js';
import { wallShadow } from '../../config/materials.js';
import { colors, type ShadowCaster } from '../../config/render.js';
import { backPostStep } from '../../config/venue.js';
import { glassPanes } from '../../game/ball/glass.js';
import { CourtWall } from '../../game/types.js';
import { createKeyedLayer, drawingContext } from '../../gfx/canvas.js';
import { drawLine, fillPolygon } from '../../gfx/primitives.js';
import { floorQuad, projectToScreen } from '../../gfx/projection.js';
import type { Point } from '../../utils/geometry.js';
import { pavingEdges, sidePostsBetween, sideWallStretches } from './background.js';
import { shadowOnFloor, shadowPaint } from './shadows.js';

/** A point of a wall: `along` it, m, and `z` m up. */
type WallPoint = (along: number, z: number) => [number, number];

const wallAt: Record<CourtWall, WallPoint> = {
  [CourtWall.Far]: (along) => [along, 0],
  [CourtWall.Near]: (along) => [along, courtLength],
  [CourtWall.Left]: (along) => [0, along],
  [CourtWall.Right]: (along) => [courtWidth, along],
};

/** Where the shadow of the wall's point falls on the floor, pixels. */
function shadowOf(wall: CourtWall, along: number, z: number, caster: ShadowCaster): Point {
  const [x, y] = wallAt[wall](along, z);
  const foot = projectToScreen(x, y, 0);
  return shadowOnFloor(foot, foot[1] - projectToScreen(x, y, z)[1], caster);
}

/** The shadow of the stretch of a wall between two heights. */
function panelShadow(
  wall: CourtWall,
  from: number,
  to: number,
  bottom: number,
  top: number,
  caster: ShadowCaster,
): Point[] {
  return [
    shadowOf(wall, from, bottom, caster),
    shadowOf(wall, to, bottom, caster),
    shadowOf(wall, to, top, caster),
    shadowOf(wall, from, top, caster),
  ];
}

/**
 * The shadows' steps: a layer of them is drawn anew once a caster has turned enough to move the
 * far end of the longest one by a pixel, or has faded by a step.
 */
const longestPixels = 140;
const alphaSteps = 50;

/** The shadows of all the casters, with the camera pan margin. */
const drawShadowLayer = createKeyedLayer(cameraPan.marginX, cameraPan.marginY);

export function drawWallShadows(casters: readonly ShadowCaster[]): void {
  const steps = casters.flatMap(({ right, down, alpha }) => [
    Math.round(right * longestPixels),
    Math.round(down * longestPixels),
    Math.round(alpha * alphaSteps),
  ]);
  const key = [...steps, ...glassPanes.map((pane) => Number(pane.isBroken))].join(',');
  drawShadowLayer(key, () => {
    casters.forEach(drawShadowsOf);
    keepOnPaving();
  });
}

/** The near wall stands before the court: its shadow falls out of sight. */
function drawShadowsOf(caster: ShadowCaster): void {
  const panes = glassPanes.filter((pane) => pane.wall !== CourtWall.Near && !pane.isBroken);
  for (const pane of panes) {
    fillPolygon(
      panelShadow(pane.wall, pane.from, pane.to, 0, pane.height, caster),
      shadowPaint(caster, wallShadow.glass),
    );
  }
  drawMeshShadows(caster);
  drawFrameShadows(caster);
}

/**
 * Beyond the paving stand the stands and the lawn's things: the shadows end at its edge, cut
 * pixel by pixel (a clip would blur it).
 */
function keepOnPaving(): void {
  const { left, right, far, near } = pavingEdges();
  drawingContext.globalCompositeOperation = 'destination-in';
  fillPolygon(floorQuad(left, far, right, near), colors.shadowSolid);
  drawingContext.globalCompositeOperation = 'source-over';
}

/** The mesh above the far glass, and along the sides where there is no glass. */
function drawMeshShadows(caster: ShadowCaster): void {
  const mesh = shadowPaint(caster, wallShadow.mesh);
  fillPolygon(
    panelShadow(CourtWall.Far, 0, courtWidth, sideWallHeight, backWallHeight, caster),
    mesh,
  );
  for (const wall of [CourtWall.Left, CourtWall.Right]) {
    for (const stretch of sideWallStretches) {
      const from = Math.max(stretch.from, sideGlassLength);
      const to = Math.min(stretch.to, courtLength - sideGlassLength);
      fillPolygon(panelShadow(wall, from, to, 0, sideWallHeight, caster), mesh);
    }
  }
}

function drawFrameShadows(caster: ShadowCaster): void {
  const paint = shadowPaint(caster, wallShadow.frame);
  const post = (wall: CourtWall, along: number, height: number): void => {
    drawLine(shadowOf(wall, along, 0, caster), shadowOf(wall, along, height, caster), paint);
  };
  const rail = (wall: CourtWall, from: number, to: number, height: number): void => {
    drawLine(shadowOf(wall, from, height, caster), shadowOf(wall, to, height, caster), paint);
  };
  for (let x = 0; x <= courtWidth; x += backPostStep) {
    post(CourtWall.Far, x, backWallHeight);
  }
  rail(CourtWall.Far, 0, courtWidth, backWallHeight);
  for (const wall of [CourtWall.Left, CourtWall.Right]) {
    for (const { from, to } of sideWallStretches) {
      for (const y of sidePostsBetween(from, to)) {
        post(wall, y, sideWallHeight);
      }
      rail(wall, from, to, sideWallHeight);
    }
  }
}
