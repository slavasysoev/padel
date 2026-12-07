// The city rooftop: a court on the roof of a tower, the skyline beyond under an evening sky that
// goes from the golden hour to dusk while the windows light up. Screen pixels unless stated otherwise.
import type { LightCycle, LightKeyframe } from './render.js';

const litWindowColors = ['#ffd870', '#ffc050', '#fff0b0'];

export const cityColors = {
  /** The glass railing round the roof: its rail and posts; the city shows through the glass. */
  rail: '#9aa8c0',
  railPost: '#5a6478',
  roof: '#3a4250',
  roofSeam: '#2c3340',
  /** The rubber deck round the court and its joints. */
  deck: '#2c3444',
  deckJoint: '#202734',

  pole: '#3a4250',
  poleLight: '#7a8498',

  /** Air conditioning units: body, lit top, shaded side, the fan grill. */
  unit: '#8a92a2',
  unitTop: '#b4bccc',
  unitShade: '#646c7e',
  grill: '#363c4a',
  grillLight: '#545c6c',

  /** Concrete stands. */
  standMain: '#727a8a',
  standLight: '#9ca4b4',
  standDark: '#525a6a',
  standShadow: '#363c4a',
  standEnd: '#444b5a',

  /** The court's walls are light gray here: dark ones would be lost against the roof. */
  wallFrame: '#8e96a6',
  wallFrameLight: '#c4cad6',
};

/**
 * The district below the roof: the houses' walls, flat roofs and tiled roofs, the shadow their
 * sides turn to, lit edges; the ground, the avenues; lawns and trees.
 */
export type DistrictPalette = {
  walls: readonly string[];
  roofs: readonly string[];
  tiles: readonly string[];
  shadow: string;
  edge: string;
  ground: string;
  sidewalk: string;
  road: string;
  marking: string;
  garden: string;
  tree: string;
  /** Shadow, middle, light, highlight. */
  foliage: readonly string[];
};

/**
 * Skies of the evening, not tinted by the light: color bands from the top; cloud streaks, their
 * body and lit underside; the sun, its center height (below the skyline once it sets); the far
 * and near rows of the skyline; the district below the roof.
 */
export const citySkies = {
  golden: {
    bands: ['#4a64b0', '#6a74b8', '#9a7ab4', '#c886a8', '#e8969a', '#f4a88c', '#f8bc84', '#fad08a'],
    clouds: ['#b89aa8', '#fff0c8'],
    sunY: 48,
    farBuildings: '#8a7c98',
    nearBuildings: '#4a4466',
    district: {
      walls: ['#a08a9c', '#b88a80', '#8488a8', '#c4a498', '#947a94'],
      roofs: ['#8c7c90', '#7a7690', '#a08a88'],
      tiles: ['#b86a5c', '#a05c62', '#7c6c90'],
      shadow: '#3a3454',
      edge: '#c0acb0',
      ground: '#5c546c',
      sidewalk: '#84788c',
      road: '#48445c',
      marking: '#b8aca8',
      garden: '#6c8460',
      tree: '#4c6850',
      foliage: ['#34483c', '#4c6a4c', '#6c8a58', '#94a868'],
    },
  },
  sunset: {
    bands: ['#4a2a6a', '#7a2e6e', '#b0306a', '#d83a54', '#ee4a3e', '#f86a32', '#fa8a30', '#fca838'],
    clouds: ['#7a2a5a', '#ffb070'],
    sunY: 80,
    farBuildings: '#5a2a4e',
    nearBuildings: '#22162e',
    district: {
      walls: ['#6c3c58', '#844648', '#503c64', '#925650', '#5c3450'],
      roofs: ['#5a3450', '#4c3050', '#6c4050'],
      tiles: ['#8c3840', '#742e44', '#54305a'],
      shadow: '#1e1230',
      edge: '#94586a',
      ground: '#34203c',
      sidewalk: '#54344e',
      road: '#261a32',
      marking: '#8c5c64',
      garden: '#4a4a40',
      tree: '#343c36',
      foliage: ['#1e1c2c', '#343634', '#4e4c3c', '#7c5c44'],
    },
  },
  dusk: {
    bands: ['#100c28', '#1a1236', '#2a1640', '#40184a', '#5a1c4e', '#7a2250', '#9a2c4e', '#b83c4a'],
    clouds: ['#2a1438', '#c04a5a'],
    sunY: 140,
    farBuildings: '#2a1a3a',
    nearBuildings: '#0e0a18',
    district: {
      walls: ['#2a2240', '#34243c', '#20203e', '#382c40', '#261e38'],
      roofs: ['#241e3c', '#1e1932', '#2c2542'],
      tiles: ['#3c2036', '#301c34', '#28203e'],
      shadow: '#0a0814',
      edge: '#40365a',
      ground: '#141020',
      sidewalk: '#241e34',
      road: '#0e0c18',
      marking: '#3c3450',
      garden: '#16262a',
      tree: '#142226',
      foliage: ['#0a0e16', '#12201f', '#1a2c2a', '#223634'],
    },
  },
};
export type CitySkyName = keyof typeof citySkies;

