// The training lessons: what stroke each one wants and the ball it is fed.
import type { SwingStyle } from '../game/types.js';

/**
 * The ball thrown to the player: from `fromNet` m past the net and `z` m up, launched `angle`
 * degrees up to first bounce `depth` m from the net on the player's half, `aside` m to their right.
 */
export type Feed = { fromNet: number; z: number; angle: number; depth: number; aside: number };

export type Lesson = {
  title: string;
  /** The keys that play the stroke. */
  press: string;
  /** When to play it, or what it does. */
  hint: string;
  /** The stroke that passes. */
  style: SwingStyle;
  /** The stroke at the hit: lob, up (1) or down (−1), slice. */
  keys: { isLob: boolean; arc: number; isSlice: boolean };
  /** Where the player starts, m from the net. */
  startFromNet: number;
  /** null — the player serves. */
  feed: Feed | null;
  /** Only a ball landing off the middle of the court passes. */
  needsSide?: boolean;
};

/** The feed's speed, from the weakest to the strongest throw, m/s. */
export const feedSpeeds = { speedAtZero: 3, speedAtFull: 30 };
/** Successful strokes that pass a lesson. */
export const lessonRepeats = 3;
/**
 * Time to read the lesson's title and to get ready for the feed, s; after an attempt the ball rolls
 * until it settles, at most `landing` s (a ball out over the glass never does).
 */
export const trainingPause = { lesson: 2, landing: 4, feed: 0.8 };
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
  high: { ...feedSpot, depth: 5, angle: 35 },
  highShort: { ...feedSpot, z: 2, depth: 3, angle: 15 },
  short: { ...feedSpot, depth: 2.5, angle: 25 },
  deep: { ...feedSpot, depth: 9, angle: 25 },
  // Dropped short from high up: it bounces up to the waist beside the player.
  floated: { ...feedSpot, fromNet: 3, z: 2.4, depth: 1, angle: 15 },
  nearGlass: { ...feedSpot, depth: 7, angle: 20 },
};

export const lessons: readonly Lesson[] = [
  {
    title: 'SERVE',
    press: 'HOLD Z, RELEASE',
    hint: 'RELEASE IN THE GREEN. LEFT / RIGHT - AIM',
    style: 'serve',
    keys: flat,
    startFromNet: 7,
    feed: null,
  },
  {
    title: 'DRIVE',
    press: 'ARROWS - RUN. HOLD Z, RELEASE',
    hint: 'RELEASE AS THE BALL COMES',
    style: 'ground',
    keys: flat,
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'DIRECTION',
    press: 'HOLD LEFT OR RIGHT + Z',
    hint: 'SEND THE BALL TO THE LEFT OR RIGHT SIDE',
    style: 'ground',
    keys: flat,
    startFromNet: 7,
    feed: feeds.waist,
    needsSide: true,
  },
  {
    title: 'VOLLEY',
    press: 'HOLD Z, RELEASE',
    hint: 'AT THE NET, BEFORE THE BOUNCE',
    style: 'volley',
    keys: flat,
    startFromNet: 3.5,
    feed: feeds.forVolley,
  },
  {
    title: 'LOB',
    press: 'HOLD C, RELEASE',
    hint: 'HIGH OVER THE OPPONENT',
    style: 'lob',
    keys: { isLob: true, arc: 0, isSlice: false },
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'SLICE',
    press: 'HOLD X, RELEASE',
    hint: 'BACKSPIN',
    style: 'slice',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'CHIQUITA',
    press: 'HOLD DOWN + X',
    hint: 'FROM THE BACK, LOW AT THE FEET',
    style: 'chiquita',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'DEJADA',
    press: 'HOLD DOWN + X',
    hint: 'NEAR THE NET, SOFT JUST OVER IT',
    style: 'dejada',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 4,
    feed: feeds.short,
  },
  {
    title: 'SMASH',
    press: 'HOLD Z, RELEASE',
    hint: 'HIGH BALL, BEFORE THE BOUNCE',
    style: 'smash',
    keys: flat,
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'BANDEJA',
    press: 'HOLD X, RELEASE',
    hint: 'HIGH BALL',
    style: 'bandeja',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'VIBORA',
    press: 'HOLD DOWN + X',
    hint: 'HIGH BALL',
    style: 'vibora',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'RULO',
    press: 'HOLD UP + Z',
    hint: 'HIGH BALL, TOPSPIN',
    style: 'rulo',
    keys: { isLob: false, arc: 1, isSlice: false },
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'POR CUATRO',
    press: 'HOLD DOWN + Z',
    hint: 'HIGH AT THE NET - OUT OVER THE GLASS',
    style: 'porCuatro',
    keys: { isLob: false, arc: -1, isSlice: false },
    startFromNet: 2.2,
    feed: feeds.highShort,
  },
  {
    title: 'GANCHO',
    press: 'HOLD DOWN + X',
    hint: 'WAIST HIGH AT THE NET',
    style: 'gancho',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 3.5,
    feed: feeds.floated,
  },
  {
    title: 'BAJADA',
    press: 'HOLD Z, RELEASE',
    hint: 'LET IT BOUNCE OFF THE GLASS, THEN Z',
    style: 'bajada',
    keys: flat,
    startFromNet: 7.5,
    feed: feeds.deep,
  },
  {
    title: 'CONTRAPARED',
    press: 'HOLD DOWN + C',
    hint: 'OFF YOUR OWN GLASS',
    style: 'contrapared',
    keys: { isLob: true, arc: -1, isSlice: false },
    startFromNet: 8,
    feed: feeds.nearGlass,
  },
  {
    title: 'SLICE SERVE',
    press: 'HOLD X, RELEASE',
    hint: 'THE SERVE STAYS LOW',
    style: 'serveSlice',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 7,
    feed: null,
  },
  {
    title: 'KICK SERVE',
    press: 'HOLD C, RELEASE',
    hint: 'THE SERVE JUMPS UP',
    style: 'serveKick',
    keys: { isLob: true, arc: 0, isSlice: false },
    startFromNet: 7,
    feed: null,
  },
];
