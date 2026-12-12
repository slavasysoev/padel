// What moves on the grounds of the club around the stands, seen in a window wider or taller than
// the screen; the rest of the grounds is the backdrop picture, and must match these places.
// Meters in the court's coordinates unless stated otherwise.

import { palette } from './palette.js';
import { withAlpha } from '../utils/color.js';

/** The paths of the picture, rectangles; one without `toY` runs on toward the camera. No tree grows on them. */
export const clubPaths: { fromX: number; toX: number; fromY: number; toY?: number }[] = [
  { fromX: -10.8, toX: -9.3, fromY: -0.6 },
  { fromX: 20.4, toX: 21.9, fromY: 8.5, toY: 10.2 },
  { fromX: 18.6, toX: 90, fromY: 10.2, toY: 11.6 },
];

/** The club's flag by the terrace; it flies to the right, its size and waves in pixels. */
export const clubFlag = {
  x: 20,
  y: 8.8,
  poleHeight: 4.8,
  width: 22,
  stripeHeight: 4,
  stripes: [palette.blue[2], palette.gray[9], palette.blue[2]],
  wave: { amplitude: 1.6, length: 13, speed: 5 },
};

/**
 * Kinds of trees. The crown's blobs in shares of the tree's height: `x` from the trunk, `y` above
 * the ground; or a conifer's tiers, each a triangle `halfWidth` to each side.
 */
export type TreeKind =
  | { blobs: readonly { x: number; y: number; radius: number }[] }
  | { tiers: readonly { bottom: number; top: number; halfWidth: number }[] };
export const treeKinds: readonly TreeKind[] = [
  {
    blobs: [
      { x: -0.2, y: 0.5, radius: 0.14 },
      { x: 0.2, y: 0.52, radius: 0.14 },
      { x: 0, y: 0.48, radius: 0.15 },
      { x: -0.13, y: 0.67, radius: 0.16 },
      { x: 0.14, y: 0.7, radius: 0.15 },
      { x: 0, y: 0.62, radius: 0.18 },
      { x: 0.01, y: 0.83, radius: 0.15 },
    ],
  },
  {
    blobs: [
      { x: 0, y: 0.24, radius: 0.1 },
      { x: -0.03, y: 0.36, radius: 0.12 },
      { x: 0.03, y: 0.49, radius: 0.12 },
      { x: -0.02, y: 0.62, radius: 0.11 },
      { x: 0.02, y: 0.75, radius: 0.1 },
      { x: 0, y: 0.86, radius: 0.08 },
      { x: 0, y: 0.94, radius: 0.05 },
    ],
  },
  {
    tiers: [
      { bottom: 0.14, top: 0.5, halfWidth: 0.25 },
      { bottom: 0.34, top: 0.72, halfWidth: 0.2 },
      { bottom: 0.56, top: 1, halfWidth: 0.14 },
    ],
  },
  {
    blobs: [
      { x: -0.27, y: 0.6, radius: 0.12 },
      { x: 0.26, y: 0.64, radius: 0.12 },
      { x: -0.14, y: 0.7, radius: 0.15 },
      { x: 0.12, y: 0.74, radius: 0.16 },
      { x: 0, y: 0.6, radius: 0.13 },
      { x: -0.04, y: 0.84, radius: 0.13 },
    ],
  },
];

/** Trees on the lawn; they bend in the wind. */
export const clubTrees = {
  /** Those near the court, where the grid below has none; `kind` is an index in `treeKinds`. */
  placed: [
    { x: 20.9, y: 14.2, height: 3.6, kind: 0 },
    { x: 23.6, y: 15.6, height: 4.2, kind: 2 },
    { x: 22.2, y: 19.4, height: 3.4, kind: 3 },
    { x: -12.6, y: 23.6, height: 3.2, kind: 0 },
    { x: -17, y: 24.6, height: 3.8, kind: 2 },
  ],
  /** The rest, one in a cell with `chance`: beyond `left` and `right`. */
  grid: {
    left: -25.5,
    right: 25.5,
    rightHouse: 33.5,
    houseNear: 12.6,
    far: 0.8,
    stepX: 5,
    stepY: 5.2,
    chance: 0.62,
    jitter: 0.7,
  },
  minHeight: 3,
  maxHeight: 5.2,
  /** Foliage palettes: shadow, middle, light, highlight. */
  palettes: [
    [palette.green[1], palette.green[2], palette.green[3], palette.green[3]],
    [palette.green[1], palette.green[2], palette.green[3], palette.green[4]],
    [palette.gray[4], palette.green[1], palette.green[2], palette.green[3]],
  ],
  /** Wind: how far the top bends, pixels, how fast, and how it runs across the lawn. */
  wind: { bend: 1.7, speed: 1.5, gustSpeed: 0.37, perMeter: 0.22 },
};

/** A sprinkler on the lawn: its jet turns around; the drops fly `reach` m and `height` m up. */
export const sprinkler = {
  x: 20,
  y: 15.9,
  jets: 2,
  drops: 12,
  reach: 1.4,
  height: 0.9,
  turnSpeed: 1.3,
  flow: 1.4,
  color: withAlpha({ color: palette.gray[9], alpha: 0.75 }),
};

/** Butterflies fluttering around their places by day, meters and radians/s. */
export const butterflies = {
  places: [
    { x: -11.4, y: 6.6 },
    { x: -11.6, y: 13 },
    { x: 20, y: 17.4 },
    { x: 25, y: 9.2 },
  ],
  colors: [palette.gray[9], palette.purple[5], palette.gray[9], palette.orange[5]],
  radius: 0.9,
  height: 0.9,
  speed: 0.7,
  flaps: 7,
};

/** Flocks of birds crossing the sky by day, pixels and pixels/s; `span` is from a flock to its next pass. */
export const birds = {
  flocks: [
    { x: 90, y: 22, speed: 13, count: 5 },
    { x: 640, y: -32, speed: 10, count: 7 },
    { x: 400, y: -70, speed: 12, count: 4 },
  ],
  span: 1100,
  spacing: 9,
  flaps: 2.6,
  color: palette.gray[4],
};

/**
 * Pollen: `count` motes drifting right and up at their own speeds within a band `reach` pixels
 * wide from each side of the frame, between `top` and `bottom`, swaying and glinting.
 */
export const pollen = {
  count: 48,
  reach: 170,
  top: 110,
  bottom: 330,
  drift: { min: 3, max: 9 },
  rise: 2,
  sway: 4,
  swaySpeed: 0.7,
  alpha: 1,
  color: palette.gray[9],
};

/** Leaves let go of the big tree's crown and fall `time` s to the ground, swinging as they go. */
export const fallingLeaves = {
  count: 11,
  time: 6,
  fromX: 500,
  toX: 640,
  fromY: 50,
  toY: 165,
  drift: -45,
  swing: 7,
  swingSpeed: 2.6,
  /** Their last share of the way they fade out. */
  fade: 0.2,
  size: { long: 3, short: 2 },
  colors: [palette.green[4], palette.orange[5], palette.orange[4]],
};
