// The outdoor club: hills, trees and a lawn around a paved court, floodlight masts, a big tree and
// flowering bushes; the day turns to night over the match.
import { cameraPan } from '../../config/camera.js';
import { haze, hillside, lawn, slabs } from '../../config/materials.js';
import { colors, dayCycle, screenHeight, screenWidth } from '../../config/render.js';
import { backgroundSeed, floodlightMasts, grassTexture } from '../../config/venue.js';
import {
  drawLine,
  drawRectangle,
  fillEllipse,
  fillPolygon,
  type Blob,
} from '../../gfx/primitives.js';
import { paintFloor, paintPixels } from '../../gfx/paint.js';
import { floorPointAt } from '../../gfx/projection.js';
import { modulo } from '../../utils/math.js';
import { mixChannels } from '../../utils/color.js';
import { hashRandom, seededRandom } from '../../utils/random.js';
import { backdropEdges, cornerShift, pavingEdges } from '../court/background.js';
import { drawLampBank } from '../court/lighting.js';
import { patchShift, rampOf, toneAt } from '../materials.js';
import { drawLeaves } from './leaves.js';
import { drawClubAir } from './clubAir.js';
import { drawGrounds, drawGroundsLamps, drawGroundsMotion } from './clubGrounds.js';
import { clubSkyImage } from './clubSky.js';
import { drawTreesBehindHedge } from './clubTrees.js';
import { tileSeedSteps } from './skyBands.js';
import type { Theme } from './theme.js';

/** Rolling hills: base height plus two sine waves. */
const farHills = {
  baseY: 62,
  waves: [
    { amplitude: 9, frequency: 0.011, phase: 1 },
    { amplitude: 5, frequency: 0.033, phase: 0 },
  ],
};
const nearHills = {
  baseY: 74,
  waves: [
    { amplitude: 6, frequency: 0.019, phase: 3 },
    { amplitude: 3, frequency: 0.051, phase: 0 },
  ],
};
/** The color of the air before what stands far: the sky at the horizon. */
const air = colors.sky[colors.sky.length - 1];
const treeLine = { minStep: 12, maxStep: 20, minY: 74, maxY: 80, minRadius: 8, maxRadius: 13 };
const grassTop = 86;
const tuftTop = 92;
/**
 * The landscape is scattered tile by tile, each tile with its own seed: a frame of another size
 * shows more or less of the same one. `grassTexture` counts the tufts of a tile: the lawn of the screen.
 */
const landscapeTile = {
  width: screenWidth + 2 * cameraPan.marginX,
  height: screenHeight + cameraPan.marginY - grassTop,
};
const hedge = { step: 7, y: 82, jitter: 1, minRadius: 6, maxRadius: 8, baseY: 88, baseHeight: 2 };

/** Big tree on the right, screen pixels. */
const bigTree = {
  trunk: { bottomLeft: 580, bottomRight: 598, topLeft: 577, topRight: 590, bottom: 160, top: 70 },
  darkSideBottom: 592,
  darkSideTop: 587,
  lightSideBottom: 584,
  lightSideTop: 579,
  shadow: { x: 589, radiusX: 16, radiusY: 3 },
  branches: [
    { fromX: 584, fromY: 100, toX: 545, toY: 50 },
    { fromX: 586, fromY: 90, toX: 625, toY: 40 },
  ],
  branchThickness: 4,
  crown: { blobs: 26, left: 480, right: 660, top: -20, bottom: 70, minRadius: 12, maxRadius: 24 },
};

const foregroundSeed = 5;
/** Bushes in the bottom corners, pixels, for a frame that is just the screen; the flowers are scattered over them. */
const cornerBushes: Blob[][] = [
  [
    { x: 18, y: 352, radius: 26 },
    { x: 58, y: 362, radius: 22 },
    { x: -6, y: 330, radius: 20 },
    { x: 92, y: 370, radius: 16 },
  ],
  [
    { x: 628, y: 340, radius: 28 },
    { x: 590, y: 362, radius: 22 },
    { x: 556, y: 372, radius: 15 },
  ],
];
const flowersPerBush = 6;
const flowerSpread = 0.7;
/** Flowers grow on the upper part of a bush: how far below its center they may be, in radii. */
const flowerLowest = 0.3;

type Tile = { left: number; top: number; random: () => number };

export const clubTheme: Theme = {
  lightCycle: dayCycle,
  stands: {
    main: colors.wood,
    light: colors.woodLight,
    dark: colors.woodDark,
    shadow: colors.woodShadow,
    end: colors.woodEnd,
  },
  walls: { frame: colors.wallFrame, light: colors.wallFrameLight },
  isDetailed: true,
  drawBackdrop,
  drawBesideCourt: () => {
    drawFloodlightMasts();
    drawBigTree();
  },
  drawForeground,
  drawMotion: drawGroundsMotion,
  drawAboveLight: (elapsed) => {
    drawGroundsLamps();
    drawClubAir(elapsed);
  },
  skyImage: clubSkyImage,
};