/** The sun over the skyline: its center across, radius, color and the glow round it. */
export const citySun = {
  x: 250,
  radius: 9,
  color: '#fff4d0',
  glow: '#ffd080',
  glowRadius: 30,
  glowAlpha: 0.45,
  glowLevels: 4,
};

/** Cloud streaks: long thin ellipses, centers and half-axes. */
export const cityClouds = [
  { x: 90, y: 20, radiusX: 70, radiusY: 3 },
  { x: 200, y: 34, radiusX: 46, radiusY: 2 },
  { x: 420, y: 14, radiusX: 90, radiusY: 4 },
  { x: 560, y: 40, radiusX: 60, radiusY: 2 },
  { x: 330, y: 52, radiusX: 40, radiusY: 2 },
  // Seen only in a window larger than the screen.
  { x: -110, y: 30, radiusX: 56, radiusY: 2 },
  { x: -60, y: -18, radiusX: 80, radiusY: 3 },
  { x: 250, y: -32, radiusX: 110, radiusY: 4 },
  { x: 600, y: -22, radiusX: 70, radiusY: 3 },
  { x: 760, y: 24, radiusX: 64, radiusY: 3 },
];

/**
 * The skyline: rows of towers far and near, widths and tops, pixels, reaching down to the bottom
 * of the frame, so they show beside the roof as well; the near towers' windows,
 * a grid of `windowStep`, `windowChance` of them lit by dusk, each lighting up at its own moment.
 * The skyline is `margin` wider than the frame on each side. The tall spire stands at `spire.x`,
 * its crown lit red, a beacon blinking on its mast.
 */
export const skyline = {
  far: { minWidth: 10, maxWidth: 24, minTop: 28, maxTop: 60 },
  near: { minWidth: 14, maxWidth: 30, minTop: 20, maxTop: 66 },
  windowStep: 3,
  windowChance: 0.45,
  /** Windows light up in this many groups, one after another. */
  windowGroups: 16,
  windowColors: litWindowColors,
  spire: {
    x: 300,
    width: 16,
    top: 6,
    setbackStep: 6,
    setbacks: 3,
    crown: '#ff4048',
    mastHeight: 6,
  },
  beacon: { color: '#ff3030', period: 1.4, onShare: 0.4 },
  /** The skyline moves by this share of the camera pan. */
  parallax: 0.12,
  margin: 40,
};

/**
 * The district below the roof, meters unless stated otherwise: the ground is at `ground`, under the
 * court's floor. Avenues run along the court, the first ones just past the roof's edges, with
 * `lot.count` lots between two of them; rows of houses go from `row.far` toward the camera.
 * Lights come on as the skyline's windows do: at `litShare` of them.
 */
