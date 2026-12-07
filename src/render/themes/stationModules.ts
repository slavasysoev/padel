// The station's modules around the deck, hanging in open space: the landing pad with a shuttle,
// the cargo ledge, the garden under a dome, the solar wings. Baked with the deck, but for what
// moves (the drone, the lights running along the pad) and what shines (the garden, the windows).
import { cameraPan } from '../../config/camera.js';
import { centerX } from '../../config/court.js';
import { colors } from '../../config/render.js';
import { stationColors } from '../../config/station.js';
import {
  cargoDrone,
  cargoLedge,
  gardenDome,
  landingPad,
  moduleHull,
  shuttle,
  solarWings,
  stationDeck,
} from '../../config/stationModules.js';
import { drawFrameLayer, drawingContext, renderFrameLayer } from '../../gfx/canvas.js';
import { onFrameResize } from '../../gfx/frame.js';
import {
  drawFoliage,
  drawLine,
  drawOutline,
  drawRectangle,
  fillEllipse,
  fillPolygon,
  type Blob,
} from '../../gfx/primitives.js';
import { floorQuad, frontPanel, projectToScreen, sidePanel } from '../../gfx/projection.js';
import { mixColors } from '../../utils/color.js';
import type { Point } from '../../utils/geometry.js';
import { blinkFrame, clamp, fullTurn, linearInterpolation, modulo } from '../../utils/math.js';
import { bakeEllipseGlow, ditheredPick } from '../lighting.js';

type Place = { x: number; y: number };
/** A round thing's foot on screen: its center and half-axes, pixels. */
type Foot = Place & { radiusX: number; radiusY: number };

/** Corners of a round shape drawn as a polygon. */
const roundCorners = 32;
/** The turn of the shuttle's round body, radians: its top edge and bottom edge on screen. */
const bodyTurn = { top: 2.05, middle: 0.48, bottom: -1.09 };
/** The fin's foot: how far up the body it starts, a share of its radius. */
const finRoot = 0.9;
/** The body's colors down from these turns, and where the stripe, the windows and the cockpit are. */
const bodyTones = { highlight: 1.45, light: 0.75, main: 0, shade: -0.5 };
const stripeTurn = { from: 0.02, to: 0.2 };
const portholeTurn = { from: 0.34, to: 0.56 };
const cockpitTurn = { from: 0.3, to: 1.5 };
/** A tree's crown: blobs from its center, in shares of its radius. */
const crownBlobs = [
  { x: -0.5, y: 0.2, radius: 0.7 },
  { x: 0.5, y: 0.2, radius: 0.7 },
  { x: 0, y: -0.4, radius: 0.8 },
];
const arcSteps = 14;
/** Where down the tube it is the lightest. */
const tubeLight = 0.25;
/** The glint on a solar panel, shares of its width. */
const glint = { from: 0.3, to: 0.62 };
const hatchStripe = 4;
const thrusterWidth = 4;
const thrusterFps = 12;
/** Of the cubic that eases in and out. */
const easeWeight = 3;

