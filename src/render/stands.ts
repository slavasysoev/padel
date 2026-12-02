// Wooden stands along the side walls with spectators facing the court, the umpire and the bench.
import { courtWidth, netY } from '../config/court.js';
import { colors } from '../config/render.js';
import { bench, crowdView, spectatorScale, stands, standsSeed, umpire } from '../config/venue.js';
import { drawLine, drawRectangle, fillEllipse, fillPolygon } from '../gfx/primitives.js';
import { depthScale, projectToScreen } from '../gfx/projection.js';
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
/** A standing spectator is drawn this much higher than a seated one, pixels. */
const standingRise = 2;

/** Spectator sprite at scale 1, pixels; seen from behind, head turned to the court. */
const spectatorShape = {
  bodyWidth: 7,
  bodyHeight: 6,
  headSize: 5,
  armWidth: 1.4,
  armHeight: 6,
  armRaise: 2,
  shoulderShade: 2,
  faceWidth: 1.6,
  faceTop: 2,
  /** From this scale on, the head turns toward the court by a pixel. */
  headTurnScale: 0.8,
  /** Heads at least this wide get rounded corners. */
  roundHeadSize: 4,
};

/** Umpire chair, pixels from the chair's foot point. */
const chair = {
  legSpread: 8,
  legNarrowing: 0.7,
  height: 40,
  legThickness: 2,
  rungStep: 8,
  rungHalfWidth: 7,
  seatHalfWidth: 10,
  seatHeight: 42,
  seatThickness: 4,
  seatEdge: 39,
  backX: 7,
  backTop: 54,
  backWidth: 3,
  backHeight: 13,
  shadowRadiusX: 12,
  shadowRadiusY: 2,
};

/** Bag: handle sizes, pixels. */
const bagHandle = { halfWidth: 4, height: 3, glintInset: 2 };

export type CrowdMode = 'calm' | 'tense' | 'cheer';

type WallSide = -1 | 1;

type Pose = {
  /** Lift above the seat, pixels (jumping). */
  lift: number;
  standing: boolean;
  arms: boolean;
};

