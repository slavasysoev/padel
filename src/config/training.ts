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
  /** The keys at the hit: lob, up (1) or down (−1), slice. */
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
/** Time to read the lesson's title, to see how an attempt went, and to get ready for the feed, s. */
export const trainingPause = { lesson: 2, attempt: 1.4, feed: 0.8 };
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
  short: { ...feedSpot, depth: 4, angle: 20 },
  deep: { ...feedSpot, depth: 9, angle: 25 },
  // Dropped from high up: it comes to the shoulder right at the net.
  floated: { ...feedSpot, fromNet: 3, z: 2, depth: 1.5, angle: 35 },
  nearGlass: { ...feedSpot, depth: 7, angle: 20 },
};

export const lessons: readonly Lesson[] = [
  {
    title: 'SERVE',
    press: 'HOLD SPACE, RELEASE',
    hint: 'RELEASE IN THE GREEN. LEFT / RIGHT - AIM',
    style: 'serve',
    keys: flat,
    startFromNet: 7,
    feed: null,
  },
  {
    title: 'DRIVE',
    press: 'ARROWS - RUN. HOLD SPACE, RELEASE',
    hint: 'RELEASE AS THE BALL COMES',
    style: 'ground',
    keys: flat,
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'DIRECTION',
    press: 'HOLD LEFT OR RIGHT + SPACE',
    hint: 'SEND THE BALL TO A SIDE',
    style: 'ground',
    keys: flat,
    startFromNet: 7,
    feed: feeds.waist,
    needsSide: true,
  },
  {
    title: 'VOLLEY',
    press: 'HOLD SPACE, RELEASE',
    hint: 'AT THE NET, BEFORE THE BOUNCE',
    style: 'volley',
    keys: flat,
    startFromNet: 3.5,
    feed: feeds.forVolley,
  },
  {
    title: 'LOB',
    press: 'HOLD LEFT SHIFT, RELEASE',
    hint: 'HIGH OVER THE OPPONENT',
    style: 'lob',
    keys: { isLob: true, arc: 0, isSlice: false },
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'SLICE',
    press: 'HOLD Q + SPACE',
    hint: 'BACKSPIN',
    style: 'slice',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'CHIQUITA',
    press: 'HOLD Q + DOWN + SPACE',
    hint: 'LOW AT THE FEET',
    style: 'chiquita',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'DEJADA',
    press: 'HOLD UP + LEFT SHIFT',
    hint: 'SOFT, JUST OVER THE NET',
    style: 'dejada',
    keys: { isLob: true, arc: 1, isSlice: false },
    startFromNet: 6,
    feed: feeds.short,
  },
  {
    title: 'SMASH',
    press: 'HOLD SPACE, RELEASE',
    hint: 'HIGH BALL, BEFORE THE BOUNCE',
    style: 'smash',
    keys: flat,
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'BANDEJA',
    press: 'HOLD Q + SPACE',
    hint: 'HIGH BALL',
    style: 'bandeja',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'VIBORA',
    press: 'HOLD Q + DOWN + SPACE',
    hint: 'HIGH BALL',
    style: 'vibora',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'RULO',
    press: 'HOLD UP + SPACE',
    hint: 'HIGH BALL, TOPSPIN',
    style: 'rulo',
    keys: { isLob: false, arc: 1, isSlice: false },
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'POR CUATRO',
    press: 'HOLD DOWN + SPACE',
    hint: 'HIGH AT THE NET - OUT OVER THE GLASS',
    style: 'porCuatro',
    keys: { isLob: false, arc: -1, isSlice: false },
    startFromNet: 2.2,
    feed: feeds.highShort,
  },
  {
    title: 'GANCHO',
    press: 'HOLD Q + DOWN + SPACE',
    hint: 'SHOULDER HIGH AT THE NET',
    style: 'gancho',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 3,
    feed: feeds.floated,
  },
  {
    title: 'BAJADA',
    press: 'HOLD SPACE, RELEASE',
    hint: 'AFTER THE BALL COMES OFF YOUR GLASS',
    style: 'bajada',
    keys: flat,
    startFromNet: 7.5,
    feed: feeds.deep,
  },
  {
    title: 'CONTRAPARED',
    press: 'HOLD DOWN + LEFT SHIFT',
    hint: 'OFF YOUR OWN GLASS',
    style: 'contrapared',
    keys: { isLob: true, arc: -1, isSlice: false },
    startFromNet: 8,
    feed: feeds.nearGlass,
  },
  {
    title: 'SLICE SERVE',
    press: 'HOLD Q + SPACE',
    hint: 'THE SERVE STAYS LOW',
    style: 'serveSlice',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 7,
    feed: null,
  },
  {
    title: 'KICK SERVE',
    press: 'HOLD UP + SPACE',
    hint: 'THE SERVE JUMPS UP',
    style: 'serveKick',
    keys: { isLob: false, arc: 1, isSlice: false },
    startFromNet: 7,
    feed: null,
  },
];