/** The lights along the near edge of the pad: the shuttle hides the far one. */
const padLights: readonly Place[] = Array.from({ length: landingPad.lights }, (_, index) => {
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

/** What shines on the modules. */
let lampLayer: HTMLCanvasElement | null = null;
onFrameResize(() => {
  lampLayer = null;
});

/** Everything that stands still; the deck is drawn over the inner ends of the joints. */
export function drawModules(): void {
  solarWings.booms.forEach(drawSolarWing);
  drawModuleHull(landingPad, landingPad.radius);
  drawBridge();
  drawLandingPad();
  drawShuttle();
  drawModuleHull(gardenDome, gardenDome.moduleRadius);
  drawTube();
  drawDome();
  drawCargoLedge();
  drawHatch(cargoDrone.from);
  drawHatch(cargoDrone.to);
}

/** A circle on a level `z` m above the deck, as screen corners. */
function roundOutline({ x, y }: Place, radius: number, z: number): Point[] {
  return Array.from({ length: roundCorners }, (_, index): Point => {
    const angle = (index / roundCorners) * fullTurn;
    return projectToScreen(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z);
  });
}

/** A box with its far left bottom corner at x, y, z: the side turned to the court is seen. */
function drawBox(
  { x, y, z }: Place & { z: number },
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

/** The bowl under a round module, its rim with lights along the near edge, and its top. */
function drawModuleHull(module: Place, radius: number): void {
  const { rim, depth, keelRadius, edge, lights } = moduleHull;
  const keel = footOf(module, radius * keelRadius, -depth);
  const under = footOf(module, radius, -rim);
  const top = footOf(module, radius, 0);
  const palette = moduleHull.colors;
  for (let y = keel.y; y > top.y; y--) {
    const up = clamp((keel.y - y) / (keel.y - under.y), 0, 1);
    // Round like a bowl: it widens fast at the keel.
    const widening = Math.sqrt(1 - (1 - up) ** 2);
    fillEllipse(
      top.x,
      y,
      Math.round(linearInterpolation(keel.radiusX, top.radiusX, widening)),
      Math.round(linearInterpolation(keel.radiusY, top.radiusY, widening)),
      palette[Math.round(up * (palette.length - 1))],
    );
  }
  for (let light = 1; light < lights; light++) {
    const angle = (light / lights) * Math.PI;
    const [x, y] = projectToScreen(
      module.x + Math.cos(angle) * radius,
      module.y + Math.sin(angle) * radius,
      -rim / 2,
    );
    drawRectangle(x - 1, y, 2, 1, stationColors.guideLight);
  }
  fillEllipse(top.x, top.y, top.radiusX, top.radiusY, edge);
}

function drawBridge(): void {
  const { x, y, radius, bridge } = landingPad;
  const left = x + radius - 1;
  const far = y - bridge.halfWidth;
  const length = 2 * bridge.halfWidth;
  drawBox(
    { x: left, y: far, z: -bridge.thickness },
    { width: stationDeck.left - left, length, height: bridge.thickness },
    { top: stationColors.deckPlate, front: stationDeck.colors.front, side: stationColors.deckSeam },
  );
  for (const railY of [far, far + length]) {
    for (const z of [0, stationDeck.railHeight]) {
      const from = projectToScreen(left, railY, z);
      drawLine(from, projectToScreen(stationDeck.left, railY, z), stationColors.rail);
    }
  }
}

function drawLandingPad(): void {
  const { radius, ring, colors: palette } = landingPad;
  fillPolygon(roundOutline(landingPad, radius * ring.outer, 0), palette.paint);
  fillPolygon(roundOutline(landingPad, radius * ring.inner, 0), palette.surface);
  for (const { x, y } of padLights) {
    drawRectangle(x - 1, y, 2, 1, palette.lightOff);
  }
}

/** The share of the shuttle's full radius at `along` its length, 0..1. */
function bodyRadiusAt(along: number): number {
  const { profile } = shuttle;
  const next = Math.max(
    1,
    profile.findIndex(({ at }) => at >= along),
  );
  const from = profile[next - 1];
  const to = profile[next];
  return linearInterpolation(from.radius, to.radius, (along - from.at) / (to.at - from.at));
}

/** The height of the body's middle: the nose is lower. */
function bodyCenterAt(along: number): number {
  return shuttle.centerZ - shuttle.noseDrop * along ** 2;
}

/** A shuttle on its pad: first its shadow and what is behind the body, the near wing last. */
function drawShuttle(): void {
  const { length, wing, fin, nozzle, legs } = shuttle;
  const palette = shuttle.colors;
  const at = (along: number, offsetY: number, z: number): Point =>
    projectToScreen(shuttleX(along), landingPad.y + offsetY, z);
  const shape = (z: number, side: 1 | -1): Point[] => [
    at(wing.from, 0, z),
    at(wing.to, 0, z),
    at(wing.tipTo, side * wing.reach, z),
    at(wing.tipFrom, side * wing.reach, z),
  ];
  const drawWing = (side: 1 | -1): void => {
    const top = shape(wing.z, side);
    const [, , tipFront, tipBack] = top;
    for (const drop of [2, 1]) {
      fillPolygon(
        top.map(([x, y]): Point => [x, y + drop]),
        palette.wingEdge,
      );
    }
    fillPolygon(top, palette.wing);
    const wingletTop = wing.z + wing.winglet;
    const raised = at(wing.tipFrom, side * wing.reach, wingletTop);
    fillPolygon([tipBack, tipFront, raised], shuttle.colors.stripe);
  };

  fillPolygon(shape(0, 1), colors.shadow);
  fillPolygon(shape(0, -1), colors.shadow);
  fillPolygon(
    floorQuad(
      landingPad.x - length / 2,
      landingPad.y - 1 / 2,
      landingPad.x + length / 2,
      landingPad.y + 1 / 2,
    ),
    colors.shadow,
  );
  drawWing(-1);
  for (const { at: along } of legs) {
    drawLine(at(along, 1 / 2, 0), at(along, 0, shuttle.centerZ), palette.wingEdge, 2);
  }
  const nozzleAlong = -nozzle.length / length;
  fillPolygon(
    [
      at(nozzleAlong, 0, shuttle.centerZ + nozzle.radius),
      at(0, 0, shuttle.centerZ + nozzle.radius),
      at(0, 0, shuttle.centerZ - nozzle.radius),
      at(nozzleAlong, 0, shuttle.centerZ - nozzle.radius),
    ],
    palette.nozzle,
  );
  forEachBodyPixel((x, y, along, turn) => {
    drawRectangle(x, y, 1, 1, bodyColor(along, turn));
  });
  const finFoot = shuttle.centerZ + shuttle.radiusZ * finRoot;
  const finShape = [
    at(fin.from, 0, finFoot),
    at(fin.to, 0, finFoot),
    at(fin.tipTo, 0, fin.top),
    at(fin.tipFrom, 0, fin.top),
  ];
  fillPolygon(finShape, palette.main);
  drawLine(finShape[1], finShape[2], palette.highlight);
  drawLine(finShape[2], finShape[3], shuttle.colors.stripe, 2);
  drawWing(1);
}

/** The x of the place `along` the shuttle's length from its tail, 0..1. */
function shuttleX(along: number): number {
  return landingPad.x + (along - 1 / 2) * shuttle.length;
}

/** Calls `visit` for each pixel of the round body with where it is: along it, and its turn around it. */
function forEachBodyPixel(
  visit: (x: number, y: number, along: number, turn: number) => void,
): void {
  const [tailX] = projectToScreen(shuttleX(0), landingPad.y, 0);
  const [noseX] = projectToScreen(shuttleX(1), landingPad.y, 0);
  const columns = Math.round(Math.abs(noseX - tailX));
  for (let column = 0; column <= columns; column++) {
    const along = column / columns;
    const radius = bodyRadiusAt(along);
    const yAt = (turn: number): number =>
      projectToScreen(
        landingPad.x,
        landingPad.y + Math.cos(turn) * shuttle.radiusY * radius,
        bodyCenterAt(along) + Math.sin(turn) * shuttle.radiusZ * radius,
      )[1];
    const top = Math.round(yAt(bodyTurn.top));
    const rows = Math.max(1, Math.round(yAt(bodyTurn.bottom)) - top);
    for (let row = 0; row < rows; row++) {
      // Seen from the side, equal rows are equal steps of the sine.
      const turn = bodyTurn.middle + Math.asin(1 - (2 * (row + 1 / 2)) / rows);
      visit(Math.round(tailX) + column, top + row, along, turn);
    }
  }
}

function isPorthole(along: number, turn: number): boolean {
  const { from, to, step, size } = shuttle.portholes;
  const isAlong = along > from && along < to && modulo(along - from, step) < size;
  return isAlong && turn > portholeTurn.from && turn < portholeTurn.to;
}

function isCockpit(along: number, turn: number): boolean {
  const { from, to } = shuttle.cockpit;
  return along > from && along < to && turn > cockpitTurn.from && turn < cockpitTurn.to;
}

function bodyColor(along: number, turn: number): string {
  const palette = shuttle.colors;
  if (isCockpit(along, turn)) {
    return palette.glass;
  }
  if (isPorthole(along, turn)) {
    return palette.porthole;
  }
  if (turn > stripeTurn.from && turn < stripeTurn.to) {
    return shuttle.colors.stripe;
  }
  if (turn > bodyTones.highlight) {
    return palette.highlight;
  }
  if (turn > bodyTones.light) {
    return palette.light;
  }
  if (turn > bodyTones.main) {
    return palette.main;
  }
  return turn > bodyTones.shade ? palette.shade : palette.belly;
}

function drawShuttleWindows(): void {
  forEachBodyPixel((x, y, along, turn) => {
    if (isCockpit(along, turn)) {
      drawRectangle(x, y, 1, 1, shuttle.colors.glassLit);
    } else if (isPorthole(along, turn)) {
      drawRectangle(x, y, 1, 1, shuttle.colors.portholeLit);
    }
  });
}

/** Screen center of a round thing's foot and its half-axes, pixels. */
function footOf({ x, y }: Place, radius: number, z: number): Foot {
  const [screenX, screenY] = projectToScreen(x, y, z);
  return {
    x: Math.round(screenX),
    y: Math.round(screenY),
    radiusX: Math.round(projectToScreen(x + radius, y, z)[0] - screenX),
    radiusY: Math.round(projectToScreen(x, y + radius, z)[1] - screenY),
  };
}

/**
 * Calls `visit` for each pixel of a dome on a foot, `height` pixels high: `across` is -1..1 from
 * its left to its right edge there, `up` 0..1 from the near edge of its foot to the top.
 */
function forEachDomePixel(
  foot: Foot,
  height: number,
  visit: (x: number, y: number, across: number, up: number) => void,
): void {
  for (let row = -height; row <= foot.radiusY; row++) {
    const share = row / (row < 0 ? height : foot.radiusY);
    const halfWidth = Math.round(foot.radiusX * Math.sqrt(1 - share * share));
    const up = (foot.radiusY - row) / (foot.radiusY + height);
    for (let column = -halfWidth; column <= halfWidth; column++) {
      visit(foot.x + column, foot.y + row, column / Math.max(1, halfWidth), up);
    }
  }
}

/** The point of a dome's shell at `angle` around it and `rise` above its foot, radians. */
function onDome(angle: number, rise: number): Point {
  const foot = footOf(gardenDome, gardenDome.radius, gardenDome.base);
  return [
    foot.x + Math.cos(angle) * Math.cos(rise) * foot.radiusX,
    foot.y + Math.sin(angle) * Math.cos(rise) * foot.radiusY - Math.sin(rise) * domeHeight(),
  ];
}

function drawDome(): void {
  const { base } = gardenDome;
  const palette = gardenDome.colors;
  const plinth = footOf(gardenDome, gardenDome.radius + base / 2, 0);
  const rim = footOf(gardenDome, gardenDome.radius + base / 2, base);
  fillEllipse(plinth.x, plinth.y + 2, plinth.radiusX + 2, plinth.radiusY + 1, colors.shadow);
  for (let y = plinth.y; y > rim.y; y--) {
    fillEllipse(plinth.x, y, plinth.radiusX, plinth.radiusY, palette.base);
  }
  fillEllipse(rim.x, rim.y, rim.radiusX, rim.radiusY, palette.baseEdge);
  drawGarden();
}

function domeHeight(): number {
  const [, footY] = projectToScreen(gardenDome.x, gardenDome.y, gardenDome.base);
  const [, topY] = projectToScreen(
    gardenDome.x,
    gardenDome.y,
    gardenDome.base + gardenDome.radius * gardenDome.heightShare,
  );
  return Math.round(footY - topY);
}

/** Trees in the warm light under the glass, and the frame that holds it. */
function drawGarden(): void {
  const { trees, ribs, rings } = gardenDome;
  const palette = gardenDome.colors;
  const foot = footOf(gardenDome, gardenDome.radius, gardenDome.base);
  forEachDomePixel(foot, domeHeight(), (x, y, _across, up) => {
    drawRectangle(x, y, 1, 1, ditheredPick(palette.air, 1 - up, x, y));
  });
  for (const tree of trees) {
    const x = gardenDome.x + tree.x * gardenDome.radius;
    const y = gardenDome.y + tree.y * gardenDome.radius;
    const top = projectToScreen(x, y, gardenDome.base + tree.height * gardenDome.radius);
    const crown = top[0] - projectToScreen(x - tree.crown * gardenDome.radius, y, 0)[0];
    drawLine(projectToScreen(x, y, gardenDome.base), top, palette.trunk, 2);
    const blobs: Blob[] = crownBlobs.map((blob) => ({
      x: Math.round(top[0] + blob.x * crown),
      y: Math.round(top[1] + blob.y * crown),
      radius: Math.round(crown * blob.radius),
    }));
    drawFoliage(blobs, palette.foliage);
  }
  for (let rib = 0; rib < ribs; rib++) {
    const angle = (rib / ribs) * fullTurn;
    // Those on the far side are seen through the garden: only the near ones are drawn.
    if (Math.sin(angle) >= 0) {
      drawArc((share) => onDome(angle, (share * Math.PI) / 2), palette.frame);
    }
  }
  for (const ring of rings) {
    drawArc((share) => onDome(share * Math.PI, ring.angle), palette.frame);
  }
}

function drawArc(pointAt: (share: number) => Point, color: string): void {
  for (let step = 0; step < arcSteps; step++) {
    drawLine(pointAt(step / arcSteps), pointAt((step + 1) / arcSteps), color);
  }
}

/** The light of the garden, and what is lit by it, not dimmed by the station's dusk. */
function drawLitDome(): void {
  const { color, alpha, levels, reach } = gardenDome.glow;
  const foot = footOf(gardenDome, gardenDome.radius * reach, 0);
  drawingContext.drawImage(
    bakeEllipseGlow(foot.radiusX, foot.radiusX, color, alpha, levels),
    foot.x - foot.radiusX,
    foot.y - Math.round(domeHeight() / 2) - foot.radiusX,
  );
  drawGarden();
}

/** A ribbed passage from the deck to the garden, along the x axis. */
function drawTube(): void {
  const { x, y, tube, colors: palette } = gardenDome;
  const [leftX, topY] = projectToScreen(stationDeck.right - tube.radius, y, 2 * tube.radius);
  const [rightX] = projectToScreen(x, y, 0);
  const [, bottomY] = projectToScreen(x, y + tube.radius / 2, 0);
  const height = Math.round(bottomY - topY);
  for (let row = 0; row < height; row++) {
    const brightness = 1 - Math.abs(row / height - tubeLight) / (1 - tubeLight);
    const color = palette.tube[Math.round(brightness * (palette.tube.length - 1))];
    drawRectangle(leftX, topY + row, rightX - leftX, 1, color);
  }
  for (let ribX = stationDeck.right - tube.radius; ribX < x; ribX += tube.ribStep) {
    const [screenX] = projectToScreen(ribX, y, 0);
    drawRectangle(screenX, topY - 1, 2, height + 1, palette.base);
    drawRectangle(screenX, topY - 1, 1, height / 2, palette.baseEdge);
  }
}

function drawSolarWing({ fromX, direction }: (typeof solarWings.booms)[number]): void {
  const { y, z, firstGap, panels, width, step, inner, outer, colors: palette } = solarWings;
  const endX = fromX + direction * (firstGap + panels * step);
  for (let panel = 0; panel < panels; panel++) {
    const nearest = fromX + direction * (firstGap + panel * step);
    const left = direction > 0 ? nearest : nearest - width;
    drawSolarPanel(left, y - outer);
    drawSolarPanel(left, y + inner);
  }
  // It starts inside the module.
  const start = fromX - direction * 2;
  drawLine(projectToScreen(start, y, z), projectToScreen(endX, y, z), palette.frame, 2);
  const below = z - inner / 2;
  drawLine(projectToScreen(start, y, below), projectToScreen(endX, y, below), palette.boom, 2);
}

/** A panel lying in the plane of its wing, its far left corner at x, y. */
function drawSolarPanel(x: number, y: number): void {
  const { z, width, inner, outer, cellsAcross, cellsDown, colors: palette } = solarWings;
  const onPanel = (across: number, down: number): Point =>
    projectToScreen(x + across * width, y + down * (outer - inner), z);
  const corners = [onPanel(0, 0), onPanel(1, 0), onPanel(1, 1), onPanel(0, 1)];
  fillPolygon(corners, palette.cell);
  fillPolygon(
    [onPanel(glint.from, 0), onPanel(glint.to, 0), onPanel(glint.from, 1), onPanel(0, 1)],
    palette.glint,
  );
  for (let cell = 1; cell < cellsAcross; cell++) {
    drawLine(onPanel(cell / cellsAcross, 0), onPanel(cell / cellsAcross, 1), palette.line);
  }
  for (let cell = 1; cell < cellsDown; cell++) {
    drawLine(onPanel(0, cell / cellsDown), onPanel(1, cell / cellsDown), palette.line);
  }
  drawOutline(corners, palette.frame);
}

function drawCargoLedge(): void {
  const { left, far, near, thickness, crates } = cargoLedge;
  const [stripe, gap] = stationColors.hazard;
  const front = frontPanel(left, stationDeck.left, near, -thickness, 0);
  fillPolygon(front, gap);
  fillPolygon(front, stripe, (x, y) => modulo(x + y, 2 * hatchStripe) < hatchStripe);
  const top = floorQuad(left, far, stationDeck.left, near);
  fillPolygon(top, stationColors.deckPlate);
  drawOutline(top, stationDeck.colors.edge);
  for (const { x, y, size } of crates) {
    fillPolygon(floorQuad(x - size / 2, y, x + size, y + size / 2), colors.shadow);
    drawCrate({ x, y }, 0, size, size);
  }
}

function drawHatch({ x, y }: Place): void {
  const { hatch, crate } = cargoDrone;
  const [stripe, gap] = stationColors.hazard;
  const edge = floorQuad(x - hatch, y - hatch, x + hatch, y + hatch);
  fillPolygon(edge, gap);
  fillPolygon(edge, stripe, (pixelX, pixelY) => modulo(pixelX + pixelY, hatchStripe) < 2);
  const inner = crate.size / 2;
  fillPolygon(floorQuad(x - inner, y - inner, x + inner, y + inner), cargoDrone.colors.hatch);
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
function drawCrate({ x, y }: Place, z: number, size: number, height: number): void {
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

/** What shines on the modules `elapsed` s into the match, and the drone flying over them. */
export function drawModuleLamps(elapsed: number): void {
  const { marginX, marginY } = cameraPan;
  lampLayer ??= renderFrameLayer(
    () => {
      drawShuttleWindows();
      drawLitDome();
    },
    marginX,
    marginY,
  );
  drawFrameLayer(lampLayer, marginX, marginY);
  const { lights, chaseLit, chaseSpeed, colors: palette } = landingPad;
  padLights.forEach(({ x, y }, index) => {
    if (modulo(index - elapsed * chaseSpeed, lights) < chaseLit) {
      drawRectangle(x - 1, y, 2, 1, palette.lightOn);
    }
  });
  drawDrone(elapsed);
}
