// The space station: the court stands on a landing pad on the station's deck, the hull with its
// lit windows and antennas beyond, open space and a ringed planet above. Lamp pylons stand where
// the club has its masts, a dish antenna where it has its tree, cargo crates in the corners.
import { courtLength, courtWidth } from '../../config/court.js';
import { colors } from '../../config/render.js';
import { stationColors, stationLight } from '../../config/station.js';
import { floodlightMasts, paving } from '../../config/venue.js';
import { drawLine, drawRectangle, fillEllipse, fillPolygon } from '../../gfx/primitives.js';
import { floorQuad, projectToScreen } from '../../gfx/projection.js';
import { randomPick, seededRandom } from '../../utils/random.js';
import { backdropEdges, pavingEdges } from '../background.js';
import { drawLampBank } from '../lighting.js';
import { stationSkyImage } from './stationSky.js';
import type { Theme } from './theme.js';

const { left, right, bottom } = backdropEdges;
const hullSeed = 17;
const deckSeed = 29;
const crateSeed = 43;

/**
 * The hull as a row of blocks, far and near: their widths and tops, pixels; how often a window
 * is lit on their faces, and the window grid step.
 */
const farHull = { minWidth: 16, maxWidth: 44, minTop: 46, maxTop: 74, windowChance: 0.12 };
const nearHull = { minWidth: 26, maxWidth: 64, minTop: 70, maxTop: 80, windowChance: 0.08 };
const hullBottom = 90;
const windowStep = 3;
/** Antenna masts over the far hull, with a beacon on top, pixels. */
const beaconWidth = 3;
const antennas = [
  { x: 96, top: 24 },
  { x: 318, top: 34 },
  { x: 512, top: 20 },
];

/** The deck from here down to the bottom, its plates (meters) and the railing along its edge. */
const deckTop = 84;
const deck = { minX: -14, maxX: 24, minY: -2, beyondCourt: 4, plate: 2, lighterChance: 0.3 };
const railPostStep = 9;
const railHeight = 3;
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

/** Cargo crates in the bottom corners, back to front, pixels. */
const crates = [
  { x: 2, y: 292, width: 30, height: 26 },
  { x: -6, y: 318, width: 50, height: 46 },
  { x: 40, y: 334, width: 38, height: 30 },
  { x: 600, y: 282, width: 32, height: 24 },
  { x: 586, y: 306, width: 60, height: 58 },
  { x: 552, y: 332, width: 38, height: 32 },
];
const crateTopHeight = 3;
const crateShadeWidth = 4;
const crateBandHeight = 4;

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
  drawBackdrop: () => {
    drawHull();
    drawDeck();
    drawPad();
  },
  drawBesideCourt: () => {
    drawPylons();
    drawDish();
  },
  drawForeground: drawCrates,
  skyImage: stationSkyImage,
};

function drawHull(): void {
  const random = seededRandom(hullSeed);
  for (const antenna of antennas) {
    drawRectangle(antenna.x, antenna.top, 1, hullBottom - antenna.top, stationColors.farHullEdge);
    drawRectangle(antenna.x - 1, antenna.top - 1, beaconWidth, 2, stationColors.beacon);
  }
  drawHullBlocks(farHull, stationColors.farHull, stationColors.farHullEdge, random);
  drawHullBlocks(nearHull, stationColors.nearHull, stationColors.nearHullEdge, random);
}

function drawHullBlocks(
  shape: typeof farHull,
  color: string,
  edgeColor: string,
  random: () => number,
): void {
  const between = (min: number, max: number): number => Math.round(min + (max - min) * random());
  for (let x = left; x < right;) {
    const width = between(shape.minWidth, shape.maxWidth);
    const top = between(shape.minTop, shape.maxTop);
    drawRectangle(x, top, width, hullBottom - top, color);
    drawRectangle(x, top, width, 1, edgeColor);
    drawRectangle(x, top, 1, hullBottom - top, edgeColor);
    for (let windowY = top + windowStep; windowY < hullBottom - 1; windowY += windowStep) {
      for (let windowX = x + 2; windowX < x + width - 1; windowX += windowStep) {
        if (random() < shape.windowChance) {
          drawRectangle(windowX, windowY, 1, 1, randomPick(stationColors.windows, random));
        }
      }
    }
    x += width;
  }
}

/** Metal plates with seams and bolts between them, and the railing along the deck's far edge. */
function drawDeck(): void {
  const random = seededRandom(deckSeed);
  drawRectangle(left, deckTop, right - left, bottom - deckTop, stationColors.deck);
  const { minX, maxX, minY, plate } = deck;
  const maxY = courtLength + deck.beyondCourt;
  for (let x = minX; x < maxX; x += plate) {
    for (let y = minY; y < maxY; y += plate) {
      if (random() < deck.lighterChance) {
        fillPolygon(floorQuad(x, y, x + plate, y + plate), stationColors.deckPlate);
      }
    }
  }
  for (let x = minX; x <= maxX; x += plate) {
    drawLine(projectToScreen(x, minY, 0), projectToScreen(x, maxY, 0), stationColors.deckSeam);
  }
  for (let y = minY; y <= maxY; y += plate) {
    drawLine(projectToScreen(minX, y, 0), projectToScreen(maxX, y, 0), stationColors.deckSeam);
  }
  for (let x = minX; x <= maxX; x += plate) {
    for (let y = minY; y <= maxY; y += plate) {
      const [boltX, boltY] = projectToScreen(x, y, 0);
      drawRectangle(boltX, boltY, 1, 1, stationColors.deckBolt);
    }
  }
  drawRectangle(left, deckTop - railHeight, right - left, 1, stationColors.rail);
  drawRectangle(left, deckTop, right - left, 1, stationColors.deckSeam);
  for (let x = left; x < right; x += railPostStep) {
    drawRectangle(x, deckTop - railHeight, 1, railHeight, stationColors.rail);
  }
}

/** The landing pad under the court, edged with hazard stripes and guide lights. */
function drawPad(): void {
  const { left: outerLeft, right: outerRight, far: farY, near: nearY } = pavingEdges;
  fillPolygon(floorQuad(outerLeft, farY, outerRight, nearY), stationColors.pad);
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
  for (let y = farY + guideLightStep; y < nearY; y += guideLightStep) {
    for (const x of [outerLeft - hazardWidth / 2, outerRight + hazardWidth / 2]) {
      const [screenX, screenY] = projectToScreen(x, y, 0);
      drawRectangle(screenX, screenY, 2, 1, stationColors.guideLight);
    }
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
  for (const crate of crates) {
    const { x, y, width, height } = crate;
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
