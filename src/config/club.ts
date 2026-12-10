// The grounds of the club around the stands, seen in a window wider or taller than the screen:
// a second court with a path on the left, the clubhouse with its terrace on the right, trees.
// Meters in the court's coordinates unless stated otherwise.

/** The second court: the same size as the main one, empty; its colors are duller to stay behind it. */
export const secondCourt = {
  left: -23,
  margin: 0.8,
  wallHeight: 3,
  postStep: 2.5,
  colors: {
    surface: '#b0705a',
    band: '#a86a55',
    lines: '#e0d4c8',
    net: 'rgba(30,36,52,0.55)',
    glass: 'rgba(200,232,250,0.14)',
    mesh: 'rgba(43,50,69,0.3)',
  },
  /** Balls left on it. */
  balls: [
    { x: -15, y: 6.4 },
    { x: -15.5, y: 6.9 },
    { x: -14.1, y: 2.2 },
    { x: -17.2, y: 4.1 },
    { x: -20, y: 14.5 },
  ],
  ballColor: '#d8e04a',
};

/** Rectangles paved with stone; one without `toY` runs on toward the camera. */
export const clubPaths: { fromX: number; toX: number; fromY: number; toY?: number }[] = [
  { fromX: -10.8, toX: -9.3, fromY: -0.6 },
  { fromX: 20.4, toX: 21.9, fromY: 8.5, toY: 10.2 },
  { fromX: 18.6, toX: 90, fromY: 10.2, toY: 11.6 },
];
/** Between two joints of a path's stones. */
export const pathJointStep = 1.1;

/** Benches stand along the left path with their backs to the second court, `step` m apart. */
export const clubBenches = {
  x: -11.3,
  firstY: 4,
  step: 6,
  count: 4,
  length: 1.8,
  depth: 0.5,
  seat: 0.45,
  back: 0.95,
};

/** Lamps beside the paths; the glow's radius in pixels. */
export const clubLamps = {
  places: [
    { x: -9, y: 1.5 },
    { x: -9, y: 7 },
    { x: -9, y: 13 },
    { x: -9, y: 19 },
    { x: 18.7, y: 9.6 },
    { x: 28.4, y: 12 },
    { x: 38, y: 12 },
  ],
  height: 2.7,
  unlit: '#e8e4d0',
  lit: '#fff4c8',
  glowRadius: 20,
  glowColor: '#ffd890',
  glowAlpha: 0.5,
  glowLevels: 4,
  /** The light on the ground under a lamp: its half-axes, pixels. */
  pool: { radiusX: 36, radiusY: 14, alpha: 0.3 },
};

/** Beds of bushes and flowers: rectangles with a bush every `step` m, `radius` m large. */
export const flowerBeds = {
  beds: [
    { fromX: -11.5, toX: -11.5, fromY: 0.2, toY: 2.8 },
    { fromX: -11.5, toX: -11.5, fromY: 5.4, toY: 8.8 },
    { fromX: -11.5, toX: -11.5, fromY: 11.4, toY: 14.8 },
    { fromX: -11.5, toX: -11.5, fromY: 17.4, toY: 20.8 },
    { fromX: 23, toX: 30.4, fromY: 9.2, toY: 9.2 },
    { fromX: 19, toX: 21, fromY: 17.2, toY: 18 },
    { fromX: -20, toX: -14, fromY: 22.4, toY: 22.4 },
  ],
  step: 0.6,
  minRadius: 0.22,
  maxRadius: 0.38,
  flowersPerBush: 5,
};

/** The clubhouse: the ridge of its roof runs along its front, the side toward the court is a gable. */
export const clubhouse = {
  left: 19,
  right: 31,
  far: -0.4,
  near: 4.6,
  wallHeight: 3,
  ridgeHeight: 4.9,
  overhang: 0.5,
  /** Share of the slope between two rows of tiles; between two tiles of a row, m. */
  tileRow: 0.1,
  tileStep: 0.7,
  plinth: 0.35,
  door: { fromX: 20.5, toX: 21.9, top: 2.3 },
  windows: [
    { fromX: 23, toX: 24.8 },
    { fromX: 25.6, toX: 27.4 },
    { fromX: 28.2, toX: 30 },
  ],
  windowBottom: 0.9,
  windowTop: 2.2,
  /** Windows of the side toward the court, along it. */
  sideWindows: [
    { fromY: 0.4, toY: 1.5 },
    { fromY: 2.6, toY: 3.7 },
  ],
  chimney: { x: 27, width: 0.8, top: 5.7 },
  /** Small bulbs along the eaves. */
  bulbStep: 0.7,
  colors: {
    wall: '#e4d6b8',
    side: '#c4b496',
    plinth: '#9a9088',
    roof: '#a8584a',
    roofDark: '#8e483e',
    roofEdge: '#c87a62',
    trim: '#6b4a35',
    glass: '#5a7c98',
    glassLight: '#8cb0c8',
    door: '#3e6a5a',
    chimney: '#946a5a',
    chimneySide: '#785044',
    litWindow: '#ffd078',
    litBulb: '#fff0b0',
  },
};

/** The wooden terrace in front of the clubhouse, with tables under parasols. */
export const terrace = {
  near: 8.5,
  plankStep: 0.45,
  deck: '#b08a62',
  plank: '#987450',
  edge: '#6b4a35',
  tables: [
    { x: 23.6, y: 7, isRed: false },
    { x: 27, y: 7.4, isRed: true },
    { x: 30.2, y: 7, isRed: false },
  ],
  tableRadius: 0.5,
  tableHeight: 0.75,
  stoolOffset: 0.95,
  tableColor: '#e8e0d0',
  stoolColor: '#7a5a40',
  parasol: { radius: 1.3, rim: 2.1, top: 2.7, sides: 10 },
  parasolColors: { red: '#c8564c', blue: '#4878a8', white: '#ece6d8' },
};

/** The club's flag by the terrace; it flies to the right, its size and waves in pixels. */
export const clubFlag = {
  x: 20,
  y: 8.8,
  poleHeight: 4.8,
  width: 22,
  stripeHeight: 4,
  stripes: ['#2f68a8', '#ece6d8', '#2f68a8'],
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
    ['#1f4f36', '#2f7443', '#4a9a4c', '#78bc58'],
    ['#2c5a34', '#4a8440', '#6ca84c', '#9cc860'],
    ['#1c463a', '#2a6448', '#3e8454', '#64a468'],
  ],
  /** Tall trees behind the hedge, pixels: none between `clearFrom` and `clearTo`, behind the court. */
  behindHedge: {
    step: 27,
    jitter: 16,
    clearFrom: 50,
    clearTo: 600,
    footY: 90,
    minHeight: 34,
    maxHeight: 74,
  },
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
  color: 'rgba(225,245,255,0.75)',
};

/** Butterflies fluttering around their places by day, meters and radians/s. */
export const butterflies = {
  places: [
    { x: -11.4, y: 6.6 },
    { x: -11.6, y: 13 },
    { x: 20, y: 17.4 },
    { x: 25, y: 9.2 },
  ],
  colors: ['#fff4c0', '#f0a0c0', '#ffffff', '#f2c860'],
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
  color: '#34506e',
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
  color: '#fff6c8',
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
  colors: ['#b8d848', '#f0c838', '#e8902c'],
};
