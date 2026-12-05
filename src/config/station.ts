// The space station: a court on the deck of a station in open space, a ringed planet beyond.
// Screen pixels unless stated otherwise.
import type { LightCycle } from './render.js';

export const stationColors = {
  /** Deep space from the top, in bands dithered into each other. */
  space: ['#010207', '#02040b', '#03060f', '#040814', '#050a19', '#060c1e', '#080f24', '#0a122a'],
  stars: ['#ffffff', '#cfe0ff', '#a8c8ff', '#fff0c8'],

  /** The station's hull far behind the court and nearer to it: body, lit top edge. */
  farHull: '#12161f',
  farHullEdge: '#2a3142',
  nearHull: '#1c212c',
  nearHullEdge: '#3c4558',
  windows: ['#4aa8ff', '#8ad4ff', '#ffb040'],
  beacon: '#ff3a30',

  /** Gunmetal deck plates, their seams and the bolts at their corners. */
  deck: '#2a2f3a',
  deckPlate: '#333946',
  deckSeam: '#181b23',
  deckBolt: '#56607a',
  pad: '#20242d',
  padSeam: '#15181f',
  hazard: ['#f2b820', '#14121a'],
  guideLight: '#4ab0ff',
  rail: '#5c667c',

  truss: '#343b4a',
  trussLight: '#626c84',
  dish: ['#3c4456', '#626c84', '#9aa4bc'],

  crate: '#2c313c',
  crateTop: '#454e60',
  crateShade: '#1c2028',
  statusLights: ['#4ab0ff', '#ff4a3a', '#ffb040'],

  /** The stands are gunmetal here. */
  standMain: '#4a5262',
  standLight: '#7a8498',
  standDark: '#323846',
  standShadow: '#1e222c',
  standEnd: '#282e3a',
};

/** The station's light never changes: lamps always on, the far sun casting faint shadows. */
const stationKeyframe = {
  tint: '#9caae0',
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
  x: 470,
  y: 40,
  radius: 58,
  drift: { x: 20, y: 5, period: 150 },
  rotationPeriod: 40,
  lightPeriod: 240,
  lightAngle: 2.4,
  /**
   * How many times a second the planet is shaded anew: its bands and its light move under
   * 3 pixels a second, so in between it is drawn as last shaded.
   */
  shadeFps: 10,
  /** Height of the sun above the planet's equator: a share of the direction toward it. */
  lightTilt: -0.35,
  bands: ['#a8683c', '#7a4026', '#b47a48', '#cc9a62', '#8a4a2c', '#a8643a', '#c08854', '#9a5a34'],
  bandWave: 0.4,
  /** How many waves the band edges make around the planet. */
  bandWaves: 3,
  /** The night side's color; the light rises from `nightLight` there to full in `lightSteps` steps. */
  night: '#0a0608',
  nightLight: 0.1,
  lightSteps: 5,
  /** The thin atmosphere glows on the lit limb: where the disc is this close to its edge. */
  rim: { color: '#ffd8a0', edge: 0.32, minLight: 0.12 },
  /**
   * A wide dusty ring of fine bands; each band shows `density` of its pixels, so the sky and the
   * planet show through the thinner ones.
   */
  ring: {
    radiusX: 140,
    radiusY: 24,
    inner: 0.5,
    bands: [
      { color: '#4a3020', density: 0.3 },
      { color: '#6a4a30', density: 0.5 },
      { color: '#8a6440', density: 0.8 },
      { color: '#5a3c26', density: 0.6 },
      { color: '#a07850', density: 0.9 },
      { color: '#c49868', density: 1 },
      { color: '#7a5636', density: 0.7 },
      { color: '#b08458', density: 0.9 },
      { color: '#d8b080', density: 1 },
      { color: '#8a6440', density: 0.6 },
      { color: '#6a4a30', density: 0.45 },
      { color: '#4a3020', density: 0.25 },
    ],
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
    { x: 160, y: 40, radiusX: 180, radiusY: 44, color: '#1a4aa8', alpha: 0.4 },
    { x: 300, y: 24, radiusX: 60, radiusY: 22, color: '#4ab0ff', alpha: 0.5 },
    { x: 600, y: 70, radiusX: 150, radiusY: 30, color: '#6a3a1c', alpha: 0.35 },
  ],
  levels: 3,
  drift: 10,
  driftPeriod: 90,
  shimmer: 0.25,
  shimmerPeriod: 12,
  parallax: 0.08,
};

/**
 * Rocks drifting across the sky, lit from the top left: each a few lumps around `radius`, the
 * palette shadow, middle, light, highlight; they move at `speed` pixels/s and by `parallax` of
 * the camera pan.
 */
export const asteroids = {
  rocks: [
    { x: 60, y: 22, radius: 8, speed: 1.2 },
    { x: 230, y: 12, radius: 4, speed: 2 },
    { x: 330, y: 52, radius: 6, speed: 1.6 },
    { x: 620, y: 14, radius: 10, speed: 0.9 },
    { x: 400, y: 4, radius: 3, speed: 2.4 },
  ],
  lumps: 3,
  palette: ['#22160e', '#4e3622', '#7e5a3c', '#b08a62'],
  parallax: 0.15,
};
