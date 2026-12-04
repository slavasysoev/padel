// The space station: a court on the deck of a station in open space, a ringed planet beyond.
// Screen pixels unless stated otherwise.
import type { LightCycle } from './render.js';

export const stationColors = {
  /** Deep space from the top, in bands dithered into each other. */
  space: ['#04030c', '#06061a', '#0a0a24', '#0e0c2e', '#130f36', '#18123c', '#1c1642', '#221a4a'],
  stars: ['#ffffff', '#cfe0ff', '#fff0c8', '#ffd0e8'],

  /** The station's hull far behind the court and nearer to it: body, lit top edge. */
  farHull: '#1e2238',
  farHullEdge: '#343c5e',
  nearHull: '#2e3452',
  nearHullEdge: '#4e5882',
  windows: ['#ffd870', '#7ce8ff', '#a8f0d0'],
  beacon: '#ff4048',

  deck: '#454b62',
  deckPlate: '#4e556e',
  deckSeam: '#363b50',
  pad: '#353a50',
  padSeam: '#2c3044',
  hazard: ['#f2c230', '#1d1828'],
  guideLight: '#6ef0ff',
  rail: '#8a94b4',

  truss: '#4e5874',
  trussLight: '#8a94b0',
  dish: ['#6a7490', '#a8b2cc', '#d8e0f0'],

  crate: '#4a5068',
  crateTop: '#6c7492',
  crateShade: '#363b50',
  statusLights: ['#5af078', '#ff5050', '#6ef0ff'],

  /** The stands are metal here. */
  standMain: '#6a7488',
  standLight: '#9aa4bc',
  standDark: '#454d62',
  standShadow: '#2c3242',
  standEnd: '#3a4154',
};

/** The station's light never changes: lamps always on, the far sun casting faint shadows. */
const stationKeyframe = {
  tint: '#a8b0dc',
  sun: { right: 0.9, down: 0.2, alpha: 0.22 },
  floodlights: 0.85,
};
export const stationLight: LightCycle = {
  period: 60,
  keyframes: [
    { at: 0, ...stationKeyframe },
    { at: 1, ...stationKeyframe },
  ],
};

/**
 * The gas giant: its center and radius; it drifts around the center by `drift` over its period,
 * s, and turns once in `rotationPeriod` s. Its sun circles it once in `lightPeriod` s, so the lit
 * side slowly moves round, starting from `lightAngle` radians (0 — from the right). The cloud
 * bands are `bands` colors from pole to pole, their edges waving by `bandWave` of a band.
 * The ring is an ellipse between `ring.inner` and `ring.outer` shares of its half-axes.
 */
export const planet = {
  x: 176,
  y: 34,
  radius: 46,
  drift: { x: 26, y: 6, period: 150 },
  rotationPeriod: 40,
  lightPeriod: 240,
  lightAngle: 2.4,
  /** Height of the sun above the planet's equator: a share of the direction toward it. */
  lightTilt: -0.35,
  bands: ['#e8c898', '#c07850', '#d8a070', '#f0d8b0', '#a05a48', '#d89060', '#e8c898'],
  bandWave: 0.4,
  /** How many waves the band edges make around the planet. */
  bandWaves: 3,
  /** The night side's color; the light rises from `nightLight` there to full in `lightSteps` steps. */
  night: '#120a16',
  nightLight: 0.12,
  lightSteps: 4,
  ring: {
    radiusX: 84,
    radiusY: 12,
    inner: 0.66,
    colors: ['#b8a080', '#d8c8a8', '#8a7458', '#e8dcc0', '#c8b490'],
  },
  /** The planet and the ring move by this share of the camera pan: they are far away. */
  parallax: 0.1,
};

/** Stars twinkle: brightness waves at their own pace; those dimmer than `visible` are not drawn. */
export const spaceStars = {
  count: 170,
  depth: 110,
  minSpeed: 0.6,
  maxSpeed: 2.2,
  visible: 0.3,
  /** Every this many stars is a big one: a small cross while bright enough. */
  bigEvery: 11,
  bigBright: 0.75,
  parallax: 0.05,
};

/**
 * Nebulae: soft clouds of color, each an ellipse fading to its edges, broken up by waves.
 * They drift slowly to and fro by `drift` pixels over `driftPeriod` s and shimmer: their opacity
 * swings by `shimmer` over `shimmerPeriod` s.
 */
export const nebulae = {
  clouds: [
    { x: 420, y: 36, radiusX: 190, radiusY: 46, color: '#a04aa8', alpha: 0.5 },
    { x: 600, y: 70, radiusX: 120, radiusY: 34, color: '#2a9cb8', alpha: 0.45 },
    { x: 40, y: 64, radiusX: 110, radiusY: 30, color: '#5a4ad0', alpha: 0.4 },
  ],
  levels: 3,
  drift: 10,
  driftPeriod: 90,
  shimmer: 0.25,
  shimmerPeriod: 12,
  parallax: 0.08,
};
