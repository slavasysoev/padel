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
  adBoards,
  backgroundSeed,
  backPostStep,
  baselineTick,
  bench,
  courtTexture,
  crowdView,
  farStands,
  floorSpeckleCount,
  glare,
  meshPeriod,
  runoff,
  sidePostStep,
  sideStands,
  spectatorSprite,
  surfaceMargin,
  umpire,
} from '../config/venue.js';
import { renderOffscreen } from '../gfx/canvas.js';
import { drawLine, drawRectangle, fillPolygon } from '../gfx/primitives.js';
import { crossCourtWall, projectToScreen, sideWall } from '../gfx/projection.js';
import type { Point } from '../utils/geometry.js';
import { randomPick, seededRandom } from '../utils/random.js';

// Constants of the integer hash that gives each spectator a stable pose.
const hashSeed = 0x9e3779b9;
const hashMultiplierFirst = 0x85ebca6b;
const hashSaltOffset = 0x632be5ab;
const hashMultiplierSecond = 0xc2b2ae35;
const hashShiftFirst = 15;
const hashMultiplierThird = 0x2c1b3c6d;
const hashShiftSecond = 13;
const uint32Range = 4294967296;
const armsSalt = 99;

/** Stand mood; 2 background frames are baked for each. */
export type CrowdMode = 'calm' | 'tense' | 'cheer';
export const crowdModes: readonly CrowdMode[] = ['calm', 'tense', 'cheer'];
export const crowdFrames = 2;

type WallSide = -1 | 1;

type Pose = {
  /** Lift above the seat, pixels (jumping). */
  lift: number;
  standing: boolean;
  arms: boolean;
};

/** Everything the drawing of one baked frame shares. */
type BakeContext = {
  /** Spectator placement and colors are the same in all frames — only the poses change. */
  random: () => number;
  mode: CrowdMode;
  frame: number;
  spectatorCount: number;
};

/** Integer hash → [0, 1): the pose depends on the spectator's number, not on the placement generator. */
function hash01(index: number, salt: number): number {
  let hash =
    Math.imul(index ^ hashSeed, hashMultiplierFirst) ^
    Math.imul(salt + hashSaltOffset, hashMultiplierSecond);
  hash = Math.imul(hash ^ (hash >>> hashShiftFirst), hashMultiplierThird);
  hash ^= hash >>> hashShiftSecond;
  return (hash >>> 0) / uint32Range;
}

function poseFor(spectatorIndex: number, mode: CrowdMode, frame: number): Pose {
  const trait = hash01(spectatorIndex, 0);
  const now = hash01(spectatorIndex, frame + 1);
  if (mode === 'calm') {
    return {
      lift: trait < crowdView.calmBob && frame === 1 ? 1 : 0,
      standing: false,
      arms: false,
    };
  }
  if (mode === 'tense') {
    return {
      lift: now < crowdView.tenseBob ? 1 : 0,
      standing: trait < crowdView.tenseStand,
      arms: false,
    };
  }
  const standing = trait < crowdView.cheerStand;
  const arms = standing && hash01(spectatorIndex, armsSalt) < crowdView.cheerArms;
  // Those raising their arms jump out of sync: half in one frame, half in the other.
  let lift = 0;
  if (arms && (spectatorIndex + frame) % 2 === 0) {
    lift = 2;
  } else if (now < crowdView.lowLiftChance) {
    lift = 1;
  }
  return { lift, standing, arms };
}

function nextPose(context: BakeContext): Pose {
  return poseFor(context.spectatorCount++, context.mode, context.frame);
}

/** Background: stands with spectators in mode/frame poses, surface, markings and walls. */
export function buildBackground(mode: CrowdMode, frame: number): HTMLCanvasElement {
  return renderOffscreen(() => {
    const context: BakeContext = {
      random: seededRandom(backgroundSeed),
      mode,
      frame,
      spectatorCount: 0,
    };
    drawSurroundings(context);
    drawCourtSurface();
    drawLines();
    drawFarWall();
    drawSideWalls();
  });
}

/** Point outside the side wall: distance meters from it. */
function outsideWall(side: WallSide, distance: number, y: number, z: number): Point {
  return projectToScreen(side < 0 ? -distance : courtWidth + distance, y, z);
}