/** The tiles that cover the lawn, row by row: the first row reaches up to the trees behind the hedge. */
function landscapeTiles(): Tile[] {
  const { left, right, bottom } = backdropEdges();
  const { width, height } = landscapeTile;
  const tiles: Tile[] = [];
  for (let row = 0; grassTop + row * height < bottom; row++) {
    const firstColumn = Math.floor((left + cameraPan.marginX) / width);
    for (let column = firstColumn; column * width - cameraPan.marginX < right; column++) {
      const seed = backgroundSeed + column * tileSeedSteps.column + row * tileSeedSteps.row;
      tiles.push({
        left: column * width - cameraPan.marginX,
        top: grassTop + row * height,
        random: seededRandom(seed),
      });
    }
  }
  return tiles;
}

function between(random: () => number, min: number, max: number): number {
  return min + (max - min) * random();
}

function integerBetween(random: () => number, min: number, max: number): number {
  return Math.floor(between(random, min, max + 1));
}

function drawBackdrop(): void {
  const { left, right } = backdropEdges();
  const tiles = landscapeTiles();
  const topTiles = tiles.filter(({ top }) => top === grassTop);

  drawHills(farHills, colors.farHills);
  const trees: Blob[] = [];
  for (const { left: tileLeft, random } of topTiles) {
    const end = tileLeft + landscapeTile.width + treeLine.maxStep;
    for (let x = tileLeft - treeLine.minStep; x < end;) {
      trees.push({
        x,
        y: integerBetween(random, treeLine.minY, treeLine.maxY),
        radius: integerBetween(random, treeLine.minRadius, treeLine.maxRadius),
      });
      x += integerBetween(random, treeLine.minStep, treeLine.maxStep);
    }
  }
  drawHills(nearHills, colors.nearHills);
  drawTreesBehindHedge();
  drawLeaves(trees, colors.tree[1], { color: air, share: haze.farTrees });

  drawLawn();
  tiles.forEach(drawTufts);
  const bushes: Blob[] = [];
  for (const { left: tileLeft, random } of topTiles) {
    const end = tileLeft + landscapeTile.width + hedge.step;
    for (let x = tileLeft - hedge.step; x < end; x += hedge.step) {
      bushes.push({
        x,
        y: hedge.y + integerBetween(random, -hedge.jitter, hedge.jitter),
        radius: integerBetween(random, hedge.minRadius, hedge.maxRadius),
      });
    }
  }
  drawLeaves(bushes, colors.hedge[2], { color: air, share: haze.hedge });
  drawRectangle(left, hedge.baseY, right - left, hedge.baseHeight, colors.hedge[0]);

  drawGrounds();
  drawPaving();
}

/** The lawn from the hedge down: mown stripes running away from the viewer, patches and blades. */
function drawLawn(): void {
  const { left, right, bottom } = backdropEdges();
  const grass = rampOf(colors.grass);
  const area = { left, top: grassTop, width: right - left, height: bottom - grassTop };
  paintPixels(area, (x, y) => {
    const point = floorPointAt(x + 1 / 2, y + 1 / 2);
    const isLitStripe = modulo(Math.floor(point.x / lawn.stripeWidth), 2) === 0;
    const patch = patchShift(point.x, point.y, lawn);
    // A blade is two pixels tall; neighboring columns start theirs a row apart.
    const blade = hashRandom(x, (y + (x & 1)) >> 1);
    let shift = (isLitStripe ? lawn.stripe : -lawn.stripe) + patch;
    if (blade < lawn.shadedShare) {
      shift -= 1;
    } else if (blade > 1 - lawn.litShare) {
      shift += 1;
    }
    return toneAt(grass, shift, x, y);
  });
}

function drawTufts({ left, top, random }: Tile): void {
  const right = left + landscapeTile.width;
  const bottom = top + landscapeTile.height;
  for (let tuft = 0; tuft < grassTexture.tufts; tuft++) {
    const x = Math.round(between(random, left, right));
    const y = Math.round(between(random, Math.max(top, tuftTop), bottom));
    drawRectangle(x, y, 1, 1, colors.grassTuft);
    drawRectangle(x - 1, y - 1, 1, 1, colors.grassTuft);
    drawRectangle(x + 1, y - 1, 1, 1, colors.grassTuft);
    drawRectangle(x, y + 1, 1, 1, colors.grassDark);
  }
}

