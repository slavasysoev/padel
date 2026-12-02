// The surroundings of the court: stands, spectators, boards, benches. Distances are in meters
// unless stated otherwise.
import { courtLength } from './court.js';
import { hudHeight } from './render.js';

/** Spectator animation. */
export const crowdView = {
  /** From this hit on in a rally, the stands get tense: some spectators stand up. */
  tenseHits: 8,
  /** Frames per second in each mode (each mode has 2 frames). */
  fps: { calm: 1.5, tense: 4, cheer: 6 },
  /** How long the cheering lasts after a point: base + perHit per hit, capped at max. */
  cheer: { base: 1.2, perHit: 0.15, max: 3.5 },

  /** Spectator fractions: swaying when calm; standing when tense; standing with arms raised when cheering. */
  calmBob: 0.15,
  tenseStand: 0.3,
  tenseBob: 0.35,
  cheerStand: 0.9,
  cheerArms: 0.65,
  /** Chance of a small jump for the others while cheering. */
  lowLiftChance: 0.3,
};

export const backgroundSeed = 4242;
export const floorSpeckleCount = 1100;
/** The strip around the court is slightly lighter than the floor. */
export const runoff = 1.6;
/** How far the runoff strip extends beyond the back lines. */
export const surfaceMargin = 0.5;

/** Pixel sizes of the spectators. */
export const spectatorSprite = {
  bodyWidth: 3,
  standingBodyHeight: 4,
  seatedBodyHeight: 3,
  armHeight: 3,
};

/** Stand behind the far wall, pixels. Visible through the glass too. */
export const farStands = {
  top: hudHeight,
  bottom: 64,
  rowHeight: 4,
  seatStep: 4,
  emptySeatChance: 0.15,
  headroom: 3,
};

/** How far the side stands extend beyond the far back line. */
const sideStandEndMargin = 0.9;

/**
 * Side stands: tiered rows along the side walls.
 * firstGap — from the wall to the first row, rowDepth/rowRise — depth and height of a step.
 */
export const sideStands = {
  rows: 14,
  firstGap: 1.9,
  rowDepth: 0.36,
  rowRise: 0.3,
  minY: -0.6,
  maxY: courtLength + sideStandEndMargin,
  seatStep: 0.55,
  emptySeatChance: 0.12,
  seatInset: 0.3,
  seatEndMargin: 0.2,
};

/** Advertising boards along the side walls. */
export const adBoards = {
  nearOffset: 0.35,
  farOffset: 0.85,
  z: 0.3,
  length: 2.4,
  gap: 0.15,
  startY: 0.2,
  textHalfWidth: 0.06,
  textInset: 0.4,
  textStripe: 3,
};

/** Player benches by the net (left side). */
export const bench = {
  nearOffset: 1.0,
  farOffset: 1.4,
  z: 0.45,
  halfGap: 0.9,
  length: 2.2,
  legInset: 0.1,
  towelY: 0.5,
  towelWidth: 3,
  bottleY: 0.6,
};

/** Umpire chair by the net (right side); sizes of the umpire are in pixels. */
export const umpire = {
  nearOffset: 1.0,
  farOffset: 1.5,
  halfWidth: 0.35,
  seatZ: 1.8,
  ladderStart: 0.4,
  ladderStep: 0.45,
  bodyHeight: 5,
  bodyWidth: 4,
  headY: 8,
  headSize: 3,
};

/** Court surface texture and walls. */
export const courtTexture = { stepX: 7, stepY: 13, period: 11 };
export const glare = { count: 3, step: 3.3, bottomZ: 0.6, width: 0.8, topZ: 3.4 };
export const meshPeriod = 3;
/** Frame post spacing. */
export const backPostStep = 2.5;
export const sidePostStep = 2;
/** Length of the tick marks at the center of the back lines, pixels. */
export const baselineTick = 2;
