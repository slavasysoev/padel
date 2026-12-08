import { centerX } from './court.js';

export type Difficulty = {
  name: string;
  /** Running speed, m/s. */
  speed: number;
  /** Base shot spread, meters. */
  aimError: number;
  /** How far off the bot is about what a shot is worth, on the scale of `shotValue`. */
  misjudgment: number;
  /** Reaction delay after the opponent's hit, s. */
  reactionDelay: number;
  /** The chance that the bot dives for a ball out of reach in a point. */
  diveChance: number;
};

export const difficulties: Difficulty[] = [
  {
    name: 'EASY',
    speed: 3.6,
    aimError: 1.1,
    misjudgment: 0.3,
    reactionDelay: 0.4,
    diveChance: 0.15,
  },
  {
    name: 'NORMAL',
    speed: 4.2,
    aimError: 0.85,
    misjudgment: 0.15,
    reactionDelay: 0.28,
    diveChance: 0.3,
  },
  {
    name: 'HARD',
    speed: 4.8,
    aimError: 0.6,
    misjudgment: 0.04,
    reactionDelay: 0.16,
    diveChance: 0.5,
  },
];

export const defaultDifficultyIndex = 1;
/** Difficulty level of the partner bot and the bots in the demo. */
export const partnerDifficultyIndex = 1;

const targetLeftX = 1.8;
const targetMiddleX = 5;
const targetRightX = 8.2;

const lobShortDepth = 7.2;
const lobLongDepth = 8.4;
const driveShortDepth = 5.5;
const driveLongDepth = 7.8;
const overheadShortDepth = 5;
const overheadLongDepth = 7.5;

export const botBehavior = {
  serveDelay: 0.9,
  serveDelayRandom: 0.5,
  /** How often each serve is played, on the first one and on the second, played safer. */
  serveChances: {
    first: { flat: 0.4, slice: 0.4, kick: 0.2 },
    second: { flat: 0.25, slice: 0.15, kick: 0.6 },
  },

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
  /** Closer than this to its own back glass, with the ball flying into it, the bot plays off the glass. */
  contraparedWallDistance: 1.2,
  /** Depth the bot aims a shot off its own glass at: well short of the lob, which it can barely reach. */
  contraparedDepth: 6,
  lobDepths: [lobShortDepth, lobLongDepth],
  /** A shot aimed this deep or deeper comes to the opponents off their back glass. */
  glassDepth: 7,
  dejadaDepth: 2.5,
  chiquitaDepth: 3,
  /** Depths a bot picks from for a drive or a volley, and for an overhead stroke. */
  driveDepths: [driveShortDepth, driveLongDepth],
  overheadDepths: [overheadShortDepth, overheadLongDepth],
  /** Chance that a bot running to the ball in doubles calls it; on the partner's side it always does. */
  callChance: 0.4,
};

/**
 * What a shot is worth to a bot, as a chance to win the point: 0 — a fault, 1 — the opponents can't
 * reach it. One they reach is worth `returned`, up to `stretch` more if they barely do and nothing
 * more if they have `easySlack` m to spare; up to `retreat` more if it drives them back from the net
 * to the glass, and up to `threat` less if they meet it high at the net.
 */
export const shotValue = {
  returned: 0.5,
  stretch: 0.3,
  easySlack: 3,
  retreat: 0.6,
  threat: 0.5,
  /** Hits played in the mind for each shot, with the bot's own spread. */
  samples: 4,
  /** Steps of the search for a shot's power: few, for every shot considered takes one. */
  powerSearchSteps: 8,
  /** What a style's trait of 2 adds to a shot (see `BotTraits`). */
  liking: 0.3,
  /**
   * What is taken off a shot the bot has played every time lately, for the opponents to read it;
   * each hit moves its habit by `habitRate` of the way to that shot.
   */
  repetition: 0.4,
  habitRate: 0.25,
};

/** How a bot plays: the partner and the demo's bots are balanced, each opponent has a style. */
export const BotStyle = {
  Balanced: 'balanced',
  Wall: 'wall',
  Smasher: 'smasher',
  Trickster: 'trickster',
} as const;
export type BotStyle = (typeof BotStyle)[keyof typeof BotStyle];

/**
 * How a style likes each shot: 1 — as any other; more or less adds to its worth or takes off it
 * (see `shotValue.liking`). `serveSlice` and `serveKick` are times the chances of those serves.
 */
export type BotTraits = {
  drive: number;
  flatDrive: number;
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
  drive: 1,
  flatDrive: 1,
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
 * The wall lobs and slices and plays the bandeja; the smasher hits flat and puts the ball away overhead; the
 * trickster drops, dips and curls it.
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
    flatDrive: 1.4,
    porCuatro: 1.8,
    gancho: 1.2,
    rulo: 1.25,
    smash: 1.6,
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

/** The styles the opponents are dealt from, each one their own. */
export const opponentStyles: readonly BotStyle[] = [
  BotStyle.Wall,
  BotStyle.Smasher,
  BotStyle.Trickster,
];

/** The plan a team's bots play to, whatever their styles (see tactics.ts). */
export const Tactic = {
  Usual: 'usual',
  Patient: 'patient',
  Attacking: 'attacking',
  Short: 'short',
} as const;
export type Tactic = (typeof Tactic)[keyof typeof Tactic];

/**
 * What a tactic makes of a shot: `fault` — the worth of a fault (see `shotValue`): below 0 the bots
 * play it safe, above they take risks; `traits` — how it likes each shot, on top of the style.
 */
export const tactics: Record<Tactic, { fault: number; traits: Partial<BotTraits> }> = {
  usual: { fault: 0, traits: {} },
  patient: { fault: -0.3, traits: { lob: 1.5, slice: 1.3, bandeja: 1.5, dejada: 0.5 } },
  attacking: {
    fault: 0.1,
    traits: { flatDrive: 1.5, smash: 1.5, porCuatro: 1.5, vibora: 1.3, lob: 0.5 },
  },
  short: { fault: 0, traits: { dejada: 1.5, chiquita: 1.5, gancho: 1.3 } },
};

/**
 * A player's weakness to a kind of ball, 0 to 1: each one they meet moves it by `learnRate` of the
 * way to 1 if they fail to return it, to 0 if they cope. It adds up to `shotValue` to the worth of
 * such a shot to them, and makes such a serve up to `1 + serveScale` times likelier.
 */
export const weakness = { learnRate: 0.2, shotValue: 0.4, serveScale: 4 };
/** How much less likely, up to this share, a serve is that the bot has kept playing. */
export const serveRepetition = 0.7;

/**
 * Where a pair of bots waits (doubles). The pair presses, to `pushDistance` m from the net,
 * when the opponents are all farther than `deepZone`; it defends, at `dropDistance`, when one
 * is nearer than `netZone`; otherwise it keeps its home. Before that comes where the ball just hit
 * will be met: farther than `deepZone`, it brings the hitters to the net if they have
 * `approachTime` s to get there, and sends back the opponents it passes at the net.
 */
export const formation = {
  netZone: 4.5,
  deepZone: 5.2,
  approachTime: 1.4,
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
 * opponents aim at them: it adds up to `focusValue` to a shot's worth (see `shotValue`). A bot
 * partner takes up to `maxZoneShift` m of their side, or from a `zoneStages` level of distrust on, that stage's `shift` m.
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
  focusValue: 0.3,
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