/** Horizontal rectangle outside the side wall. */
function sideQuad(
  side: WallSide,
  nearOffset: number,
  farOffset: number,
  fromY: number,
  toY: number,
  z: number,
): Point[] {
  return [
    outsideWall(side, nearOffset, fromY, z),
    outsideWall(side, nearOffset, toY, z),
    outsideWall(side, farOffset, toY, z),
    outsideWall(side, farOffset, fromY, z),
  ];
}

function drawSurroundings(context: BakeContext): void {
  const random = context.random;
  drawRectangle(0, 0, screenWidth, screenHeight, colors.floor);
  for (let speckle = 0; speckle < floorSpeckleCount; speckle++) {
    const x = Math.floor(random() * screenWidth);
    const y = Math.floor(random() * screenHeight);
    drawRectangle(x, y, 1, 1, randomPick(colors.floorSpeckles, random));
  }

  drawFarStands(context);
  fillPolygon(
    [
      projectToScreen(-runoff, -surfaceMargin, 0),
      projectToScreen(courtWidth + runoff, -surfaceMargin, 0),
      projectToScreen(courtWidth + runoff, courtLength + surfaceMargin, 0),
      projectToScreen(-runoff, courtLength + surfaceMargin, 0),
    ],
    colors.runoff,
  );
  for (const side of [-1, 1] as WallSide[]) {
    drawSideStands(side, context);
    drawAdBoards(side);
  }
  drawBenches();
  drawUmpireChair();
}

/** Far stand: body 3x2, head 1x1, rows in a checkerboard pattern. */
function drawFarStands(context: BakeContext): void {
  const stand = farStands;
  const random = context.random;
  drawRectangle(0, stand.top, screenWidth, stand.bottom - stand.top, colors.stands);
  for (
    let y = stand.top + stand.headroom, row = 0;
    y + stand.headroom <= stand.bottom;
    y += stand.rowHeight, row++
  ) {
    for (let x = 2 + (row % 2) * 2; x < screenWidth - 2; x += stand.seatStep) {
      if (random() < stand.emptySeatChance) {
        continue;
      }
      const shirt = randomPick(colors.crowdShirts, random);
      const skin = randomPick(colors.crowdSkin, random);
      const pose = nextPose(context);
      const top = y - (pose.lift + (pose.standing ? 1 : 0));
      drawRectangle(x, top + 1, spectatorSprite.bodyWidth, 2 + (pose.standing ? 1 : 0), shirt);
      drawRectangle(x + 1, top, 1, 1, skin);
      if (pose.arms) {
        drawRectangle(x - 1, top - 1, 1, 2, skin);
        drawRectangle(x + spectatorSprite.bodyWidth, top - 1, 1, 2, skin);
      }
    }
  }
  drawRectangle(0, stand.top, screenWidth, 1, colors.standsEdge);
  drawRectangle(0, stand.bottom, screenWidth, 1, colors.standsEdge);
}

/** Side stepped stand: rows farther from the court (upper ones) are drawn first. */
function drawSideStands(side: WallSide, context: BakeContext): void {
  const stand = sideStands;
  const random = context.random;
  for (let row = stand.rows - 1; row >= 0; row--) {
    const nearOffset = stand.firstGap + row * stand.rowDepth;
    const farOffset = nearOffset + stand.rowDepth;
    const z = (row + 1) * stand.rowRise;
    // Riser (the vertical face of a row) and the step itself.
    fillPolygon(
      [
        outsideWall(side, nearOffset, stand.minY, z - stand.rowRise),
        outsideWall(side, nearOffset, stand.maxY, z - stand.rowRise),
        outsideWall(side, nearOffset, stand.maxY, z),
        outsideWall(side, nearOffset, stand.minY, z),
      ],
      colors.standsRiser,
    );
    fillPolygon(
      sideQuad(side, nearOffset, farOffset, stand.minY, stand.maxY, z),
      colors.standsTread[row % 2],
    );
    drawLine(
      outsideWall(side, nearOffset, stand.minY, z),
      outsideWall(side, nearOffset, stand.maxY, z),
      colors.standsEdge,
    );

    const shift = ((row % 2) * stand.seatStep) / 2;
    for (
      let y = stand.minY + stand.seatInset + shift;
      y < stand.maxY - stand.seatEndMargin;
      y += stand.seatStep
    ) {
      if (random() < stand.emptySeatChance) {
        continue;
      }
      const [seatX, seatY] = outsideWall(side, (nearOffset + farOffset) / 2, y, z);
      const shirt = randomPick(colors.crowdShirts, random);
      const skin = randomPick(colors.crowdSkin, random);
      const hair = randomPick(colors.crowdHair, random);
      const pose = nextPose(context);
      const x = Math.round(seatX);
      const bodyHeight = pose.standing
        ? spectatorSprite.standingBodyHeight
        : spectatorSprite.seatedBodyHeight;
      const footY = Math.round(seatY) - pose.lift;
      const headX = x - 1 + (side < 0 ? 1 : 0);
      const headY = footY - bodyHeight - 2;
      drawRectangle(x - 1, footY - bodyHeight, spectatorSprite.bodyWidth, bodyHeight, shirt);
      drawRectangle(headX, headY, 2, 2, skin);
      drawRectangle(headX, headY, 2, 1, hair);
      if (pose.arms) {
        drawRectangle(x - 2, headY - 1, 1, spectatorSprite.armHeight, skin);
        drawRectangle(x + 2, headY - 1, 1, spectatorSprite.armHeight, skin);
      }
    }
  }
}

