// The surroundings of the court: an outdoor club with stands along the side walls.
// Distances are in meters unless stated otherwise.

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
export const standsSeed = 7;

/** Paved area around the court. */
export const paving = {
  sideMargin: 1.3,
  farMargin: 0.7,
  /** Far beyond the near back line, below the screen edge. */
  nearMargin: 3,
  jointStart: 1,
  jointStep: 2.5,
  /** Joints run from the outer edge to this distance from the side wall. */
  jointInnerGap: 0.2,
};

/**
 * Wooden stands along both side walls, with a gap at the net for the umpire and the bench.
 * Each row is a step: firstOffset from the wall, rowDepth deep, rowRise higher than the previous.
 */
export const stands = {
  rows: 5,
  firstOffset: 1.9,
  rowDepth: 0.7,
  rowRise: 0.36,
  baseHeight: 0.4,
  segments: [
    { fromY: 0.3, toY: 8.6 },
    { fromY: 11.4, toY: 21 },
  ],
  seatStep: 0.5,
  seatInset: 0.35,
  seatEndMargin: 0.2,
  seatJitter: 0.05,
  /** Where on the step the spectators sit: 0 — its front edge, 1 — its back edge. */
  seatDepth: 0.6,
  emptySeatChance: 0.18,
};

/** Spectator sprites are scaled by depth within these limits. */
export const spectatorScale = { min: 0.65, max: 1.1, boost: 1.05 };

/** Umpire chair by the net, on the right. */
export const umpire = { wallOffset: 1.7, scale: 1.1 };

/** Players' bench with bags by the net, on the left. */
export const bench = {
  innerOffset: 2.0,
  outerOffset: 2.6,
  fromY: 9.1,
  toY: 10.9,
  z: 0.45,
  bags: [
    { wallOffset: 2.3, y: 9.6, width: 12, height: 6 },
    { wallOffset: 2.3, y: 10.5, width: 10, height: 5 },
  ],
};

/** Court surface: darker bands across it and speckles. */
export const courtTexture = { bandStep: 4, bandWidth: 2, speckles: 2600 };
export const grassTexture = { speckles: 4000, tufts: 260 };

/** Walls: glare stripes on the far glass and frame posts. */
export const glare = {
  count: 3,
  startX: 1.2,
  step: 3.1,
  width: 0.5,
  lean: 0.8,
  bottomZ: 0.6,
  topZ: 3.6,
};
export const meshPeriod = 3;
export const backPostStep = 2.5;
export const sidePostStep = 2;

/**
 * Floodlight masts behind the far corners of the court, screen pixels: the mast's foot,
 * and its lamp bank on top; the lamps are square and sit in a row.
 */
export const floodlightMasts = {
  masts: [
    { x: 186, footY: 96, topY: 4 },
    { x: 454, footY: 96, topY: 4 },
  ],
  lamps: 3,
  lampSize: 3,
  lampGap: 1,
};
