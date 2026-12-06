// The city rooftop: a court on the roof of a tower, the skyline beyond under an evening sky that
// goes from the golden hour to dusk while the windows light up. Screen pixels unless stated otherwise.
import type { LightCycle, LightKeyframe } from './render.js';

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
 * Skies of the evening, not tinted by the light: color bands from the top; cloud streaks, their
 * body and lit underside; the sun, its center height (below the skyline once it sets); the far
 * and near rows of the skyline.
 */
export const citySkies = {
  golden: {
    bands: ['#4a64b0', '#6a74b8', '#9a7ab4', '#c886a8', '#e8969a', '#f4a88c', '#f8bc84', '#fad08a'],
    clouds: ['#b89aa8', '#fff0c8'],
    sunY: 48,
    farBuildings: '#8a7c98',
    nearBuildings: '#4a4466',
  },
  sunset: {
    bands: ['#4a2a6a', '#7a2e6e', '#b0306a', '#d83a54', '#ee4a3e', '#f86a32', '#fa8a30', '#fca838'],
    clouds: ['#7a2a5a', '#ffb070'],
    sunY: 80,
    farBuildings: '#5a2a4e',
    nearBuildings: '#22162e',
  },
  dusk: {
    bands: ['#100c28', '#1a1236', '#2a1640', '#40184a', '#5a1c4e', '#7a2250', '#9a2c4e', '#b83c4a'],
    clouds: ['#2a1438', '#c04a5a'],
    sunY: 140,
    farBuildings: '#2a1a3a',
    nearBuildings: '#0e0a18',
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
];

/**
 * The skyline: rows of towers far and near, widths and tops, pixels, reaching down to the bottom
 * of the screen, so they show beside the roof as well; the near towers' windows,
 * a grid of `windowStep`, `windowChance` of them lit by dusk, each lighting up at its own moment.
 * The tall spire stands at `spire.x` across the skyline (which starts `margin` left of the
 * screen), its crown lit red, a beacon blinking on its mast.
 */
export const skyline = {
  far: { minWidth: 10, maxWidth: 24, minTop: 28, maxTop: 60 },
  near: { minWidth: 14, maxWidth: 30, minTop: 20, maxTop: 66 },
  windowStep: 3,
  windowChance: 0.45,
  /** Windows light up in this many groups, one after another. */
  windowGroups: 16,
  windowColors: ['#ffd870', '#ffc050', '#fff0b0'],
  spire: {
    x: 340,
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
