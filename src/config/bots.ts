export type Difficulty = {
  name: string;
  /** Running speed, m/s. */
  speed: number;
  /** Base shot spread, meters. */
  aimError: number;
  /** Reaction delay after the opponent's hit, s. */
  reactionDelay: number;
};

export const difficulties: Difficulty[] = [
  { name: 'EASY', speed: 3.6, aimError: 1.1, reactionDelay: 0.4 },
  { name: 'NORMAL', speed: 4.2, aimError: 0.85, reactionDelay: 0.28 },
  { name: 'HARD', speed: 4.8, aimError: 0.6, reactionDelay: 0.16 },
];

export const defaultDifficultyIndex = 1;
/** Difficulty level of the partner bot and the bots in the demo. */
export const partnerDifficultyIndex = 1;

const targetLeftX = 1.8;
const targetMiddleX = 5;
const targetRightX = 8.2;

export const botBehavior = {
  serveDelay: 0.9,
  serveDelayRandom: 0.5,

  /** Zone near the net where the bot volleys. */
  volleyZone: 4.5,
  /** Closer than this, the bot hits immediately instead of waiting for the ball to start moving away. */
  hitDistance: 0.7,
  /** Distance margin that doesn't need to be run: covered by the racket arm. */
  reachSlack: 0.6,
  candidateMinZ: 0.1,
  candidateMaxZ: 2.3,

  /** How far the bot shifts after the ball while standing in position. */
  followBall: 0.3,
  arriveTolerance: 0.08,
  /**
   * The bot stands to the side of the ball and slightly behind: on the hitting-arm side, or on
   * the other one for a backhand if it is already there.
   */
  chaseSide: 0.4,
  chaseBehind: 0.25,

  targetsX: [targetLeftX, targetMiddleX, targetRightX],
  targetRandom: 2,
  opponentNearNet: 3.5,
  lobMaxZ: 1.6,
  lobChanceVsNet: 0.35,
  lobChance: 0.08,
  /** Chance to slice a drive, and to play a bandeja instead of a smash. */
  sliceChance: 0.2,
  bandejaChance: 0.5,
  /** Closer than this to its own back glass, with the ball flying into it, the bot plays off the glass. */
  contraparedWallDistance: 1.2,
  /** Depth the bot aims a shot off its own glass at: well short of the lob, which it can barely reach. */
  contraparedDepth: 6,
  lobDepth: 8.2,
  lobDepthRandom: 0.4,
  opponentAllDeep: 6,
  dropChance: 0.15,
  dropDepth: 3.2,
  depthMin: 5,
  depthRandom: 3.2,
  /** Chance that a bot running to the ball in doubles calls it to its partner. */
  callChance: 0.4,
};

/** Bot error multipliers: by position, ball speed, volleys and rally length. */
export const botError = {
  base: 0.8,
  offCenter: 0.5,
  speedBase: 0.7,
  speedDivisor: 22,
  volley: 1.25,
  perRallyHit: 0.1,
};
