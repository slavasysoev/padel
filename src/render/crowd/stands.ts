// Wooden stands along the side walls with benches and spectators facing the court, the umpire
// and the players' bench.
import { courtWidth, netY } from '../../config/court.js';
import { umpirePalette } from '../../config/palettes.js';
import { colors, playerScale } from '../../config/render.js';
import { bench, stands, umpire } from '../../config/venue.js';
import { Held, Mood, playerAppearance, Stance, SwingPose } from '../../gfx/character/types.js';
import { seatHeight } from '../../gfx/character/skeleton.js';
import { celebrationOf, displayState, matchState } from '../../game/state.js';
import { Phase, UmpireSignal, Team, WallSide } from '../../game/types.js';
import { drawLine, drawRectangle, fillEllipse, fillPolygon } from '../../gfx/primitives.js';
import { limitedDepthScale, projectToScreen } from '../../gfx/projection.js';
import { packSheet, sheetOf, type SheetSprite, type SpriteSheet } from '../../gfx/spriteSheet.js';
import type { Point } from '../../utils/geometry.js';
import { paintCrowd, seatCrowd, summonCrowd, visitorsOf } from './crowdArrival.js';
import {
  drawAtFeet,
  drawSpectator,
  drawWalker,
  Gaze,
  gazes,
  gazeToward,
  makeSpectator,
  stillCharacterSprite,
  type CrowdLook,
  type CrowdMode,
  type Spectator,
} from './spectators.js';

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
/** The benches are drawn through points this far apart, m: their height follows the depth scale. */
const benchSampleStep = 1;

/** The umpire looks like a player in trousers, without a racket. */
const umpireAppearance = { ...playerAppearance, hasTrousers: true, held: Held.Nothing };
/** The umpire sits in the gap between the segments: drawn after the layer of the gap. */
const gapLayer = 1;

function umpireChairSpot(): Point {
  return projectToScreen(courtWidth + umpire.wallOffset, netY, 0);
}

/** The umpire pointing to the end of the team that won the point. */
const UmpirePoint = { Far: 'pointFar', Near: 'pointNear' } as const;
type UmpirePoint = (typeof UmpirePoint)[keyof typeof UmpirePoint];

/** What the umpire is doing: watching, showing a call, or pointing to the winners. */
type UmpireShown = Gaze | UmpireSignal | UmpirePoint;

function umpireSpriteName(shown: UmpireShown): string {
  return `umpire|${shown}`;
}

/** The arm toward the winners' end, the head turned after it. */
const umpirePoints = {
  [UmpirePoint.Far]: { swing: SwingPose.UmpireFar, gaze: Gaze.Far },
  [UmpirePoint.Near]: { swing: SwingPose.UmpireNear, gaze: Gaze.Near },
} as const;

/** After a rally the call, then the winners of the point; in play the umpire follows the ball. */
export function umpireShownOf(look: CrowdLook): UmpireShown {
  const signal = matchState.phase === Phase.PointOver ? displayState.umpireSignal : null;
  const won = celebrationOf();
  if (won && !(signal && won.elapsed < umpire.callTime)) {
    return won.winner === Team.First ? UmpirePoint.Near : UmpirePoint.Far;
  }
  return signal ?? gazeToward({ y: netY }, look.ballY);
}

/** The umpire's arms: where the gaze follows the ball, or showing a call. */
const umpireSignalPoses: Record<UmpireSignal, SwingPose> = {
  [UmpireSignal.Out]: SwingPose.Raise,
  [UmpireSignal.Let]: SwingPose.Cheer,
};

/** What the stands and the bench are made of: the top of a step, its lit edge, the riser, joints and shade, the end face. */
export type StandPalette = {
  main: string;
  light: string;
  dark: string;
  shadow: string;
  end: string;
};

const wallSides: readonly WallSide[] = [WallSide.Left, WallSide.Right];

/**
 * The spectators by segment, then by wall side: drawn at random, they stay until `renewCrowd`.
 */
let crowd: Spectator[][][] | null = null;

export function placedCrowd(): Spectator[][][] {
  return (crowd ??= placeCrowd());
}

/** The crowd of the next match with its sprites, drawn in advance; null — not ready yet. */
let nextCrowd: { placed: Spectator[][][]; sheets: Map<number, SpriteSheet> } | null = null;

function prepareNextCrowd(): void {
  const placed = placeCrowd();
  const sheets = new Map<number, SpriteSheet>();
  paintCrowd(
    placed.flat(2),
    ({ index }, sheet) => sheets.set(index, sheet),
    () => {
      nextCrowd = { placed, sheets };
    },
  );
}

