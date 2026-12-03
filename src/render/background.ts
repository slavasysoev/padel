// The baked world behind the players: landscape, court, walls, and the stands in each crowd mood.
import { cameraPan } from '../config/camera.js';
import {
  backWallHeight,
  centerX,
  courtLength,
  courtWidth,
  netY,
  serviceDistance,
  sideGlassLength,
  sideWallHeight,
} from '../config/court.js';
import { colors, screenHeight, screenWidth } from '../config/render.js';
import {
  backgroundSeed,
  backPostStep,
  courtTexture,
  glare,
  grassTexture,
  meshPeriod,
  paving,
  floodlightMasts,
  sidePostStep,
} from '../config/venue.js';
import { drawingContext, renderOffscreen } from '../gfx/canvas.js';
import {
  drawFoliage,
  drawLine,
  drawRectangle,
  fillEllipse,
  fillPolygon,
  type Blob,
} from '../gfx/primitives.js';
import { crossCourtWall, projectToScreen, sideWall } from '../gfx/projection.js';
import type { Point } from '../utils/geometry.js';
import { seededRandom } from '../utils/random.js';
import { lampTopOf, lampXs } from './lighting.js';
import { CrowdMode, drawStands } from './stands.js';

const marginX = cameraPan.marginX;
const marginY = cameraPan.marginY;
const left = -marginX;
const right = screenWidth + marginX;
const bottom = screenHeight + marginY;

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

/** Lines in the near half are drawn thicker: they are closer. */
const farLineThickness = 1;
const nearLineThickness = 2;
const frameThickness = 2;
/** Posts of the side walls closer than this are drawn thicker. */
const thickPostFromY = 12;

/** Stand mood; 2 background frames are baked for each. */
export const crowdModes: readonly CrowdMode[] = [CrowdMode.Calm, CrowdMode.Tense, CrowdMode.Cheer];
export const crowdFrames = 2;

let landscape: HTMLCanvasElement | null = null;

/**
 * The world behind the players for one crowd mood frame. The canvas is larger than the screen
 * by the camera pan margin on each side.
 */
export function buildBackground(mode: CrowdMode, frame: number): HTMLCanvasElement {
  landscape ??= renderOffscreen(drawLandscape, marginX, marginY);
  const base = landscape;
  return renderOffscreen(
    () => {
      drawingContext.drawImage(base, left, -marginY);
      drawStands(mode, frame);
    },
    marginX,
    marginY,
  );
}

