// The surroundings of the court: an outdoor club with stands along the side walls.
// Distances are in meters unless stated otherwise.

/** Spectator animation. */
export const crowdView = {
  /** From this hit on in a rally, the stands get tense: some spectators stand up. */
  tenseHits: 6,
  /** Frames per second in each mode (each mode has 2 frames). */
  fps: { calm: 1.5, tense: 4, cheer: 6, groan: 1.5 },
  /** How long the cheering lasts after a point: base + perHit per hit, capped at max. */
  cheer: { base: 1.2, perHit: 0.15, max: 3.5 },

  /**
   * Spectator fractions standing in each mode; those standing in a calmer mode stand in a more
   * heated one too. The back rows stand more often: the front row `frontRowStand` times as often
   * as on average, the top row 2 − that.
   */
  stand: { calm: 0.15, tense: 0.4, cheer: 0.7, groan: 0.3 },
  frontRowStand: 0.5,
  /**
   * The stands change mood gradually: in this many steps between the two moods' standing
   * fractions, taking `transitionTime` to come into each mood, s. Those who stand in a calmer mood
   * stand up first and sit down last.
   */
  transitionSteps: 2,
  transitionTime: { calm: 1.5, tense: 0.5, cheer: 0.3, groan: 0.3 },
  /**
   * Spectator fractions: swaying when calm and when tense; raising their arms when cheering, of
   * those standing.
   */
  calmBob: 0.15,
  tenseBob: 0.35,
  cheerArms: 0.65,
  /** Spectator fraction clutching their heads at an error. */
  groanHeads: 0.5,
  /**
   * After a won game a wave runs once along the stands in `time` s: those within `halfWidth` m of
   * its crest are up with their arms raised. The crest moves in steps of `step` m.
   */
  wave: { time: 2.4, halfWidth: 1.5, step: 0.5 },
  /** Chance of a small jump for the others while cheering. */
  lowLiftChance: 0.3,
  /** Jumps while cheering, pixels: those with arms raised jump high, the others low. */
  jump: { high: 3, low: 1 },
  /**
   * At every hit the spectators turn their heads, degrees, toward the receiving half of the court,
   * all but those within `lookDeadZone` m of its middle along the court: they look straight on.
   */
  headTurn: 45,
  lookDeadZone: 3,
  /**
   * The spectators don't turn all at once: each has their own delay, a share of `delayStep`
   * seconds up to `delaySteps` of them, and `ignoreShare` of them miss any given hit, keeping
   * their eyes where they were. The spectators of the stands' segment the ball is over, and the
   * umpire, follow the ball all the time without delay or misses; its place along the court is
   * rounded to `followStep` m, so that the stands are not redrawn at every pixel it moves.
   */
  look: { delayStep: 0.1, delaySteps: 5, ignoreShare: 0.2, followStep: 2 },
};

/**
 * How the spectators differ. Heights are times a player's: adults between `adultHeight`, a
 * `childChance` of the spectators are children between `childHeight`. Girth is times a player's.
 * The rest are chances; the others have short hair, no hat, shorts and empty hands.
 */
export const spectatorLooks = {
  childChance: 0.1,
  adultHeight: { min: 0.85, max: 1.12 },
  childHeight: { min: 0.6, max: 0.72 },
  girth: { min: 0.85, max: 1.3 },
  hair: { long: 0.25, ponytail: 0.12, bald: 0.1 },
  hat: { cap: 0.15, sunHat: 0.08 },
  trousers: 0.55,
  held: { phone: 0.03, flag: 0.03 },
  /** Light and shaded tones of a spectator's colors: mixed this much with white or black. */
  tones: { light: 0.3, shade: 0.3 },
};

export const backgroundSeed = 4242;

/**
 * The crowd comes in when the page opens: each sets off within `spread` s (later if their sprites
 * are not drawn yet) and walks at `speed` m/s, `fps` stride frames a second.
 */
export const crowdArrival = { spread: 5, speed: 2.5, fps: 8 };

/**
 * Where the ground ends behind the far back wall, m along the court, at every venue: the hedge, the
 * roof's or the deck's edge. The landscape beyond is a picture: what flies past falls out of sight.
 */
export const groundFarY = -2;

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
  seatStep: 0.8,
  seatInset: 0.35,
  seatEndMargin: 0.2,
  /**
   * Where on the step the spectators sit, on a bench `benchDepth` deep, and stand: 0 — its front
   * edge, 1 — its back edge.
   */
  seatDepth: 0.6,
  benchDepth: 0.3,
  standDepth: 0.3,
  emptySeatChance: 0.25,
};

/**
 * The ball flown into the stands strikes the spectator whose chest, `chestHeight` m above their
 * step, is nearest to it: they crouch and yell for `time` s, shaking `shake` pixels
 * `shakeFrequency` times a second.
 */
export const struckSpectator = { chestHeight: 1, time: 1.5, shake: 1, shakeFrequency: 9 };

/**
 * Umpire chair by the net, on the right. A call is shown for `callTime` s before the umpire points
 * to the winners of the point.
 */
export const umpire = { wallOffset: 1.7, callTime: 0.8 };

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
