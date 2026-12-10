// The training lessons, in chapters: what stroke each one wants and the balls it is fed.
import { Ability, type SwingStyle } from '../game/types.js';

/**
 * The ball thrown to the player: from `fromNet` m past the net, `fromAside` m along x from the
 * middle (0 if not given) and `z` m up, launched `angle` degrees up to first bounce `depth` m from
 * the net on the player's half, `aside` m to their right. It strays by `spread` (1 if not given) of
 * `feedSpread`: less for a ball the stroke wants just so.
 */
export type Feed = {
  fromNet: number;
  fromAside?: number;
  spread?: number;
  z: number;
  angle: number;
  depth: number;
  aside: number;
};

/** A ring on the opponent's floor: `aside` m along x from the middle, `depth` m from the net. */
export type Target = { aside: number; depth: number; radius: number };

export type Lesson = {
  title: string;
  /** The keys that play the stroke. */
  press: string;
  /** When to play it, or what it does. */
  hint: string;
  /** The stroke that passes; null — any stroke. */
  style: SwingStyle | null;
  /** The stroke at the hit: lob, up (1) or down (−1), slice. */
  keys: { isLob: boolean; arc: number; isSlice: boolean };
  /** Where the player starts, m from the net. */
  startFromNet: number;
  /** One picked at random for each ball, strayed by `feedSpread`; null — the player serves. */
  feeds: readonly Feed[] | null;
  /** Only a ball landing off the middle of the court passes. */
  needsSide?: boolean;
  /**
   * The feeds come one right after another, the player not placed again: all of them returned in
   * a row pass the lesson, a miss starts the series over.
   */
  isSeries?: boolean;
  /** The player has it, always ready: only a stroke after using it passes. */
  ability?: Ability;
  /** Only a ball first landing inside the ring passes; in turn, the next after a passed stroke. */
  targets?: readonly Target[];
};

export type TrainingChapter = { title: string; lessons: readonly Lesson[] };

/** The feed's speed, from the weakest to the strongest throw, m/s. */
export const feedSpeeds = { speedAtZero: 3, speedAtFull: 30 };
/** Successful strokes that pass a lesson. */
export const lessonRepeats = 3;
/**
 * Time to read the lesson's title, s, and to get ready for the feed: at random between `feed.min`
 * and `feed.max` s, not to be timed; after an attempt the ball rolls until it settles, at most
 * `landing` s (a ball out over the glass never does). In a series the next ball is fed `series` s
 * after the last one landed.
 */
export const trainingPause = { lesson: 2, landing: 4, feed: { min: 0.5, max: 1.2 }, series: 0.4 };
/** How far each feed strays at random, at most: its `aside` and `depth`, m, and `angle`, degrees. */
export const feedSpread = { aside: 0.7, depth: 1, angle: 3 };
/** A ball on the floor slower than this, m/s, has settled. */
export const settledBallSpeed = 0.3;
/** A ball this far from the middle of the court, m, has been aimed to a side. */
export const trainingSideOffset = 1.5;

const flat = { isLob: false, arc: 0, isSlice: false };
const feedSpot = { fromNet: 5, z: 1, aside: 0.6 };
const feeds = {
  waist: { ...feedSpot, depth: 5, angle: 20 },
  // Reaches the player below a smash's height, so a volley played early is still a volley.
  forVolley: { ...feedSpot, z: 0.8, depth: 5, angle: 12 },
  high: { ...feedSpot, depth: 5, angle: 35, spread: 0.5 },
  highShort: { ...feedSpot, z: 2, depth: 3, angle: 15, spread: 0.15 },
  short: { ...feedSpot, depth: 2.5, angle: 25, spread: 0.5 },
  deep: { ...feedSpot, depth: 9, angle: 25, spread: 0.5 },
  // Dropped short from high up: it bounces up to the waist beside the player.
  floated: { ...feedSpot, fromNet: 3, z: 2.4, depth: 1, angle: 15, spread: 0.15 },
  nearGlass: { ...feedSpot, depth: 7, angle: 20 },
  // Far to the side: the player must run to it.
  wideLeft: { ...feedSpot, depth: 5, angle: 20, aside: -3 },
  wideRight: { ...feedSpot, depth: 5, angle: 20, aside: 3 },
  // Thrown from the side: the feeder stands clear of a shot to the middle.
  fromSide: { ...feedSpot, fromAside: 3, depth: 5, angle: 20 },
};