export const cityDistrict = {
  /** No roof is above this on screen, pixels: the far houses are low, the skyline shows over them. */
  highestRoof: 68,
  ground: -150,
  /** `first` is how far from the court's middle the nearest avenues are; the road lies between sidewalks. */
  avenue: { first: 120, width: 32, roadWidth: 23, dash: 5 },
  /** Under the roof there are only low houses: tall ones would hide the avenue past its edge. */
  lot: { count: 3, width: 26, gap: 3, minHeight: 9, maxHeight: 52, underRoof: 4 },
  row: { far: -440, near: -60, step: 36, depth: 25 },
  /** The farthest houses take this much of the near skyline's color. */
  haze: 0.6,
  /** Houses lower than this are of the `low` kinds, the others of the `tall` ones. */
  tallFrom: 17,
  parkChance: 0.1,
  /** Trees on the sidewalks and in the parks; the radius in pixels. */
  tree: { step: 12, inset: 2.5, height: 4, minRadius: 3, maxRadius: 5, perPark: 16 },
  /** Walls turn darker toward the right: how much of the shadow's color they take. */
  wallShade: { front: 0.28, turn: 0.26 },
  /** Unlit windows take this much more of it than their wall. */
  glassShade: 0.22,
  /** Windows, pixels. */
  window: { stepX: 4, stepY: 4, width: 2, chance: 0.4, colors: litWindowColors },
  /** Neon along the top of a front: its share of the front's width; its height, pixels. */
  sign: {
    chance: 0.16,
    widthShare: 0.6,
    height: 3,
    colors: ['#ff4a8a', '#40d8e8', '#b070ff'],
    litShare: 0.3,
  },
  /** The light of a street lamp on the ground: `width` in pixels. */
  lamp: { step: 12, offset: 12.5, width: 4, color: '#e0a060', litShare: 0.2 },
  antenna: { minHouse: 34, height: 10 },
  /** `stagger`: how much later each next beacon blinks, s. */
  beacon: { color: '#ff3030', period: 1.8, onShare: 0.4, stagger: 0.67 },
};

/** The cars on the avenues, meters and m/s: a little larger than life, to be seen. */
export const districtCars = {
  /** Lanes by how far they are from the middle of the avenue, on each side of it. */
  lanes: [
    { offset: 3, speed: 15 },
    { offset: 8, speed: 11 },
  ],
  /** One car every `gap` m, moved along by up to `jitter` of it. */
  gap: 42,
  jitter: 0.6,
  car: { width: 3, length: 6.5, height: 1.2, cabinHeight: 1, cabinFrom: 0.25, cabinTo: 0.75 },
  bus: { width: 3.4, length: 14, height: 3.6 },
  busChance: 0.08,
  colors: ['#d0c8cc', '#d0a048', '#a85054', '#5470a0', '#383850', '#9498ac'],
  busColor: '#a85450',
  glass: '#28283c',
  /** How much of the shadow's color the sides take, and the whole car once all the windows are lit. */
  sideShade: 0.4,
  nightShade: 0.7,
  headlight: '#fff0c0',
  beam: '#3a3238',
  beamLength: 5,
  tailLight: '#ff4038',
  litShare: 0.2,
};

export const HouseShape = { Box: 'box', Octagon: 'octagon', Round: 'round' } as const;
export type HouseShape = (typeof HouseShape)[keyof typeof HouseShape];

/**
 * A part of a house, a prism: its center and size in shares of the lot, `x` away from the court
 * and `y` toward the camera; its bottom and top in shares of the house's height. The top is
 * `taperX` and `taperY` of the bottom's size, if given: a pitched roof or a spire.
 */