function drawHills(hills: typeof farHills, color: string): void {
  const { left, right } = backdropEdges();
  const ramp = rampOf(color);
  const crestAt = (x: number): number =>
    Math.round(
      hills.waves.reduce(
        (y, wave) => y + wave.amplitude * Math.sin(x * wave.frequency + wave.phase),
        hills.baseY,
      ),
    );
  const top = hills.baseY - hills.waves.reduce((sum, wave) => sum + wave.amplitude, 0);
  paintPixels({ left, top, width: right - left, height: grassTop - top }, (x, y) => {
    const below = y - crestAt(x);
    if (below < 0) {
      return null;
    }
    const patch = patchShift(x, 2 * y, hillside);
    const tone = toneAt(ramp, below === 0 ? hillside.crest : patch, x, y);
    return mixChannels(tone, air, haze.hills + below * hillside.fade);
  });
}

/** Slabs around the court, each a shade of its own, with the joints between. */
function drawPaving(): void {
  const { left, right, far, near } = pavingEdges();
  const ramp = rampOf(colors.paving);
  const slabOf = (x: number, y: number): [number, number] => {
    const point = floorPointAt(x, y);
    return [Math.floor(point.x / slabs.slabSize), Math.floor(point.y / slabs.slabSize)];
  };
  paintFloor(left, far, right, near, (_, x, y) => {
    const [column, row] = slabOf(x + 1 / 2, y + 1 / 2);
    const isJoint =
      slabOf(x - 1 / 2, y + 1 / 2)[0] !== column || slabOf(x + 1 / 2, y - 1 / 2)[1] !== row;
    const shade = (hashRandom(column, row) - 1 / 2) * slabs.shade;
    const grain = (hashRandom(x, y) - 1 / 2) * slabs.grain;
    return toneAt(ramp, isJoint ? -slabs.joint : shade + grain, x, y);
  });
}

function drawBigTree(): void {
  const random = seededRandom(backgroundSeed);
  const tree = bigTree;
  const trunk = tree.trunk;
  fillPolygon(
    [
      [trunk.bottomLeft, trunk.bottom],
      [trunk.bottomRight, trunk.bottom],
      [trunk.topRight, trunk.top],
      [trunk.topLeft, trunk.top],
    ],
    colors.bark[1],
  );
  fillPolygon(
    [
      [tree.darkSideBottom, trunk.bottom],
      [trunk.bottomRight, trunk.bottom],
      [trunk.topRight, trunk.top],
      [tree.darkSideTop, trunk.top],
    ],
    colors.bark[0],
  );
  fillPolygon(
    [
      [trunk.bottomLeft, trunk.bottom],
      [tree.lightSideBottom, trunk.bottom],
      [tree.lightSideTop, trunk.top],
      [trunk.topLeft, trunk.top],
    ],
    colors.bark[2],
  );
  fillEllipse(tree.shadow.x, trunk.bottom, tree.shadow.radiusX, tree.shadow.radiusY, colors.shadow);
  for (const branch of tree.branches) {
    drawLine(
      [branch.fromX, branch.fromY],
      [branch.toX, branch.toY],
      colors.bark[1],
      tree.branchThickness,
    );
  }
  const crown = tree.crown;
  const blobs: Blob[] = [];
  for (let index = 0; index < crown.blobs; index++) {
    blobs.push({
      x: integerBetween(random, crown.left, crown.right),
      y: integerBetween(random, crown.top, crown.bottom),
      radius: integerBetween(random, crown.minRadius, crown.maxRadius),
    });
  }
  blobs.sort((first, second) => first.y - second.y);
  drawLeaves(blobs, colors.tree[2]);
}

/** The masts with their lamp banks. */
function drawFloodlightMasts(): void {
  for (const mast of floodlightMasts.masts) {
    drawRectangle(mast.x - 1, mast.topY, 2, mast.footY - mast.topY, colors.wallFrame);
    drawRectangle(mast.x, mast.topY, 1, mast.footY - mast.topY, colors.wallFrameLight);
    drawLampBank(mast, colors.wallFrame);
  }
}

/** Flowering bushes in the bottom corners. */
function drawForeground(): void {
  const random = seededRandom(foregroundSeed);
  const corners = cornerBushes.map((bushes) => {
    const [shiftX, shiftY] = cornerShift(bushes[0].x);
    return bushes.map(({ x, y, radius }) => ({ x: x + shiftX, y: y + shiftY, radius }));
  });
  for (const bushes of corners) {
    drawLeaves(bushes, colors.hedge[2]);
  }
  for (const bushes of corners) {
    for (const bush of bushes) {
      for (let index = 0; index < flowersPerBush; index++) {
        const x = bush.x + (random() * 2 - 1) * bush.radius * flowerSpread;
        const below = random() * (1 + flowerLowest) - 1;
        const y = bush.y + below * bush.radius * flowerSpread;
        drawRectangle(x, y, 2, 2, colors.flowers[index % colors.flowers.length]);
        drawRectangle(x, y - 1, 1, 1, colors.flowerGlint);
      }
    }
  }
}