function drawLandscape(): void {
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
  drawCourtSurface(random);
  drawLines();
  drawFarWall();
  drawSideWalls();
  drawFloodlightMasts();
  drawBigTree(integerBetween);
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
  const outerLeft = -paving.sideMargin;
  const outerRight = courtWidth + paving.sideMargin;
  const farY = -paving.farMargin;
  const nearY = courtLength + paving.nearMargin;
  const area: Point[] = [
    projectToScreen(outerLeft, farY, 0),
    projectToScreen(outerRight, farY, 0),
    projectToScreen(outerRight, nearY, 0),
    projectToScreen(outerLeft, nearY, 0),
  ];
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

function courtStrip(fromY: number, toY: number): Point[] {
  return [
    projectToScreen(0, fromY, 0),
    projectToScreen(courtWidth, fromY, 0),
    projectToScreen(courtWidth, toY, 0),
    projectToScreen(0, toY, 0),
  ];
}

function drawCourtSurface(random: () => number): void {
  fillPolygon(courtStrip(0, courtLength), colors.court);
  for (let y = 0; y < courtLength; y += courtTexture.bandStep) {
    fillPolygon(courtStrip(y, y + courtTexture.bandWidth), colors.courtBand);
  }
  for (let speckle = 0; speckle < courtTexture.speckles; speckle++) {
    const [x, y] = projectToScreen(random() * courtWidth, random() * courtLength, 0);
    drawRectangle(x, y, 1, 1, random() < 1 / 2 ? colors.courtSpeckle : colors.courtBand);
  }
}

function drawLines(): void {
  const farServiceY = netY - serviceDistance;
  const nearServiceY = netY + serviceDistance;
  const line = (fromX: number, fromY: number, toX: number, toY: number): void => {
    const thickness = Math.min(fromY, toY) >= netY ? nearLineThickness : farLineThickness;
    // Thick lines grow right: pull the right side line in so it stays on the court.
    const shift = fromX === courtWidth && toX === courtWidth ? 1 - thickness : 0;
    const from = projectToScreen(fromX, fromY, 0);
    const to = projectToScreen(toX, toY, 0);
    drawLine([from[0] + shift, from[1]], [to[0] + shift, to[1]], colors.lines, thickness);
  };
  line(0, 0, courtWidth, 0);
  line(0, courtLength, courtWidth, courtLength);
  for (const x of [0, courtWidth]) {
    line(x, 0, x, netY);
    line(x, netY, x, courtLength);
  }
  line(0, farServiceY, courtWidth, farServiceY);
  line(0, nearServiceY, courtWidth, nearServiceY);
  line(centerX, farServiceY, centerX, netY);
  line(centerX, netY, centerX, nearServiceY);
}

/** Top rail: a dark bar with a light edge. */
function drawRail(from: Point, to: Point): void {
  drawLine(from, to, colors.wallFrame, frameThickness);
  drawLine(from, to, colors.wallFrameLight);
}

function drawFarWall(): void {
  fillPolygon(crossCourtWall(0, backWallHeight), colors.glass);
  for (let index = 0; index < glare.count; index++) {
    const x = glare.startX + index * glare.step;
    fillPolygon(
      [
        projectToScreen(x, 0, glare.bottomZ),
        projectToScreen(x + glare.width, 0, glare.bottomZ),
        projectToScreen(x + glare.width + glare.lean, 0, glare.topZ),
        projectToScreen(x + glare.lean, 0, glare.topZ),
      ],
      colors.glassGlare,
    );
  }
  for (let x = 0; x <= courtWidth; x += backPostStep) {
    drawLine(
      projectToScreen(x, 0, 0),
      projectToScreen(x, 0, backWallHeight),
      colors.wallFrame,
      frameThickness,
    );
  }
  drawRail(projectToScreen(0, 0, backWallHeight), projectToScreen(courtWidth, 0, backWallHeight));
}

function drawSideWalls(): void {
  // Glass at the back lines, chain-link mesh in the middle.
  const meshFromY = sideGlassLength;
  const meshToY = courtLength - sideGlassLength;
  for (const x of [0, courtWidth]) {
    fillPolygon(sideWall(x, 0, meshFromY, sideWallHeight), colors.glass);
    fillPolygon(sideWall(x, meshToY, courtLength, sideWallHeight), colors.glass);
    fillPolygon(
      sideWall(x, meshFromY, meshToY, sideWallHeight),
      colors.wallFrame,
      (pixelX, pixelY) =>
        (pixelX + pixelY) % meshPeriod === 0 && (pixelX - pixelY) % meshPeriod === 0,
    );
    for (let y = 0; y <= courtLength; y += sidePostStep) {
      drawLine(
        projectToScreen(x, y, 0),
        projectToScreen(x, y, sideWallHeight),
        colors.wallFrame,
        y > thickPostFromY ? frameThickness : 1,
      );
    }
    drawRail(
      projectToScreen(x, 0, sideWallHeight),
      projectToScreen(x, courtLength, sideWallHeight),
    );
    drawLine(projectToScreen(x, 0, 0), projectToScreen(x, courtLength, 0), colors.wallFrame);
  }
}

function drawBigTree(integerBetween: (min: number, max: number) => number): void {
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

/** The masts with their lamp banks, unlit; at night the lighting draws the lamps lit over them. */
function drawFloodlightMasts(): void {
  const { lampSize, lampGap } = floodlightMasts;
  for (const mast of floodlightMasts.masts) {
    drawRectangle(mast.x - 1, mast.topY, 2, mast.footY - mast.topY, colors.wallFrame);
    drawRectangle(mast.x, mast.topY, 1, mast.footY - mast.topY, colors.wallFrameLight);
    const lamps = lampXs(mast.x);
    const bankLeft = lamps[0] - lampGap;
    const bankWidth = lamps[lamps.length - 1] + lampSize + lampGap - bankLeft;
    const lampTop = lampTopOf(mast);
    drawRectangle(bankLeft, lampTop - lampGap, bankWidth, lampSize + 2 * lampGap, colors.wallFrame);
    for (const lampX of lamps) {
      drawRectangle(lampX, lampTop, lampSize, lampSize, colors.lampUnlit);
    }
  }
}