export type HousePart = {
  shape: HouseShape;
  x: number;
  y: number;
  width: number;
  depth: number;
  from: number;
  to: number;
  taperX?: number;
  taperY?: number;
};
const whole = { shape: HouseShape.Box, x: 0, y: 0, width: 1, depth: 1 } as const;
const cottages = [
  { x: 0.26, y: -0.27, width: 0.42, depth: 0.4 },
  { x: -0.26, y: -0.27, width: 0.42, depth: 0.4 },
  { x: 0.26, y: 0.27, width: 0.42, depth: 0.4 },
  { x: -0.26, y: 0.27, width: 0.42, depth: 0.4 },
].flatMap((place): HousePart[] => [
  { ...place, shape: HouseShape.Box, from: 0, to: 0.55 },
  { ...place, shape: HouseShape.Box, from: 0.55, to: 1, taperX: 0.5, taperY: 0.04 },
]);
const hall: HousePart[] = [
  { ...whole, depth: 0.7, from: 0, to: 0.6 },
  { ...whole, depth: 0.76, from: 0.6, to: 1, taperX: 0.8, taperY: 0.04 },
];
const courtyard: HousePart[] = [
  { ...whole, y: -0.36, depth: 0.28, from: 0, to: 1 },
  { ...whole, x: 0.36, y: 0.14, width: 0.28, depth: 0.72, from: 0, to: 1 },
  { ...whole, x: -0.36, y: 0.14, width: 0.28, depth: 0.72, from: 0, to: 0.8 },
];
const stepped: HousePart[] = [
  { ...whole, from: 0, to: 0.5 },
  { ...whole, width: 0.76, depth: 0.76, from: 0.5, to: 0.8 },
  { ...whole, width: 0.5, depth: 0.5, from: 0.8, to: 1 },
];
const spireTop = { shape: HouseShape.Octagon, taperX: 0.06, taperY: 0.06 } as const;
const spireHouse: HousePart[] = [
  { ...whole, width: 0.9, depth: 0.9, from: 0, to: 0.45 },
  { ...whole, shape: HouseShape.Octagon, width: 0.66, depth: 0.66, from: 0.45, to: 0.78 },
  { ...whole, ...spireTop, width: 0.5, depth: 0.5, from: 0.78, to: 1 },
];
const roundTower: HousePart[] = [
  { ...whole, from: 0, to: 0.16 },
  { ...whole, shape: HouseShape.Round, width: 0.82, depth: 0.82, from: 0.16, to: 0.92 },
  { ...whole, shape: HouseShape.Round, width: 0.56, depth: 0.56, from: 0.92, to: 1 },
];
const octagonTower: HousePart[] = [
  { ...whole, shape: HouseShape.Octagon, from: 0, to: 0.88 },
  { ...whole, shape: HouseShape.Octagon, width: 0.66, depth: 0.66, from: 0.88, to: 1 },
];
const twinTowers: HousePart[] = [
  { ...whole, from: 0, to: 0.2 },
  { ...whole, x: 0.27, width: 0.36, depth: 0.7, from: 0.2, to: 1 },
  { ...whole, x: -0.27, width: 0.36, depth: 0.7, from: 0.2, to: 0.75 },
];
const cornerHouse: HousePart[] = [
  { ...whole, y: -0.28, depth: 0.44, from: 0, to: 1 },
  { ...whole, x: 0.28, y: 0.22, width: 0.44, depth: 0.56, from: 0, to: 0.7 },
];
/** In every house the parts behind come first, then those farther from the court. */
export const districtHouses = {
  low: [cottages, hall, courtyard, cottages],
  tall: [stepped, spireHouse, roundTower, octagonTower, twinTowers, cornerHouse],
};

/**
 * A piece of what is on a roof: an area of it, from and to by the shares across the roof and toward
 * the camera; or an ellipse or a box, pixels from the place `across` and `along` the roof.
 */