const strokeLessons: readonly Lesson[] = [
  {
    title: 'SERVE',
    press: 'HOLD Z, RELEASE',
    hint: 'RELEASE IN THE GREEN. LEFT / RIGHT - AIM',
    style: 'serve',
    keys: flat,
    startFromNet: 7,
    feeds: null,
  },
  {
    title: 'DRIVE',
    press: 'ARROWS - RUN. HOLD Z, RELEASE',
    hint: 'RELEASE AS THE BALL COMES',
    style: 'ground',
    keys: flat,
    startFromNet: 7,
    feeds: [feeds.waist],
  },
  {
    title: 'DIRECTION',
    press: 'HOLD LEFT OR RIGHT + Z',
    hint: 'SEND THE BALL TO THE LEFT OR RIGHT SIDE',
    style: 'ground',
    keys: flat,
    startFromNet: 7,
    feeds: [feeds.waist],
    needsSide: true,
  },
  {
    title: 'VOLLEY',
    press: 'HOLD Z, RELEASE',
    hint: 'AT THE NET, BEFORE THE BOUNCE',
    style: 'volley',
    keys: flat,
    startFromNet: 3.5,
    feeds: [feeds.forVolley],
  },
  {
    title: 'LOB',
    press: 'HOLD C, RELEASE',
    hint: 'HIGH OVER THE OPPONENT',
    style: 'lob',
    keys: { isLob: true, arc: 0, isSlice: false },
    startFromNet: 7,
    feeds: [feeds.waist],
  },
  {
    title: 'SLICE',
    press: 'HOLD X, RELEASE',
    hint: 'BACKSPIN',
    style: 'slice',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 7,
    feeds: [feeds.waist],
  },
  {
    title: 'CHIQUITA',
    press: 'HOLD DOWN + X',
    hint: 'FROM THE BACK, LOW AT THE FEET',
    style: 'chiquita',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 7,
    feeds: [feeds.waist],
  },
  {
    title: 'DEJADA',
    press: 'HOLD DOWN + X',
    hint: 'NEAR THE NET, SOFT JUST OVER IT',
    style: 'dejada',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 4,
    feeds: [feeds.short],
  },
  {
    title: 'SMASH',
    press: 'HOLD Z, RELEASE',
    hint: 'HIGH BALL, BEFORE THE BOUNCE',
    style: 'smash',
    keys: flat,
    startFromNet: 4,
    feeds: [feeds.high],
  },
  {
    title: 'BANDEJA',
    press: 'HOLD X, RELEASE',
    hint: 'HIGH BALL',
    style: 'bandeja',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 4,
    feeds: [feeds.high],
  },
  {
    title: 'VIBORA',
    press: 'HOLD DOWN + X',
    hint: 'HIGH BALL',
    style: 'vibora',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 4,
    feeds: [feeds.high],
  },
  {
    title: 'RULO',
    press: 'HOLD UP + Z',
    hint: 'HIGH BALL, TOPSPIN',
    style: 'rulo',
    keys: { isLob: false, arc: 1, isSlice: false },
    startFromNet: 4,
    feeds: [feeds.high],
  },
  {
    title: 'POR CUATRO',
    press: 'HOLD DOWN + Z',
    hint: 'HIGH AT THE NET - OUT OVER THE GLASS',
    style: 'porCuatro',
    keys: { isLob: false, arc: -1, isSlice: false },
    startFromNet: 2.2,
    feeds: [feeds.highShort],
  },
  {
    title: 'GANCHO',
    press: 'HOLD DOWN + X',
    hint: 'WAIST HIGH AT THE NET',
    style: 'gancho',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 3.5,
    feeds: [feeds.floated],
  },
  {
    title: 'BAJADA',
    press: 'HOLD Z, RELEASE',
    hint: 'LET IT BOUNCE OFF THE GLASS, THEN Z',
    style: 'bajada',
    keys: flat,
    startFromNet: 7.5,
    feeds: [feeds.deep],
  },
  {
    title: 'CONTRAPARED',
    press: 'HOLD DOWN + C',
    hint: 'OFF YOUR OWN GLASS',
    style: 'contrapared',
    keys: { isLob: true, arc: -1, isSlice: false },
    startFromNet: 8,
    feeds: [feeds.nearGlass],
  },
  {
    title: 'SLICE SERVE',
    press: 'HOLD X, RELEASE',
    hint: 'THE SERVE STAYS LOW',
    style: 'serveSlice',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 7,
    feeds: null,
  },
  {
    title: 'KICK SERVE',
    press: 'HOLD C, RELEASE',
    hint: 'THE SERVE JUMPS UP',
    style: 'serveKick',
    keys: { isLob: true, arc: 0, isSlice: false },
    startFromNet: 7,
    feeds: null,
  },
];

