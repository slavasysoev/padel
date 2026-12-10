// The space station: the court stands on a platform in open space, a ringed planet beyond; modules
// are joined to its sides. Lamp pylons stand where the club has its masts, a dish antenna where it
// has its tree, cargo crates in the corners.
import { cameraPan } from '../../config/camera.js';
import { courtWidth } from '../../config/court.js';
import { colors } from '../../config/render.js';
import { stationColors, stationLight } from '../../config/station.js';
import { stationBeacons, stationDeck } from '../../config/stationModules.js';
import { floodlightMasts, paving } from '../../config/venue.js';
import { drawFrameLayer, renderFrameLayer } from '../../gfx/canvas.js';
import { onFrameResize } from '../../gfx/frame.js';
import {
  drawCross,
  drawLine,
  drawRectangle,
  fillEllipse,
  fillPolygon,
} from '../../gfx/primitives.js';
import { floorQuad, frontPanel, projectToScreen } from '../../gfx/projection.js';
import type { Point } from '../../utils/geometry.js';
import { isBeaconOn } from '../../utils/math.js';
import { hashPick, integerHashRandom, randomPick, seededRandom } from '../../utils/random.js';
import { cornerShift, pavingEdges } from '../court/background.js';
import { drawLampBank } from '../court/lighting.js';
import { drawPuff } from '../effects/glow.js';
import { drawWeldingSparks, paintMetal } from './stationDeckLook.js';
import { drawModuleLamps, drawModules } from './stationModules.js';
import { stationSkyImage } from './stationSky.js';
import type { Theme } from './theme.js';

/** Independent draws for the same place on the deck. */
const salts = { window: 1, windowColor: 2 };
const crateSeed = 43;

/** Antenna masts on the far edge of the deck, with a beacon on top, pixels. */
const beaconWidth = 3;
const antennas = [
  { x: 96, top: 24 },
  { x: 318, top: 34 },
  { x: 512, top: 20 },
];

/** Hazard stripes around the landing pad: their width, m, and the stripes' width, pixels. */
const hazardWidth = 0.3;
const hazardStripe = 3;
const guideLightStep = 2.5;

/** The pylons' cross braces, every this many pixels. */
const trussStep = 6;
/** The dish antenna on the right, pixels. */
const dish = {
  x: 598,
  footY: 168,
  topY: 102,
  baseHalfWidth: 7,
  topHalfWidth: 3,
  centerY: 96,
  radiusX: 26,
  radiusY: 9,
  feedX: 582,
  feedY: 72,
  feedSize: 4,
  shadowRadiusX: 14,
  shadowRadiusY: 3,
};
/** The dish's bowl: each lighter layer shifted up-left and shrunk, pixels. */
const dishLayers = [
  { x: 0, y: 0, shrinkX: 0, shrinkY: 0 },
  { x: -1, y: -1, shrinkX: 3, shrinkY: 2 },
  { x: -4, y: -2, shrinkX: 12, shrinkY: 5 },
];

/** Cargo crates in the bottom corners, back to front, pixels, for a frame that is just the screen. */
const crates = [
  { x: 2, y: 292, width: 30, height: 26 },
  { x: -6, y: 318, width: 50, height: 46 },
  { x: 40, y: 334, width: 38, height: 30 },
  { x: 600, y: 282, width: 32, height: 24 },
  { x: 586, y: 306, width: 60, height: 58 },
  { x: 552, y: 332, width: 38, height: 32 },
];
/** They end this low, with room to the deck's edge, pixels. */
const lowestCrate = 372;
const crateTopHeight = 3;
const crateShadeWidth = 4;
const crateBandHeight = 4;

/** The glow around a lamp or a window, pixels. */
const glow = { radius: 7, radiusY: 4, alpha: 0.4 };
/** The glows, baked once for the frame's size. */
let glowLayer: HTMLCanvasElement | null = null;
onFrameResize(() => {
  glowLayer = null;
});

export const stationTheme: Theme = {
  lightCycle: stationLight,
  stands: {
    main: stationColors.standMain,
    light: stationColors.standLight,
    dark: stationColors.standDark,
    shadow: stationColors.standShadow,
    end: stationColors.standEnd,
  },
  walls: { frame: colors.wallFrame, light: colors.wallFrameLight },
  isDetailed: true,
  drawBackdrop: () => {
    drawModules();
    drawDeck();
    drawAntennas();
    drawPad();
  },
  drawBesideCourt: () => {
    drawPylons();
    drawDish();
  },
  drawForeground: drawCrates,
  drawAboveLight: (elapsed) => {
    const { marginX, marginY } = cameraPan;
    glowLayer ??= renderFrameLayer(drawDeckGlow, marginX, marginY);
    drawFrameLayer(glowLayer, marginX, marginY);
    drawModuleLamps(elapsed);
    drawWeldingSparks(elapsed);
    drawBeacons(elapsed);
  },
  skyImage: stationSkyImage,
};

function drawAntennas(): void {
  const [, footY] = projectToScreen(0, stationDeck.far, 0);
  for (const { x, top } of antennas) {
    drawRectangle(x, top, 1, footY - top, stationColors.trussLight);
    drawRectangle(x - 1, top - 1, beaconWidth, 2, stationColors.beacon);
  }
}