type RoofPiece = { color: 'shadow' | 'sidewalk' | 'edge' | 'garden' | 'tree' } & (
  | { fromX: number; fromY: number; toX: number; toY: number }
  | { across: number; along: number; y: number; radiusX: number; radiusY: number }
  | { across: number; along: number; x: number; y: number; width: number; height: number }
);
const stairwell: RoofPiece[] = [
  { color: 'shadow', fromX: 0.1, fromY: 0.12, toX: 0.4, toY: 0.5 },
  { color: 'edge', fromX: 0.1, fromY: 0.05, toX: 0.4, toY: 0.4 },
];
const tankPlace = { across: 0.7, along: 0.55 };
const waterTank: RoofPiece[] = [
  { color: 'shadow', ...tankPlace, x: -4, y: -1, width: 1, height: 4 },
  { color: 'shadow', ...tankPlace, x: 4, y: -1, width: 1, height: 4 },
  { color: 'sidewalk', ...tankPlace, x: -4, y: -8, width: 9, height: 8 },
  { color: 'edge', ...tankPlace, x: -4, y: -8, width: 3, height: 8 },
  { color: 'edge', ...tankPlace, y: -8, radiusX: 4, radiusY: 1 },
];
const vents: RoofPiece[] = [{ across: 0.2 }, { across: 0.45 }, { across: 0.7 }].flatMap(
  ({ across }): RoofPiece[] => [
    { color: 'shadow', across, along: 0.5, x: 0, y: -3, width: 7, height: 5 },
    { color: 'edge', across, along: 0.5, x: 0, y: -4, width: 7, height: 2 },
  ],
);
const gardenTree = { color: 'tree', y: -1, radiusX: 3, radiusY: 2 } as const;
const garden: RoofPiece[] = [
  { color: 'garden', fromX: 0.12, fromY: 0.15, toX: 0.88, toY: 0.85 },
  { color: 'edge', fromX: 0.45, fromY: 0.15, toX: 0.55, toY: 0.85 },
  { ...gardenTree, across: 0.2, along: 0.35 },
  { ...gardenTree, across: 0.34, along: 0.6 },
  { ...gardenTree, across: 0.66, along: 0.4 },
  { ...gardenTree, across: 0.8, along: 0.65 },
];
const padPlace = { across: 0.5, along: 0.5 };
const helipad: RoofPiece[] = [
  { color: 'edge', ...padPlace, y: 0, radiusX: 15, radiusY: 7 },
  { color: 'shadow', ...padPlace, y: 0, radiusX: 13, radiusY: 6 },
  { color: 'edge', ...padPlace, x: -4, y: -2, width: 2, height: 5 },
  { color: 'edge', ...padPlace, x: 3, y: -2, width: 2, height: 5 },
  { color: 'edge', ...padPlace, x: -2, y: 0, width: 5, height: 1 },
];
/** Those listed twice are twice as common. */
export const districtRoofTops = [
  stairwell,
  stairwell,
  waterTank,
  waterTank,
  vents,
  vents,
  garden,
  helipad,
];

/**
 * The evening over the match: the golden hour turns to sunset, then to dusk, which lasts, and the
 * next evening fades in. `windows` is the share of the skyline's windows lit, 0..1.
 */
export const cityLight: LightCycle<LightKeyframe & { sky: CitySkyName; windows: number }> = {
  period: 180,
  keyframes: [
    {
      at: 0,
      sky: 'golden',
      windows: 0,
      tint: '#fff0e4',
      sun: { right: 1.4, down: 0.15, alpha: 0.32 },
      floodlights: 0,
    },
    {
      at: 0.3,
      sky: 'sunset',
      windows: 0.35,
      tint: '#f0b0c0',
      sun: { right: 1.8, down: 0.15, alpha: 0.25 },
      floodlights: 0.5,
    },
    {
      at: 0.6,
      sky: 'dusk',
      windows: 1,
      tint: '#4c4c80',
      sun: { right: 1.8, down: 0.15, alpha: 0 },
      floodlights: 1,
    },
    {
      at: 0.9,
      sky: 'dusk',
      windows: 1,
      tint: '#4c4c80',
      sun: { right: 1.8, down: 0.15, alpha: 0 },
      floodlights: 1,
    },
    {
      at: 1,
      sky: 'golden',
      windows: 0,
      tint: '#fff0e4',
      sun: { right: 1.4, down: 0.15, alpha: 0.32 },
      floodlights: 0,
    },
  ],
};