const movementLessons: readonly Lesson[] = [
  {
    title: 'SIDE TO SIDE',
    press: 'ARROWS - RUN TO THE BALL',
    hint: 'ANY STROKE INTO THE COURT',
    style: null,
    keys: flat,
    startFromNet: 7,
    feeds: [feeds.wideLeft, feeds.wideRight],
  },
  {
    title: 'SHORT AND DEEP',
    press: 'ARROWS - RUN TO THE BALL',
    hint: 'IN FOR THE SHORT, BACK FOR THE DEEP',
    style: null,
    keys: flat,
    startFromNet: 7,
    feeds: [feeds.short, feeds.deep],
  },
  {
    title: 'BACK TO THE MIDDLE',
    press: 'FOUR BALLS IN A ROW',
    hint: 'AFTER EACH STROKE RUN BACK TO THE MIDDLE',
    style: null,
    keys: flat,
    startFromNet: 7,
    feeds: [feeds.wideLeft, feeds.wideRight, feeds.short, feeds.deep],
    isSeries: true,
  },
];

/** Any stroke after using the ability passes. */
const abilityLesson = { style: null, keys: flat, startFromNet: 7 };
const pressThenHit = 'PRESS 1, THEN HIT';
const pressAsItComes = 'PRESS 1 AS THE BALL COMES';
const wide = [feeds.wideLeft, feeds.wideRight];