/** The lights on the antennas, shining while they are on. */
function drawBeacons(elapsed: number): void {
  const { period, onShare, stagger } = stationBeacons;
  antennas.forEach((antenna, index) => {
    if (isBeaconOn(elapsed + index * stagger, period, onShare)) {
      drawCross(antenna.x, antenna.top - 1, stationColors.beacon);
    }
  });
}

/** Metal plates with seams and bolts between them, the railing round them and the side below. */
function drawDeck(): void {
  const { left, right, far, near, plate, railHeight } = stationDeck;
  paintMetal({ left, far, right, near }, stationColors.deck, plate);
  for (let x = left; x <= right; x += plate) {
    drawLine(projectToScreen(x, far, 0), projectToScreen(x, near, 0), stationColors.deckSeam);
  }
  for (let y = far; y <= near; y += plate) {
    drawLine(projectToScreen(left, y, 0), projectToScreen(right, y, 0), stationColors.deckSeam);
  }
  for (let x = left; x <= right; x += plate) {
    for (let y = far; y <= near; y += plate) {
      const [boltX, boltY] = projectToScreen(x, y, 0);
      drawRectangle(boltX, boltY, 1, 1, stationColors.deckBolt);
    }
  }
  drawDeckFront();

  const post = (x: number, y: number): void => {
    drawLine(projectToScreen(x, y, 0), projectToScreen(x, y, railHeight), stationColors.rail);
  };
  for (let x = left; x <= right; x += 1) {
    post(x, far);
  }
  for (const x of [left, right]) {
    for (let y = far + 1; y <= near; y += 1) {
      post(x, y);
    }
    for (const z of [0, railHeight]) {
      drawLine(projectToScreen(x, far, z), projectToScreen(x, near, z), stationColors.rail);
    }
  }
  for (const z of [0, railHeight]) {
    drawLine(projectToScreen(left, far, z), projectToScreen(right, far, z), stationColors.rail);
  }
  for (const [lightX, lightY] of railLights()) {
    drawRectangle(lightX - 1, lightY - 1, 2, 2, stationColors.guideLight);
  }
}

/** The lights on the side rails, screen pixels. */
function railLights(): Point[] {
  const { left, right, far, near, railHeight, lightStep } = stationDeck;
  const lights: Point[] = [];
  for (const x of [left, right]) {
    for (let y = far; y <= near; y += lightStep) {
      lights.push(projectToScreen(x, y, railHeight));
    }
  }
  return lights;
}

/** The lit windows in the side under the near edge: from and to, m along it. */
function litWindows(): { from: number; to: number; color: string }[] {
  const { left, right, window: pane } = stationDeck;
  const panes = Math.round((right - left) / pane.step);
  return Array.from({ length: panes }, (_, index) => index)
    .filter((index) => integerHashRandom(index, salts.window) < pane.litChance)
    .map((index) => {
      const from = left + index * pane.step + (pane.step - pane.width) / 2;
      const color = hashPick(stationColors.windows, index, salts.windowColor);
      return { from, to: from + pane.width, color };
    });
}

/** The side under the near edge, seen in a tall window: beams, and windows between them. */
function drawDeckFront(): void {
  const { left, right, near, thickness, beamStep, window: pane, colors: palette } = stationDeck;
  fillPolygon(frontPanel(left, right, near, -thickness, 0), palette.front);
  fillPolygon(frontPanel(left, right, near, -thickness, -thickness / 2), palette.frontLow);
  for (let x = left; x <= right; x += beamStep) {
    drawLine(projectToScreen(x, near, 0), projectToScreen(x, near, -thickness), palette.beam, 2);
  }
  for (const { from, to, color } of litWindows()) {
    fillPolygon(frontPanel(from, to, near, pane.bottom, pane.top), color);
  }
  drawLine(projectToScreen(left, near, 0), projectToScreen(right, near, 0), palette.edge, 2);
}

/** The landing pad under the court, edged with hazard stripes and guide lights. */
function drawPad(): void {
  const { left: outerLeft, right: outerRight, far: farY, near } = pavingEdges();
  const nearY = Math.min(near, stationDeck.near);
  paintMetal(
    { left: outerLeft, far: farY, right: outerRight, near: nearY },
    stationColors.pad,
    paving.jointStep,
  );
  for (let y = paving.jointStart; y < nearY - 1; y += paving.jointStep) {
    drawLine(projectToScreen(outerLeft, y, 0), projectToScreen(0, y, 0), stationColors.padSeam);
    drawLine(
      projectToScreen(courtWidth, y, 0),
      projectToScreen(outerRight, y, 0),
      stationColors.padSeam,
    );
  }
  const [stripe, gap] = stationColors.hazard;
  const strips = [
    floorQuad(outerLeft, farY, outerLeft + hazardWidth, nearY),
    floorQuad(outerRight - hazardWidth, farY, outerRight, nearY),
    floorQuad(outerLeft, farY, outerRight, farY + hazardWidth),
  ];
  for (const strip of strips) {
    fillPolygon(strip, gap);
    fillPolygon(strip, stripe, (x, y) => Math.floor((x + y) / hazardStripe) % 2 === 0);
  }
  for (const [x, y] of padLights()) {
    drawRectangle(x, y, 2, 1, stationColors.guideLight);
  }
}