type Spectator = {
  x: number;
  y: number;
  z: number;
  row: number;
  side: WallSide;
  shirt: string;
  skin: string;
  hair: string;
  pose: Pose;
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

/** x of a row's front (or back) edge on the given side. */
function rowX(side: WallSide, row: number, isBackEdge: boolean): number {
  const offset = stands.firstOffset + (row + (isBackEdge ? 1 : 0)) * stands.rowDepth;
  return side < 0 ? -offset : courtWidth + offset;
}

function rowZ(row: number): number {
  return stands.baseHeight + row * stands.rowRise;
}

/** Stands, spectators in the poses of the mode's frame, the umpire and the bench. */
export function drawStands(mode: CrowdMode, frame: number): void {
  // Placement and colors are the same in every frame; only the poses change.
  const random = seededRandom(standsSeed);
  let spectatorIndex = 0;
  stands.segments.forEach((segment, segmentIndex) => {
    for (const side of [-1, 1] as WallSide[]) {
      drawStandRows(side, segment.fromY, segment.toY);
      const seated: Spectator[] = [];
      for (let row = 0; row < stands.rows; row++) {
        for (
          let y = segment.fromY + stands.seatInset;
          y < segment.toY - stands.seatEndMargin;
          y += stands.seatStep
        ) {
          if (random() < stands.emptySeatChance) {
            continue;
          }
          const front = rowX(side, row, false);
          const back = rowX(side, row, true);
          seated.push({
            x: front + (back - front) * stands.seatDepth,
            y: y + (random() * 2 - 1) * stands.seatJitter,
            z: rowZ(row),
            row,
            side,
            shirt: randomPick(colors.crowdShirts, random),
            skin: randomPick(colors.crowdSkin, random),
            hair: randomPick(colors.crowdHair, random),
            pose: poseFor(spectatorIndex++, mode, frame),
          });
        }
      }
      // Far ones first; at the same depth the back (higher) rows first.
      seated.sort((first, second) => first.y - second.y || second.row - first.row);
      for (const spectator of seated) {
        drawSeatedSpectator(spectator);
      }
      drawStandEnd(side, segment.toY);
    }
    // The umpire and the bench stand in the gap between the far and the near segments.
    if (segmentIndex === 0) {
      drawUmpireChair();
      drawBench();
    }
  });
}

function drawStandRows(side: WallSide, fromY: number, toY: number): void {
  for (let row = stands.rows - 1; row >= 0; row--) {
    const front = rowX(side, row, false);
    const back = rowX(side, row, true);
    const z = rowZ(row);
    const belowZ = row > 0 ? rowZ(row - 1) : 0;
    // Riser (the vertical face of the step) with plank joints, then the step itself.
    fillPolygon(
      [
        projectToScreen(front, fromY, belowZ),
        projectToScreen(front, toY, belowZ),
        projectToScreen(front, toY, z),
        projectToScreen(front, fromY, z),
      ],
      colors.woodDark,
    );
    for (let y = Math.ceil(fromY); y < toY; y++) {
      drawLine(projectToScreen(front, y, belowZ), projectToScreen(front, y, z), colors.woodShadow);
    }
    fillPolygon(
      [
        projectToScreen(front, fromY, z),
        projectToScreen(front, toY, z),
        projectToScreen(back, toY, z),
        projectToScreen(back, fromY, z),
      ],
      colors.wood,
    );
    drawLine(projectToScreen(front, fromY, z), projectToScreen(front, toY, z), colors.woodLight);
    drawLine(
      projectToScreen(front, fromY, belowZ),
      projectToScreen(front, toY, belowZ),
      colors.woodShadow,
    );
  }
}

/** The stepped end face of a segment, seen from the near side. */
function drawStandEnd(side: WallSide, y: number): void {
  const profile: Point[] = [projectToScreen(rowX(side, 0, false), y, 0)];
  for (let row = 0; row < stands.rows; row++) {
    profile.push(
      projectToScreen(rowX(side, row, false), y, rowZ(row)),
      projectToScreen(rowX(side, row, true), y, rowZ(row)),
    );
  }
  profile.push(projectToScreen(rowX(side, stands.rows - 1, true), y, 0));
  fillPolygon(profile, colors.woodEnd);
  for (let index = 0; index + 1 < profile.length; index++) {
    drawLine(profile[index], profile[index + 1], colors.outline);
  }
}

function drawSeatedSpectator(spectator: Spectator): void {
  const [x, y] = projectToScreen(spectator.x, spectator.y, spectator.z);
  const scale = Math.min(
    spectatorScale.max,
    Math.max(spectatorScale.min, depthScale(spectator.y) * spectatorScale.boost),
  );
  const pose = spectator.pose;
  drawPerson(x, y - pose.lift - (pose.standing ? standingRise : 0), scale, {
    shirt: spectator.shirt,
    skin: spectator.skin,
    hair: spectator.hair,
    armsUp: pose.arms,
    // Spectators look toward the court.
    facing: -spectator.side,
  });
}

type PersonLook = {
  shirt: string;
  skin: string;
  hair: string;
  armsUp: boolean;
  /** Where the face is turned on screen: 1 right, -1 left. */
  facing: number;
};

/** Seated person seen from behind; (seatX, seatY) is the seat point on screen. */
function drawPerson(seatX: number, seatY: number, scale: number, look: PersonLook): void {
  const shape = spectatorShape;
  const size = (value: number): number => Math.max(1, Math.round(value * scale));
  const bodyWidth = size(shape.bodyWidth);
  const bodyHeight = size(shape.bodyHeight);
  const headSize = size(shape.headSize);
  const x = Math.round(seatX);
  const y = Math.round(seatY);
  const bodyLeft = x - Math.floor(bodyWidth / 2);
  const bodyTop = y - bodyHeight;
  const headTurn = scale > shape.headTurnScale ? look.facing : 0;
  const headLeft = x - Math.floor(headSize / 2) + headTurn;
  const headTop = bodyTop - headSize + 1;
  const armWidth = size(shape.armWidth);
  const armHeight = size(shape.armHeight);
  const armTop = headTop - size(shape.armRaise);
  const outline = colors.outline;

  drawRectangle(bodyLeft - 1, bodyTop - 1, bodyWidth + 2, bodyHeight + 1, outline);
  drawRectangle(headLeft - 1, headTop - 1, headSize + 2, headSize + 2, outline);
  if (look.armsUp) {
    drawRectangle(bodyLeft - armWidth - 1, armTop - 1, armWidth + 2, armHeight + 2, outline);
    drawRectangle(bodyLeft + bodyWidth - 1, armTop - 1, armWidth + 2, armHeight + 2, outline);
  }
  drawRectangle(bodyLeft, bodyTop, bodyWidth, bodyHeight, look.shirt);
  const shadeWidth = size(shape.shoulderShade);
  drawRectangle(
    bodyLeft + bodyWidth - shadeWidth,
    bodyTop,
    shadeWidth,
    bodyHeight,
    colors.crowdShirtShade,
  );
  // Rounded shoulders.
  drawRectangle(bodyLeft, bodyTop, 1, 1, outline);
  drawRectangle(bodyLeft + bodyWidth - 1, bodyTop, 1, 1, outline);
  if (look.armsUp) {
    drawRectangle(bodyLeft - armWidth, armTop, armWidth, armHeight, look.skin);
    drawRectangle(bodyLeft + bodyWidth, armTop, armWidth, armHeight, look.skin);
  }
  drawRectangle(headLeft, headTop, headSize, headSize, look.hair);
  const faceWidth = size(shape.faceWidth);
  const faceTop = size(shape.faceTop);
  const faceLeft = look.facing > 0 ? headLeft + headSize - faceWidth : headLeft;
  drawRectangle(faceLeft, headTop + faceTop, faceWidth, headSize - faceTop, look.skin);
  if (headSize >= shape.roundHeadSize) {
    drawRectangle(headLeft, headTop, 1, 1, outline);
    drawRectangle(headLeft + headSize - 1, headTop, 1, 1, outline);
  }
}

function drawUmpireChair(): void {
  const [x, y] = projectToScreen(courtWidth + umpire.wallOffset, netY, 0);
  for (const direction of [-1, 1]) {
    drawLine(
      [x + direction * chair.legSpread, y],
      [x + direction * chair.legSpread * chair.legNarrowing, y - chair.height],
      colors.chairFrame,
      chair.legThickness,
    );
  }
  for (let height = chair.rungStep; height < chair.height; height += chair.rungStep) {
    drawRectangle(
      x - chair.rungHalfWidth,
      y - height,
      chair.rungHalfWidth * 2,
      1,
      colors.chairRung,
    );
  }
  const seatWidth = chair.seatHalfWidth * 2;
  drawRectangle(
    x - chair.seatHalfWidth,
    y - chair.seatHeight,
    seatWidth,
    chair.seatThickness,
    colors.chairSeat,
  );
  drawRectangle(x - chair.seatHalfWidth, y - chair.seatEdge, seatWidth, 1, colors.chairRung);
  drawRectangle(
    x + chair.backX,
    y - chair.backTop,
    chair.backWidth,
    chair.backHeight,
    colors.chairSeat,
  );
  drawPerson(x, y - chair.seatHeight, umpire.scale, {
    shirt: colors.umpireShirt,
    skin: colors.umpireSkin,
    hair: colors.umpireHair,
    armsUp: false,
    facing: -1,
  });
  fillEllipse(x, y + 1, chair.shadowRadiusX, chair.shadowRadiusY, colors.shadow);
}

function drawBench(): void {
  const inner = -bench.innerOffset;
  const outer = -bench.outerOffset;
  fillPolygon(
    [
      projectToScreen(inner, bench.fromY, 0),
      projectToScreen(inner, bench.toY, 0),
      projectToScreen(inner, bench.toY, bench.z),
      projectToScreen(inner, bench.fromY, bench.z),
    ],
    colors.woodShadow,
  );
  fillPolygon(
    [
      projectToScreen(inner, bench.fromY, bench.z),
      projectToScreen(inner, bench.toY, bench.z),
      projectToScreen(outer, bench.toY, bench.z),
      projectToScreen(outer, bench.fromY, bench.z),
    ],
    colors.wood,
  );
  drawLine(
    projectToScreen(inner, bench.fromY, bench.z),
    projectToScreen(inner, bench.toY, bench.z),
    colors.woodLight,
  );
  bench.bags.forEach((bag, index) => {
    const [x, y] = projectToScreen(-bag.wallOffset, bag.y, bench.z);
    const bagColors = colors.bags[index % colors.bags.length];
    drawBag(
      Math.round(x - bag.width / 2),
      Math.round(y - bag.height - 1),
      bag.width,
      bag.height,
      bagColors,
    );
  });
}

function drawBag(
  x: number,
  y: number,
  width: number,
  height: number,
  bagColors: { main: string; shade: string },
): void {
  const outline = colors.outline;
  drawRectangle(x - 1, y - 1, width + 2, height + 2, outline);
  drawRectangle(x, y, width, height, bagColors.main);
  drawRectangle(x, y + height - 2, width, 2, bagColors.shade);
  drawRectangle(
    x + bagHandle.glintInset,
    y + bagHandle.glintInset,
    width - 2 * bagHandle.glintInset,
    1,
    colors.bagGlint,
  );
  const handleLeft = x + width / 2 - bagHandle.halfWidth;
  drawRectangle(handleLeft, y - bagHandle.height, bagHandle.halfWidth * 2, 1, outline);
  drawRectangle(handleLeft, y - bagHandle.height, 1, bagHandle.height, outline);
  drawRectangle(
    handleLeft + bagHandle.halfWidth * 2 - 1,
    y - bagHandle.height,
    1,
    bagHandle.height,
    outline,
  );
}