// The attacks and the defenses; a control acts on the opponent, who only feeds here.
const abilityLessons: readonly Lesson[] = [
  {
    ...abilityLesson,
    title: 'POWER SHOT',
    press: pressThenHit,
    hint: 'FAST, HEAVY TOPSPIN',
    feeds: [feeds.waist],
    ability: Ability.PowerShot,
  },
  {
    ...abilityLesson,
    title: 'CURVE SHOT',
    press: pressThenHit,
    hint: 'KICKS ASIDE ON THE BOUNCE',
    feeds: [feeds.waist],
    ability: Ability.CurveShot,
  },
  {
    ...abilityLesson,
    title: 'HEAVY SHOT',
    press: pressThenHit,
    hint: 'A DEJADA THAT DIES ON THE BOUNCE',
    feeds: [feeds.short],
    ability: Ability.HeavyShot,
    startFromNet: 4,
  },
  {
    ...abilityLesson,
    title: 'FIRE BALL',
    press: pressThenHit,
    hint: 'HARD TO RETURN',
    feeds: [feeds.waist],
    ability: Ability.FireBall,
  },
  {
    ...abilityLesson,
    title: 'DECOY',
    press: pressThenHit,
    hint: 'A FAKE BALL FLIES ALONG',
    feeds: [feeds.waist],
    ability: Ability.Decoy,
  },
  {
    ...abilityLesson,
    title: 'BERSERK',
    press: pressThenHit,
    hint: 'EVERY HIT A POWER SHOT',
    feeds: [feeds.waist],
    ability: Ability.Berserk,
  },
  {
    ...abilityLesson,
    title: 'DASH',
    press: pressAsItComes,
    hint: 'A LEAP TOWARD THE BALL',
    feeds: wide,
    ability: Ability.Dash,
  },
  {
    ...abilityLesson,
    title: 'LONG ARMS',
    press: pressThenHit,
    hint: 'REACH THE BALL FROM AFAR',
    feeds: wide,
    ability: Ability.LongArms,
  },
  {
    ...abilityLesson,
    title: 'TIME SLOW',
    press: pressThenHit,
    hint: 'THE GAME SLOWS, YOU DO NOT',
    feeds: wide,
    ability: Ability.TimeSlow,
  },
  {
    ...abilityLesson,
    title: 'BUBBLE',
    press: pressAsItComes,
    hint: 'THE BALL FLIES SLOWER',
    feeds: wide,
    ability: Ability.Bubble,
  },
  {
    ...abilityLesson,
    title: 'SECOND WIND',
    press: pressThenHit,
    hint: 'RUN FASTER',
    feeds: wide,
    ability: Ability.SecondWind,
  },
  {
    ...abilityLesson,
    title: 'SHIELD',
    press: 'PRESS 1, LET THE BALL GO',
    hint: 'THE SHIELD RETURNS IT',
    feeds: [feeds.waist],
    ability: Ability.Shield,
  },
];

const targetRadius = 1.5;
const cornerAside = 3.5;

const targetLessons: readonly Lesson[] = [
  {
    title: 'DEEP MIDDLE',
    press: 'HOLD Z, RELEASE',
    hint: 'HIT THE RING BY THE BACK GLASS',
    style: 'ground',
    keys: flat,
    startFromNet: 7,
    feeds: [feeds.fromSide],
    targets: [{ aside: 0, depth: 7.5, radius: targetRadius }],
  },
  {
    title: 'CORNERS',
    press: 'HOLD LEFT OR RIGHT + Z',
    hint: 'DEEP INTO EACH CORNER',
    style: 'ground',
    keys: flat,
    startFromNet: 7,
    feeds: [feeds.waist],
    targets: [
      { aside: -cornerAside, depth: 6.5, radius: targetRadius },
      { aside: cornerAside, depth: 6.5, radius: targetRadius },
    ],
  },
  {
    title: 'SHORT DROP',
    press: 'HOLD DOWN + X',
    hint: 'A DEJADA INTO THE RING AT THE NET',
    style: 'dejada',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 4,
    feeds: [feeds.short],
    targets: [{ aside: 0, depth: 2, radius: targetRadius }],
  },
  {
    title: 'DEEP LOB',
    press: 'HOLD C, RELEASE',
    hint: 'DROP IT JUST BEFORE THE BACK GLASS',
    style: 'lob',
    keys: { isLob: true, arc: 0, isSlice: false },
    startFromNet: 7,
    feeds: [feeds.fromSide],
    targets: [{ aside: 0, depth: 7, radius: targetRadius }],
  },
  {
    title: 'VOLLEY ANGLE',
    press: 'HOLD LEFT OR RIGHT + Z',
    hint: 'A SHORT ANGLE AWAY FROM THE MIDDLE',
    style: 'volley',
    keys: flat,
    startFromNet: 3.5,
    feeds: [feeds.forVolley],
    targets: [
      { aside: -cornerAside, depth: 4, radius: targetRadius },
      { aside: cornerAside, depth: 4, radius: targetRadius },
    ],
  },
];

export const trainingChapters: readonly TrainingChapter[] = [
  { title: 'STROKES', lessons: strokeLessons },
  { title: 'MOVEMENT', lessons: movementLessons },
  { title: 'SKILLS', lessons: abilityLessons },
  { title: 'TARGETS', lessons: targetLessons },
];
