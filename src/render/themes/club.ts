// The outdoor club: hills, trees and a lawn around a paved court, floodlight masts, a big tree and
// flowering bushes; the day turns to night over the match.
import { courtWidth } from '../../config/court.js';
import { colors, dayCycle } from '../../config/render.js';
import { backgroundSeed, floodlightMasts, grassTexture, paving } from '../../config/venue.js';
import {
  drawFoliage,
  drawLine,
  drawRectangle,
  fillEllipse,
  fillPolygon,
  type Blob,
} from '../../gfx/primitives.js';
import { floorQuad, projectToScreen } from '../../gfx/projection.js';
import { seededRandom } from '../../utils/random.js';
import { backdropEdges, pavingEdges } from '../background.js';
import { drawLampBank } from '../lighting.js';
import { clubSkyImage } from './clubSky.js';
import type { Theme } from './theme.js';

const { left, right, bottom } = backdropEdges;

/** Rolling hills: base height plus two sine waves; speckles every few columns. */
const farHills = {
  baseY: 62,
  waves: [
    { amplitude: 9, frequency: 0.011, phase: 1 },
    { amplitude: 5, frequency: 0.033, phase: 0 },
  ],
  speckleEvery: 3,
  speckleOffset: 0,
  speckleDepth: 3,
  speckleSpread: 7,
};
const nearHills = {
  baseY: 74,
  waves: [
    { amplitude: 6, frequency: 0.019, phase: 3 },
    { amplitude: 3, frequency: 0.051, phase: 0 },
  ],
  speckleEvery: 4,
  speckleOffset: 1,
  speckleDepth: 2,
  speckleSpread: 5,
};
const treeLine = { minStep: 12, maxStep: 20, minY: 74, maxY: 80, minRadius: 8, maxRadius: 13 };
const grassTop = 86;
const tuftTop = 92;
const hedge = { step: 7, y: 82, jitter: 1, minRadius: 6, maxRadius: 8, baseY: 88, baseHeight: 2 };
const pavingSpeckle = { stepX: 7, stepY: 13, period: 17 };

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
/** Bushes in the bottom corners, screen pixels; the flowers are scattered over them. */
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
  drawBackdrop,
  drawBesideCourt: () => {
    drawFloodlightMasts();
    drawBigTree();
  },
  drawForeground,
  skyImage: clubSkyImage,
};

function drawBackdrop(): void {
  const random = seededRandom(backgroundSeed);
  const between = (min: number, max: number): number => min + (max - min) * random();
  const integerBetween = (min: number, max: number): number => Math.floor(between(min, max + 1));

  drawHills(farHills, colors.farHills, colors.farHillsSpeckle);
  const trees: Blob[] = [];
  for (let x = left - treeLine.minStep; x < right + treeLine.maxStep;) {
    trees.push({
      x,
      y: integerBetween(treeLine.minY, treeLine.maxY),
      radius: integerBetween(treeLine.minRadius, treeLine.maxRadius),
    });
    x += integerBetween(treeLine.minStep, treeLine.maxStep);
  }
  drawHills(nearHills, colors.nearHills, colors.nearHillsSpeckle);
  drawFoliage(trees, colors.farTrees);

  drawRectangle(left, grassTop, right - left, bottom - grassTop, colors.grass);
  for (let speckle = 0; speckle < grassTexture.speckles; speckle++) {
    const color = random() < 1 / 2 ? colors.grassDark : colors.grassLight;
    drawRectangle(between(left, right), between(grassTop, bottom), 1, 1, color);
  }
  for (let tuft = 0; tuft < grassTexture.tufts; tuft++) {
    const x = Math.round(between(left, right));
    const y = Math.round(between(tuftTop, bottom));
    drawRectangle(x, y, 1, 1, colors.grassTuft);
    drawRectangle(x - 1, y - 1, 1, 1, colors.grassTuft);
    drawRectangle(x + 1, y - 1, 1, 1, colors.grassTuft);
    drawRectangle(x, y + 1, 1, 1, colors.grassDark);
  }
  const bushes: Blob[] = [];
  for (let x = left - hedge.step; x < right + hedge.step; x += hedge.step) {
    bushes.push({
      x,
      y: hedge.y + integerBetween(-hedge.jitter, hedge.jitter),
      radius: integerBetween(hedge.minRadius, hedge.maxRadius),
    });
  }
  drawFoliage(bushes, colors.hedge);
  drawRectangle(left, hedge.baseY, right - left, hedge.baseHeight, colors.hedge[0]);

  drawPaving();
}

function drawHills(hills: typeof farHills, color: string, speckleColor: string): void {
  for (let x = left; x < right; x++) {
    let y = hills.baseY;
    for (const wave of hills.waves) {
      y += wave.amplitude * Math.sin(x * wave.frequency + wave.phase);
    }
    y = Math.round(y);
    drawRectangle(x, y, 1, bottom - y, color);
    if (x % hills.speckleEvery === hills.speckleOffset) {
      drawRectangle(x, y + hills.speckleDepth + (x % hills.speckleSpread), 1, 1, speckleColor);
    }
  }
}

function drawPaving(): void {
  const { left: outerLeft, right: outerRight, far: farY, near: nearY } = pavingEdges;
  const area = floorQuad(outerLeft, farY, outerRight, nearY);
  fillPolygon(area, colors.paving);
  fillPolygon(
    area,
    colors.pavingSpeckle,
    (x, y) => (x * pavingSpeckle.stepX + y * pavingSpeckle.stepY) % pavingSpeckle.period === 0,
  );
  for (let y = paving.jointStart; y < nearY - 1; y += paving.jointStep) {
    drawLine(
      projectToScreen(outerLeft, y, 0),
      projectToScreen(-paving.jointInnerGap, y, 0),
      colors.pavingJoint,
    );
    drawLine(
      projectToScreen(courtWidth + paving.jointInnerGap, y, 0),
      projectToScreen(outerRight, y, 0),
      colors.pavingJoint,
    );
  }
  for (const x of [outerLeft, outerRight]) {
    drawLine(projectToScreen(x, farY, 0), projectToScreen(x, nearY, 0), colors.pavingJoint);
  }
}

function drawBigTree(): void {
  const random = seededRandom(backgroundSeed);
  const integerBetween = (min: number, max: number): number =>
    Math.floor(min + (max + 1 - min) * random());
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
      x: integerBetween(crown.left, crown.right),
      y: integerBetween(crown.top, crown.bottom),
      radius: integerBetween(crown.minRadius, crown.maxRadius),
    });
  }
  blobs.sort((first, second) => first.y - second.y);
  drawFoliage(blobs, colors.tree);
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
  for (const bushes of cornerBushes) {
    drawFoliage(bushes, colors.hedge);
  }
  for (const bushes of cornerBushes) {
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
