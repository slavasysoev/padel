// What moves on the station's modules, the artist's pictures in assets/station having the rest: the
// lights running along the landing pad's edge and the cargo drone flying between the two lifts.
import { centerX } from '../../config/court.js';
import { colors } from '../../config/render.js';
import { cargoDrone, landingPad } from '../../config/stationModules.js';
import { drawLine, drawRectangle, fillPolygon } from '../../gfx/primitives.js';
import { floorQuad, frontPanel, projectToScreen, sidePanel } from '../../gfx/projection.js';
import { mixColors } from '../../utils/color.js';
import type { Position, Position3D } from '../../utils/geometry.js';
import { blinkFrame, clamp, linearInterpolation, modulo } from '../../utils/math.js';

const thrusterWidth = 4;
const thrusterFps = 12;
/** Of the cubic that eases in and out. */
const easeWeight = 3;

/** The lights along the near edge of the pad: the shuttle hides the far one. */
const padLights: readonly Position[] = Array.from({ length: landingPad.lights }, (_, index) => {
  const angle = (index / (landingPad.lights - 1)) * Math.PI;
  const [x, y] = projectToScreen(
    landingPad.x - Math.cos(angle) * landingPad.radius,
    landingPad.y + Math.sin(angle) * landingPad.radius,
    0,
  );
  return { x, y };
});

const crateColors = {
  top: cargoDrone.colors.crate,
  front: mixColors(
    cargoDrone.colors.crate,
    cargoDrone.crateShade.color,
    cargoDrone.crateShade.front,
  ),
  side: mixColors(cargoDrone.colors.crate, cargoDrone.crateShade.color, cargoDrone.crateShade.side),
};

/** A box with its far left bottom corner at x, y, z: the side turned to the court is seen. */
function drawBox(
  { x, y, z }: Position3D,
  size: { width: number; length: number; height: number },
  palette: { top: string; front: string; side: string },
): void {
  const right = x + size.width;
  const near = y + size.length;
  const top = z + size.height;
  const sideX = x < centerX ? right : x;
  fillPolygon(sidePanel(sideX, y, near, z, top), palette.side);
  fillPolygon(floorQuad(x, y, right, near, top), palette.top);
  fillPolygon(frontPanel(x, right, near, z, top), palette.front);
}

/** Eases in and out, 0..1. */
function ease(share: number): number {
  const bounded = clamp(share, 0, 1);
  return bounded * bounded * (easeWeight - 2 * bounded);
}

/** The first half of the cycle 0..1 is the way with a crate, the second one the way back. */
function drawDrone(elapsed: number): void {
  const { from, to, period, height, liftShare, hover, crate } = cargoDrone;
  const cycle = modulo(elapsed / period, 1);
  const isLoaded = cycle < 1 / 2;
  const way = (2 * cycle) % 1;
  const lifted = Math.min(ease(way / liftShare), ease((1 - way) / liftShare));
  const passed = ease((way - liftShare) / (1 - 2 * liftShare));
  const along = isLoaded ? passed : 1 - passed;
  const x = linearInterpolation(from.x, to.x, along);
  const y = linearInterpolation(from.y, to.y, along);
  const bobbing = Math.sin(elapsed * hover.speed) * hover.height * lifted;
  const z = lifted * height + bobbing;
  if (!isLoaded) {
    // The lifts work while the drone is away from them.
    drawCrate(to, 0, crate.size, crate.height * (1 - way / liftShare));
    const raised = clamp((way - (1 - 2 * liftShare)) / liftShare, 0, 1);
    drawCrate(from, 0, crate.size, crate.height * raised);
  }
  // On the way there is nothing under it to cast a shadow on.
  if (lifted < 1) {
    const half = crate.size / 2;
    fillPolygon(floorQuad(x - half, y - half, x + half, y + half), colors.shadow);
  }
  if (isLoaded) {
    drawCrate({ x, y }, z, crate.size, crate.height);
  }
  drawDroneBody(x, y, z + crate.height, elapsed);
}

/** A crate around `x`, `y`, `height` m of it above `z`: less than it is while on a lift. */
function drawCrate({ x, y }: Position, z: number, size: number, height: number): void {
  if (height <= 0) {
    return;
  }
  drawBox(
    { x: x - size / 2, y: y - size / 2, z },
    { width: size, length: size, height },
    crateColors,
  );
}

function drawDroneBody(x: number, y: number, z: number, elapsed: number): void {
  const { body, arm, blinkFps } = cargoDrone;
  const palette = cargoDrone.colors;
  const middle = z + body.height / 2;
  for (const sideY of [-1, 1]) {
    const left = projectToScreen(x - arm, y + (sideY * body.length) / 2, middle);
    const right = projectToScreen(x + arm, y + (sideY * body.length) / 2, middle);
    drawLine(left, right, palette.arm, 2);
    for (const [armX, armY] of [left, right]) {
      drawRectangle(armX - 2, armY - 1, thrusterWidth, 2, palette.body);
      drawRectangle(
        armX - 1,
        armY + 1,
        thrusterWidth - 2,
        1 + blinkFrame(elapsed, thrusterFps),
        palette.thruster,
      );
    }
  }
  drawBox({ x: x - body.width / 2, y: y - body.length / 2, z }, body, {
    top: palette.body,
    front: palette.front,
    side: palette.arm,
  });
  if (blinkFrame(elapsed, blinkFps) === 0) {
    const [lampX, lampY] = projectToScreen(x, y, z + body.height);
    drawRectangle(lampX - 1, lampY - 1, 2, 2, palette.lamp);
  }
}

/** The lights running along the pad `elapsed` s into the match, and the drone flying over them. */
export function drawModuleLamps(elapsed: number): void {
  const { lights, chaseLit, chaseSpeed, colors: palette } = landingPad;
  padLights.forEach(({ x, y }, index) => {
    if (modulo(index - elapsed * chaseSpeed, lights) < chaseLit) {
      drawRectangle(x - 1, y, 2, 1, palette.lightOn);
    }
  });
  drawDrone(elapsed);
}
