import { centerX } from './court.js';

export type Difficulty = {
  name: string;
  /** Running speed, m/s. */
  speed: number;
  /** Base shot spread, meters. */
  aimError: number;
  /** Reaction delay after the opponent's hit, s. */
  reactionDelay: number;
  /** The chance that the bot dives for a ball out of reach in a point. */
  diveChance: number;
};

export const difficulties: Difficulty[] = [
  { name: 'EASY', speed: 3.6, aimError: 1.1, reactionDelay: 0.4, diveChance: 0.15 },
  { name: 'NORMAL', speed: 4.2, aimError: 0.85, reactionDelay: 0.28, diveChance: 0.3 },
  { name: 'HARD', speed: 4.8, aimError: 0.6, reactionDelay: 0.16, diveChance: 0.5 },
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
  /** Chances of a sliced and of a kicked serve, on the first one and on the second, played safer. */
  serveChances: { first: { slice: 0.4, kick: 0.2 }, second: { slice: 0.15, kick: 0.6 } },

  /** Zone near the net where the bot volleys. */
  volleyZone: 4.5,
  /** Closer than this, the bot hits immediately instead of waiting for the ball to start moving away. */
  hitDistance: 0.7,
  /** Distance margin that doesn't need to be run: covered by the racket arm. */
  reachSlack: 0.6,
  candidateMinZ: 0.1,
  candidateMaxZ: 1.5,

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
  lobMaxZ: 1.1,
  lobChanceVsNet: 0.35,
  lobChance: 0.08,
  /** Chance to slice a drive. */
  sliceChance: 0.2,
  /** Chances of each overhead stroke other than the smash, which takes the rest. */
  overheadChances: { bandeja: 0.35, vibora: 0.2, rulo: 0.15 },
  /** Chance that a smash within reach of a por 4 goes for it. */
  porCuatroChance: 0.5,
  /** Chance to play a ball at the net that is high enough as a gancho. */
  ganchoChance: 0.3,
  /** Closer than this to its own back glass, with the ball flying into it, the bot plays off the glass. */
  contraparedWallDistance: 1.2,
  /** Depth the bot aims a shot off its own glass at: well short of the lob, which it can barely reach. */
  contraparedDepth: 6,
  lobDepth: 8.2,
  lobDepthRandom: 0.4,
  opponentAllDeep: 6,
  /** Chance of a dejada when all opponents are back, and its depth. */
  dejadaChance: 0.15,
  dejadaDepth: 2.5,
  /** Chance of a chiquita at a net player's feet, and its depth. */
  chiquitaChance: 0.25,
  chiquitaDepth: 3,
  depthMin: 5,
  depthRandom: 3.2,
  /** Chance that a bot running to the ball in doubles calls it; on the partner's side it always does. */
  callChance: 0.4,
};

/** How a bot plays: the partner and the demo's bots are balanced, each opponent pair has a style. */
export const BotStyle = {
  Balanced: 'balanced',
  Wall: 'wall',
  Smasher: 'smasher',
  Trickster: 'trickster',
} as const;
export type BotStyle = (typeof BotStyle)[keyof typeof BotStyle];

/**
 * What a style makes of the bot's chances in `botBehavior` (times them) and of the weights of
 * its overhead strokes (a smash has the rest).
 */
export type BotTraits = {
  lob: number;
  slice: number;
  dejada: number;
  chiquita: number;
  porCuatro: number;
  gancho: number;
  bandeja: number;
  vibora: number;
  rulo: number;
  smash: number;
  serveSlice: number;
  serveKick: number;
};

const balancedTraits: BotTraits = {
  lob: 1,
  slice: 1,
  dejada: 1,
  chiquita: 1,
  porCuatro: 1,
  gancho: 1,
  bandeja: 1,
  vibora: 1,
  rulo: 1,
  smash: 1,
  serveSlice: 1,
  serveKick: 1,
};

/**
 * The wall lobs and slices and plays the bandeja; the smasher puts the ball away overhead; the
 * trickster drops, dips and curls it. Each wins about as often as a balanced pair (checked by
 * bot sets against one): going to the net more or less than the others decides a match.
 */
export const botTraits: Record<BotStyle, BotTraits> = {
  balanced: balancedTraits,
  wall: {
    ...balancedTraits,
    lob: 1.25,
    slice: 1.3,
    dejada: 0.6,
    chiquita: 0.8,
    porCuatro: 0.6,
    gancho: 0.7,
    bandeja: 1.5,
    vibora: 0.7,
    rulo: 0.7,
    smash: 0.8,
    serveSlice: 1.3,
  },
  smasher: {
    ...balancedTraits,
    porCuatro: 1.2,
    gancho: 1.2,
    rulo: 1.25,
    smash: 1.15,
    serveKick: 1.25,
  },
  trickster: {
    ...balancedTraits,
    dejada: 1.3,
    chiquita: 1.2,
    gancho: 1.1,
    vibora: 1.2,
    smash: 0.9,
    serveSlice: 1.2,
  },
};

/** The styles the opponents are dealt from. */
export const opponentStyles: readonly BotStyle[] = [
  BotStyle.Wall,
  BotStyle.Smasher,
  BotStyle.Trickster,
];

/**
 * Where a pair of bots waits (doubles). The pair presses, to `pushDistance` m from the net,
 * when the opponents are all farther than `deepZone`; it defends, at `dropDistance`, when one
 * is nearer than `netZone`; otherwise it keeps its home.
 */
export const formation = {
  netZone: 4.5,
  deepZone: 5.2,
  pushDistance: 3.2,
  dropDistance: 7.2,
};

/**
 * How far a player is relied on, 0 to 1, from 1 at the start of the match.
 *
 * Each point changes it: `error` for giving the point away, `missed` for not returning a ball that
 * was theirs, `winner` for winning it, and `recovery` for everyone. A return that gets through earns
 * `return`, or `hardReturn` against an opponent's ability; a point lost against one costs
 * `abilityScale` of the penalty.
 *
 * A player trusted over `tolerance` less than the partner is distrusted, from 0 up to 1. The
 * opponents aim at them, even where up to `focusWeight` m less open. A bot partner takes up to
 * `maxZoneShift` m of their side, or from a `zoneStages` level of distrust on, that stage's `shift` m.
 */
export const trust = {
  error: -0.2,
  missed: -0.1,
  winner: 0.15,
  recovery: 0.02,
  return: 0.01,
  hardReturn: 0.08,
  abilityScale: 0.5,
  tolerance: 0.3,
  maxZoneShift: 2,
  /** From the most distrusted. */
  zoneStages: [
    { distrust: 0.85, shift: centerX },
    { distrust: 0.6, shift: 4 },
  ],
  focusWeight: 3,
};

/**
 * How much wider a bot's shots spread when a game, a set or the match is at stake: by that share,
 * and up to twice it for a bot that has lost all trust.
 */
export const nerves = { gamePoint: 0.15, setPoint: 0.3, matchPoint: 1 };

/**
 * The side a human aims at: each shot moves the habit by `learnRate` of the way to its side. The
 * opponents wait for the shot up to `maxLean` m toward it.
 */
export const habit = { learnRate: 0.15, maxLean: 1 };

/** Bot error multipliers by position; the situation adds more (see `situationError`). */
export const botError = {
  base: 0.8,
  offCenter: 0.5,
};