/** Advertising boards: colored panels with a "sign" made of pixel strokes. */
function drawAdBoards(side: WallSide): void {
  const board = adBoards;
  let boardIndex = side < 0 ? 0 : 2;
  for (
    let y = board.startY;
    y + board.length <= courtLength;
    y += board.length + board.gap, boardIndex++
  ) {
    // Space reserved for the umpire chair.
    if (Math.abs(y + board.length / 2 - netY) < board.length / 2 && side > 0) {
      continue;
    }
    const color = colors.adBoards[boardIndex % colors.adBoards.length];
    fillPolygon(
      sideQuad(side, board.nearOffset, board.farOffset, y, y + board.length, board.z),
      color,
    );
    const middleOffset = (board.nearOffset + board.farOffset) / 2;
    fillPolygon(
      sideQuad(
        side,
        middleOffset - board.textHalfWidth,
        middleOffset + board.textHalfWidth,
        y + board.textInset,
        y + board.length - board.textInset,
        board.z,
      ),
      colors.adText,
      (_x, pixelY) => pixelY % board.textStripe !== 0,
    );
  }
}

function drawBenches(): void {
  const side: WallSide = -1;
  const middleOffset = (bench.nearOffset + bench.farOffset) / 2;
  for (const direction of [-1, 1]) {
    const innerY = netY + direction * bench.halfGap;
    const outerY = netY + direction * (bench.halfGap + bench.length);
    const startY = Math.min(innerY, outerY);
    const endY = Math.max(innerY, outerY);
    for (const legY of [startY + bench.legInset, endY - bench.legInset]) {
      drawLine(
        outsideWall(side, bench.nearOffset, legY, 0),
        outsideWall(side, bench.nearOffset, legY, bench.z),
        colors.benchLegs,
      );
    }
    fillPolygon(
      sideQuad(side, bench.nearOffset, bench.farOffset, startY, endY, bench.z),
      colors.bench,
    );
    const [towelX, towelY] = outsideWall(side, middleOffset, startY + bench.towelY, bench.z);
    drawRectangle(towelX - 1, towelY - 1, bench.towelWidth, 2, colors.towel);
    const [bottleX, bottleY] = outsideWall(side, middleOffset, endY - bench.bottleY, bench.z);
    drawRectangle(bottleX, bottleY - 2, 1, 2, colors.bottle);
    drawRectangle(bottleX + 2, bottleY - 2, 1, 2, colors.bottle);
  }
}