/** The guide lights along the landing pad's sides, screen pixels. */
function padLights(): Point[] {
  const { left, right, far, near } = pavingEdges();
  const lights: Point[] = [];
  for (let y = far + guideLightStep; y < Math.min(near, stationDeck.near); y += guideLightStep) {
    for (const x of [left - hazardWidth / 2, right + hazardWidth / 2]) {
      lights.push(projectToScreen(x, y, 0));
    }
  }
  return lights;
}

/** The soft light around the deck's lamps and lit windows. */
function drawDeckGlow(): void {
  const { radius, radiusY, alpha } = glow;
  for (const [x, y] of [...railLights(), ...padLights()]) {
    drawPuff(x, y, radius, stationColors.guideLight, alpha, radiusY);
  }
  const { near, window: pane } = stationDeck;
  for (const { from, to, color } of litWindows()) {
    const [x, y] = projectToScreen((from + to) / 2, near, (pane.bottom + pane.top) / 2);
    drawPuff(x, y, radius, color, alpha, radiusY);
  }
}

/** Lattice pylons with lamp banks on top, where the club has its masts. */
function drawPylons(): void {
  for (const mast of floodlightMasts.masts) {
    const leftRail = mast.x - 2;
    const rightRail = mast.x + 1;
    for (let y = mast.topY; y + trussStep <= mast.footY; y += trussStep) {
      drawLine([leftRail, y], [rightRail, y + trussStep], stationColors.truss);
      drawLine([rightRail, y], [leftRail, y + trussStep], stationColors.truss);
    }
    drawRectangle(leftRail, mast.topY, 1, mast.footY - mast.topY, stationColors.trussLight);
    drawRectangle(rightRail, mast.topY, 1, mast.footY - mast.topY, stationColors.truss);
    drawLampBank(mast, stationColors.truss);
  }
}

/** A dish antenna on a pedestal, its feed held out on an arm, a beacon at its tip. */
function drawDish(): void {
  fillEllipse(dish.x, dish.footY, dish.shadowRadiusX, dish.shadowRadiusY, colors.shadow);
  fillPolygon(
    [
      [dish.x - dish.baseHalfWidth, dish.footY],
      [dish.x + dish.baseHalfWidth, dish.footY],
      [dish.x + dish.topHalfWidth, dish.topY],
      [dish.x - dish.topHalfWidth, dish.topY],
    ],
    stationColors.truss,
  );
  drawLine(
    [dish.x - dish.baseHalfWidth + 1, dish.footY],
    [dish.x - dish.topHalfWidth + 1, dish.topY],
    stationColors.trussLight,
  );
  dishLayers.forEach((layer, index) => {
    fillEllipse(
      dish.x + layer.x,
      dish.centerY + layer.y,
      dish.radiusX - layer.shrinkX,
      dish.radiusY - layer.shrinkY,
      stationColors.dish[index],
    );
  });
  drawLine([dish.x, dish.centerY], [dish.feedX, dish.feedY], stationColors.truss, 2);
  const feedTop = dish.feedY - dish.feedSize / 2;
  const feedLeft = dish.feedX - dish.feedSize / 2;
  drawRectangle(feedLeft, feedTop, dish.feedSize, dish.feedSize, stationColors.trussLight);
  drawRectangle(dish.feedX - 1, feedTop - 1, 2, 1, stationColors.beacon);
}

/** Crates with a lit top, a shaded side, a band of hazard stripes and a status light. */
function drawCrates(): void {
  const random = seededRandom(crateSeed);
  const [, deckBottom] = projectToScreen(0, stationDeck.near, 0);
  for (const crate of crates) {
    const { x, width, height } = crate;
    // Only down, to the deck's edge: around it there is nothing to stand on.
    const y = crate.y + Math.min(cornerShift(x)[1], Math.floor(deckBottom) - lowestCrate);
    drawRectangle(x - 1, y - 1, width + 2, height + 2, colors.outline);
    drawRectangle(x, y, width, height, stationColors.crate);
    drawRectangle(x, y, width, crateTopHeight, stationColors.crateTop);
    drawRectangle(
      x + width - crateShadeWidth,
      y + crateTopHeight,
      crateShadeWidth,
      height - crateTopHeight,
      stationColors.crateShade,
    );
    const bandY = y + Math.round(height / 2);
    const [stripe, gap] = stationColors.hazard;
    for (let row = 0; row < crateBandHeight; row++) {
      for (let column = 0; column < width; column++) {
        const isStripe = Math.floor((column + row) / hazardStripe) % 2 === 0;
        drawRectangle(x + column, bandY + row, 1, 1, isStripe ? stripe : gap);
      }
    }
    drawRectangle(
      x + 2,
      y + crateTopHeight + 2,
      2,
      1,
      randomPick(stationColors.statusLights, random),
    );
  }
}