/** The first crowd comes to the empty stands. */
export function openStands(): void {
  summonCrowd(placedCrowd().flat(2), prepareNextCrowd);
}

/** Other people are in the stands, already seated; the same ones stay if the others are not ready. */
export function renewCrowd(): void {
  if (!nextCrowd) {
    return;
  }
  crowd = nextCrowd.placed;
  seatCrowd(nextCrowd.sheets);
  nextCrowd = null;
  prepareNextCrowd();
}

/** x of a row's front (or back) edge on the given side. */
function rowX(side: WallSide, row: number, isBackEdge: boolean): number {
  const offset = stands.firstOffset + (row + (isBackEdge ? 1 : 0)) * stands.rowDepth;
  return side === WallSide.Left ? -offset : courtWidth + offset;
}

function rowZ(row: number): number {
  return stands.baseHeight + row * stands.rowRise;
}

/**
 * The wood of the stands that lies between the segments' spectators, the same in every frame:
 * layer 0 is under the first segment's spectators, layer i over segment i − 1's and under
 * segment i's, the last one over the last segment's. The two wall sides don't overlap.
 */
export function drawStandsLayer(layer: number, palette: StandPalette): void {
  if (layer > 0) {
    const segment = stands.segments[layer - 1];
    for (const side of wallSides) {
      drawStandEnd(side, segment.toY, palette);
    }
    // The umpire and the bench stand in the gap between the far and the near segments.
    if (layer === gapLayer) {
      drawUmpireChair();
      drawBench(palette);
    }
  }
  if (layer < stands.segments.length) {
    const segment = stands.segments[layer];
    for (const side of wallSides) {
      drawStandRows(side, segment.fromY, segment.toY, palette);
    }
  }
}

/**
 * The segment's spectators in the poses of the mode's frame with `standShare` of them standing,
 * looking where the crowd does.
 */
export function drawSegmentCrowd(
  segmentIndex: number,
  mode: CrowdMode,
  frame: number,
  standShare: number,
  look: CrowdLook,
): void {
  if (segmentIndex === gapLayer) {
    drawUmpire(look);
  }
  for (const sideCrowd of placedCrowd()[segmentIndex]) {
    for (const { spectator, sheet, walk } of visitorsOf(sideCrowd)) {
      if (walk) {
        drawWalker(spectator, sheet, walk);
      } else {
        drawSpectator(spectator, sheet, mode, frame, standShare, look);
      }
    }
  }
}

/** The umpire's sprites, built on first use. */
let umpireSheet: SpriteSheet | null = null;

function umpireSprites(): SheetSprite[] {
  const umpireSprite = (shown: UmpireShown, swing: SwingPose, gaze: Gaze): SheetSprite =>
    stillCharacterSprite(umpireSpriteName(shown), umpirePalette, umpireAppearance, {
      scale: umpireScale(),
      facing: -1,
      stance: Stance.Sit,
      swing,
      lean: 0,
      mood: Mood.Neutral,
      gaze,
    });
  return [
    ...gazes.map((gaze) => umpireSprite(gaze, SwingPose.Rest, gaze)),
    ...Object.values(UmpireSignal).map((signal) =>
      umpireSprite(signal, umpireSignalPoses[signal], Gaze.Ahead),
    ),
    ...Object.values(UmpirePoint).map((shown) =>
      umpireSprite(shown, umpirePoints[shown].swing, umpirePoints[shown].gaze),
    ),
  ];
}

/** The spectators of each segment, on each wall side. */
function placeCrowd(): Spectator[][][] {
  let spectatorIndex = 0;
  return stands.segments.map((segment) =>
    wallSides.map((side) => {
      const sideCrowd: Spectator[] = [];
      for (let row = 0; row < stands.rows; row++) {
        for (
          let y = segment.fromY + stands.seatInset;
          y < segment.toY - stands.seatEndMargin;
          y += stands.seatStep
        ) {
          if (Math.random() < stands.emptySeatChance) {
            continue;
          }
          const front = rowX(side, row, false);
          const back = rowX(side, row, true);
          const place = {
            seatX: front + (back - front) * stands.seatDepth,
            standX: front + (back - front) * stands.standDepth,
            y,
            z: rowZ(row),
            row,
            facing: -side,
            index: spectatorIndex++,
          };
          sideCrowd.push(makeSpectator(place, Math.random));
        }
      }
      return sideCrowd;
    }),
  );
}

