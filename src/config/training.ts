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
/** Time to read the lesson's title, and to see how an attempt went, s. */
export const trainingPause = { lesson: 2, attempt: 1.4 };
/** A ball this far from the middle of the court, m, has been aimed to a side. */
export const trainingSideOffset = 1.5;

const flat = { isLob: false, arc: 0, isSlice: false };
const feedSpot = { fromNet: 5, z: 1, aside: 0.6 };
const feeds = {
  waist: { ...feedSpot, depth: 5, angle: 20 },
  forVolley: { ...feedSpot, depth: 5, angle: 15 },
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
    hint: 'HOLD SPACE, RELEASE IN THE GREEN. A / D - AIM',
    style: 'serve',
    keys: flat,
    startFromNet: 7,
    feed: null,
  },
  {
    title: 'DRIVE',
    hint: 'WASD - RUN. HOLD SPACE, RELEASE AS THE BALL COMES',
    style: 'ground',
    keys: flat,
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'DIRECTION',
    hint: 'HOLD A OR D WHILE HITTING',
    style: 'ground',
    keys: flat,
    startFromNet: 7,
    feed: feeds.waist,
    needsSide: true,
  },
  {
    title: 'VOLLEY',
    hint: 'AT THE NET: HIT BEFORE THE BOUNCE',
    style: 'volley',
    keys: flat,
    startFromNet: 3.5,
    feed: feeds.forVolley,
  },
  {
    title: 'LOB',
    hint: 'LEFT SHIFT - HIGH OVER THE OPPONENT',
    style: 'lob',
    keys: { isLob: true, arc: 0, isSlice: false },
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'SLICE',
    hint: 'HOLD Q AND HIT',
    style: 'slice',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'CHIQUITA',
    hint: 'Q + S AND HIT - LOW AT THE FEET',
    style: 'chiquita',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 7,
    feed: feeds.waist,
  },
  {
    title: 'DEJADA',
    hint: 'W + LEFT SHIFT - SOFT, JUST OVER THE NET',
    style: 'dejada',
    keys: { isLob: true, arc: 1, isSlice: false },
    startFromNet: 6,
    feed: feeds.short,
  },
  {
    title: 'SMASH',
    hint: 'HIT A HIGH BALL BEFORE IT BOUNCES',
    style: 'smash',
    keys: flat,
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'BANDEJA',
    hint: 'HIGH BALL: HOLD Q',
    style: 'bandeja',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'VIBORA',
    hint: 'HIGH BALL: HOLD Q + S',
    style: 'vibora',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'RULO',
    hint: 'HIGH BALL: HOLD W - TOPSPIN',
    style: 'rulo',
    keys: { isLob: false, arc: 1, isSlice: false },
    startFromNet: 4,
    feed: feeds.high,
  },
  {
    title: 'POR CUATRO',
    hint: 'HIGH AT THE NET: HOLD S - OUT OVER THE GLASS',
    style: 'porCuatro',
    keys: { isLob: false, arc: -1, isSlice: false },
    startFromNet: 2.2,
    feed: feeds.highShort,
  },
  {
    title: 'GANCHO',
    hint: 'SHOULDER HIGH AT THE NET: HOLD Q + S',
    style: 'gancho',
    keys: { isLob: false, arc: -1, isSlice: true },
    startFromNet: 3,
    feed: feeds.floated,
  },
  {
    title: 'BAJADA',
    hint: 'LET IT COME OFF YOUR GLASS, THEN HIT',
    style: 'bajada',
    keys: flat,
    startFromNet: 7.5,
    feed: feeds.deep,
  },
  {
    title: 'CONTRAPARED',
    hint: 'S + LEFT SHIFT - OFF YOUR OWN GLASS',
    style: 'contrapared',
    keys: { isLob: true, arc: -1, isSlice: false },
    startFromNet: 8,
    feed: feeds.nearGlass,
  },
  {
    title: 'SLICE SERVE',
    hint: 'HOLD Q AS YOU SERVE - IT STAYS LOW',
    style: 'serveSlice',
    keys: { isLob: false, arc: 0, isSlice: true },
    startFromNet: 7,
    feed: null,
  },
  {
    title: 'KICK SERVE',
    hint: 'HOLD W AS YOU SERVE - IT JUMPS UP',
    style: 'serveKick',
    keys: { isLob: false, arc: 1, isSlice: false },
    startFromNet: 7,
    feed: null,
  },
];