function drawUmpireChair(): void {
  const side: WallSide = 1;
  for (const offset of [umpire.nearOffset, umpire.farOffset]) {
    for (const deltaY of [-umpire.halfWidth, umpire.halfWidth]) {
      drawLine(
        outsideWall(side, offset, netY + deltaY, 0),
        outsideWall(side, offset, netY + deltaY, umpire.seatZ),
        colors.chairFrame,
      );
    }
  }
  // Ladder rungs.
  for (let z = umpire.ladderStart; z < umpire.seatZ; z += umpire.ladderStep) {
    drawLine(
      outsideWall(side, umpire.nearOffset, netY - umpire.halfWidth, z),
      outsideWall(side, umpire.nearOffset, netY + umpire.halfWidth, z),
      colors.chairFrame,
    );
  }
  fillPolygon(
    sideQuad(
      side,
      umpire.nearOffset,
      umpire.farOffset,
      netY - umpire.halfWidth,
      netY + umpire.halfWidth,
      umpire.seatZ,
    ),
    colors.bench,
  );
  const [seatX, seatY] = outsideWall(
    side,
    (umpire.nearOffset + umpire.farOffset) / 2,
    netY,
    umpire.seatZ,
  );
  const x = Math.round(seatX);
  const y = Math.round(seatY);
  drawRectangle(
    x - 1,
    y - umpire.bodyHeight,
    umpire.bodyWidth,
    umpire.bodyHeight,
    colors.umpireShirt,
  );
  drawRectangle(x - 1, y - umpire.headY, umpire.headSize, umpire.headSize, colors.crowdSkin[0]);
  drawRectangle(x - 1, y - umpire.headY, umpire.headSize, 1, colors.crowdHair[3]);
}

function drawCourtSurface(): void {
  const surface = [
    projectToScreen(0, 0, 0),
    projectToScreen(courtWidth, 0, 0),
    projectToScreen(courtWidth, courtLength, 0),
    projectToScreen(0, courtLength, 0),
  ];
  fillPolygon(surface, colors.court);
  fillPolygon(
    surface,
    colors.courtTexture,
    (x, y) => (x * courtTexture.stepX + y * courtTexture.stepY) % courtTexture.period === 0,
  );
}

function drawLines(): void {
  const lineColor = colors.lines;
  const farServiceY = netY - serviceDistance;
  const nearServiceY = netY + serviceDistance;
  drawLine(
    projectToScreen(0, farServiceY, 0),
    projectToScreen(courtWidth, farServiceY, 0),
    lineColor,
  );
  drawLine(
    projectToScreen(0, nearServiceY, 0),
    projectToScreen(courtWidth, nearServiceY, 0),
    lineColor,
  );
  drawLine(
    projectToScreen(centerX, farServiceY, 0),
    projectToScreen(centerX, nearServiceY, 0),
    lineColor,
  );
  // Tick marks at the center of the back lines.
  const far = projectToScreen(centerX, 0, 0);
  const near = projectToScreen(centerX, courtLength, 0);
  drawLine(far, [far[0], far[1] + baselineTick], lineColor);
  drawLine([near[0], near[1] - baselineTick], near, lineColor);
}

function drawFarWall(): void {
  const quad = crossCourtWall(0, backWallHeight);
  const [, , topRight, topLeft] = quad;
  fillPolygon(quad, colors.glass);
  drawLine(topLeft, topRight, colors.wallFrame);
  for (let x = 0; x <= courtWidth; x += backPostStep) {
    drawLine(projectToScreen(x, 0, 0), projectToScreen(x, 0, backWallHeight), colors.wallFrame);
  }
  // Diagonal glare on the glass.
  for (let index = 0; index < glare.count; index++) {
    const x = 1 + index * glare.step;
    drawLine(
      projectToScreen(x, 0, glare.bottomZ),
      projectToScreen(x + glare.width, 0, glare.topZ),
      colors.glassGlare,
    );
  }
}

function drawSideWalls(): void {
  // Glass at the back lines, chain-link mesh in the middle.
  const sections: [number, number, boolean][] = [
    [0, sideGlassLength, true],
    [sideGlassLength, courtLength - sideGlassLength, false],
    [courtLength - sideGlassLength, courtLength, true],
  ];
  for (const x of [0, courtWidth]) {
    for (const [fromY, toY, isGlass] of sections) {
      const quad = sideWall(x, fromY, toY, sideWallHeight);
      if (isGlass) {
        fillPolygon(quad, colors.glass);
      } else {
        fillPolygon(quad, colors.mesh, (pixelX, pixelY) => (pixelX + pixelY) % meshPeriod === 0);
      }
    }
    drawLine(
      projectToScreen(x, 0, sideWallHeight),
      projectToScreen(x, courtLength, sideWallHeight),
      colors.wallFrame,
    );
    for (let y = 0; y <= courtLength; y += sidePostStep) {
      drawLine(projectToScreen(x, y, 0), projectToScreen(x, y, sideWallHeight), colors.wallFrame);
    }
    drawLine(projectToScreen(x, 0, 0), projectToScreen(x, courtLength, 0), colors.courtEdge);
  }
}