function drawStandRows(side: WallSide, fromY: number, toY: number, palette: StandPalette): void {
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
      palette.dark,
    );
    for (let y = Math.ceil(fromY); y < toY; y++) {
      drawLine(projectToScreen(front, y, belowZ), projectToScreen(front, y, z), palette.shadow);
    }
    fillPolygon(
      [
        projectToScreen(front, fromY, z),
        projectToScreen(front, toY, z),
        projectToScreen(back, toY, z),
        projectToScreen(back, fromY, z),
      ],
      palette.main,
    );
    drawLine(projectToScreen(front, fromY, z), projectToScreen(front, toY, z), palette.light);
    drawLine(
      projectToScreen(front, fromY, belowZ),
      projectToScreen(front, toY, belowZ),
      palette.shadow,
    );
    drawRowBench(side, row, fromY, toY, palette);
  }
}

/**
 * The bench along a step, its top as high as a seated player's hips there: its height on the
 * screen follows the sprites' depth scale, not the world's.
 */
function drawRowBench(
  side: WallSide,
  row: number,
  fromY: number,
  toY: number,
  palette: StandPalette,
): void {
  const front = rowX(side, row, false);
  const back = rowX(side, row, true);
  const seat = front + (back - front) * stands.seatDepth;
  const halfDepth = ((back - front) / stands.rowDepth) * (stands.benchDepth / 2);
  const z = rowZ(row);
  const ys: number[] = [];
  for (let y = fromY; y < toY; y += benchSampleStep) {
    ys.push(y);
  }
  ys.push(toY);
  const raised = ([x, y]: Point, along: number): Point => [
    x,
    y - seatHeight * limitedDepthScale(along, playerScale),
  ];
  const frontBottom = ys.map((y) => projectToScreen(seat - halfDepth, y, z));
  const frontTop = ys.map((y, index) => raised(frontBottom[index], y));
  const backTop = ys.map((y) => raised(projectToScreen(seat + halfDepth, y, z), y));
  fillPolygon([...frontTop, ...[...frontBottom].reverse()], palette.dark);
  fillPolygon([...frontTop, ...[...backTop].reverse()], palette.main);
  for (let index = 0; index + 1 < ys.length; index++) {
    drawLine(frontTop[index], frontTop[index + 1], palette.light);
    drawLine(frontBottom[index], frontBottom[index + 1], palette.shadow);
  }
}

/** The stepped end face of a segment, seen from the near side. */
function drawStandEnd(side: WallSide, y: number, palette: StandPalette): void {
  const profile: Point[] = [projectToScreen(rowX(side, 0, false), y, 0)];
  for (let row = 0; row < stands.rows; row++) {
    profile.push(
      projectToScreen(rowX(side, row, false), y, rowZ(row)),
      projectToScreen(rowX(side, row, true), y, rowZ(row)),
    );
  }
  profile.push(projectToScreen(rowX(side, stands.rows - 1, true), y, 0));
  fillPolygon(profile, palette.end);
  for (let index = 0; index + 1 < profile.length; index++) {
    drawLine(profile[index], profile[index + 1], colors.outline);
  }
}

function drawUmpireChair(): void {
  const [x, y] = umpireChairSpot();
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
  fillEllipse(x, y + 1, chair.shadowRadiusX, chair.shadowRadiusY, colors.shadow);
}

/**
 * The umpire on the chair, built like a player seated there, facing the court.
 */
function drawUmpire(look: CrowdLook): void {
  const [x, y] = umpireChairSpot();
  const name = umpireSpriteName(umpireShownOf(look));
  umpireSheet ??= sheetOf(packSheet(umpireSprites()));
  drawAtFeet(umpireSheet, name, x, y - chair.seatHeight + seatHeight * umpireScale());
}

function umpireScale(): number {
  return limitedDepthScale(netY, playerScale);
}

function drawBench(palette: StandPalette): void {
  const inner = -bench.innerOffset;
  const outer = -bench.outerOffset;
  fillPolygon(
    [
      projectToScreen(inner, bench.fromY, 0),
      projectToScreen(inner, bench.toY, 0),
      projectToScreen(inner, bench.toY, bench.z),
      projectToScreen(inner, bench.fromY, bench.z),
    ],
    palette.shadow,
  );
  fillPolygon(
    [
      projectToScreen(inner, bench.fromY, bench.z),
      projectToScreen(inner, bench.toY, bench.z),
      projectToScreen(outer, bench.toY, bench.z),
      projectToScreen(outer, bench.fromY, bench.z),
    ],
    palette.main,
  );
  drawLine(
    projectToScreen(inner, bench.fromY, bench.z),
    projectToScreen(inner, bench.toY, bench.z),
    palette.light,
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
