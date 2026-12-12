// The space station: a court on the deck of a station in open space, a ringed planet beyond.
// Screen pixels unless stated otherwise.
import { fullTurn } from '../utils/math.js';
import type { LightCycle } from './render.js';
import { palette } from './palette.js';

export const stationColors = {
  /** Deep space from the top, in bands dithered into each other. */
  space: [
    palette.gray[0],
    palette.gray[0],
    palette.gray[0],
    palette.gray[0],
    palette.gray[0],
    palette.gray[0],
    palette.gray[1],
    palette.gray[1],
  ],
  stars: [palette.gray[9], palette.gray[9], palette.gray[8], palette.gray[9]],

  beacon: palette.red[4],

  /** The stands are gunmetal here. */
  standMain: palette.gray[4],
  standLight: palette.gray[6],
  standDark: palette.blue[1],
  standShadow: palette.gray[2],
  standEnd: palette.gray[3],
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
  bands: [
    palette.brown[2],
    palette.brown[1],
    palette.brown[2],
    palette.brown[3],
    palette.orange[2],
    palette.brown[2],
    palette.brown[3],
    palette.orange[2],
  ],
  bandWave: 0.4,
  /** How many waves the band edges make around the planet. */
  bandWaves: 3,
  /** The night side's color; the light rises from `nightLight` there to full in `lightSteps` steps. */
  night: palette.gray[0],
  nightLight: 0.1,
  lightSteps: 5,
  /** The thin atmosphere glows on the lit limb: where the disc is this close to its edge. */
  rim: { color: palette.brown[5], edge: 0.32, minLight: 0.12 },
  /**
   * A wide dusty ring of fine bands; each band shows `density` of its pixels, so the sky and the
   * planet show through the thinner ones.
   */
  ring: {
    radiusX: 140,
    radiusY: 24,
    inner: 0.5,
    bands: [
      { color: palette.brown[0], density: 0.3 },
      { color: palette.brown[1], density: 0.5 },
      { color: palette.orange[2], density: 0.8 },
      { color: palette.orange[1], density: 0.6 },
      { color: palette.brown[2], density: 0.9 },
      { color: palette.brown[3], density: 1 },
      { color: palette.orange[2], density: 0.7 },
      { color: palette.brown[2], density: 0.9 },
      { color: palette.brown[4], density: 1 },
      { color: palette.orange[2], density: 0.6 },
      { color: palette.brown[1], density: 0.45 },
      { color: palette.brown[0], density: 0.25 },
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
 * Nebulae: soft clouds of color, each an ellipse fading to its edges, broken up by waves
 * `wisps` times larger than the smallest.
 * They drift slowly to and fro by `drift` pixels over `driftPeriod` s and shimmer: their opacity
 * swings by `shimmer` over `shimmerPeriod` s.
 */
export const nebulae = {
  clouds: [
    { x: 160, y: 40, radiusX: 180, radiusY: 44, color: palette.blue[2], alpha: 0.4, wisps: 1 },
    { x: 300, y: 24, radiusX: 60, radiusY: 22, color: palette.blue[4], alpha: 0.5, wisps: 1 },
    { x: 600, y: 70, radiusX: 150, radiusY: 30, color: palette.orange[1], alpha: 0.35, wisps: 1 },
    // Beside the screen and above it: in a wide or a tall window.
    {
      x: -150,
      y: -20,
      radiusX: 190,
      radiusY: 60,
      color: palette.purple[1],
      alpha: 0.42,
      wisps: 2.4,
    },
    { x: -90, y: 18, radiusX: 80, radiusY: 24, color: palette.purple[3], alpha: 0.32, wisps: 2.4 },
    { x: 810, y: -10, radiusX: 180, radiusY: 60, color: palette.blue[2], alpha: 0.42, wisps: 2.4 },
    { x: 320, y: -110, radiusX: 260, radiusY: 50, color: palette.blue[1], alpha: 0.34, wisps: 2.4 },
    { x: -170, y: 250, radiusX: 210, radiusY: 90, color: palette.blue[2], alpha: 0.42, wisps: 2.4 },
    {
      x: 830,
      y: 290,
      radiusX: 220,
      radiusY: 100,
      color: palette.purple[2],
      alpha: 0.42,
      wisps: 2.4,
    },
    { x: -620, y: 0, radiusX: 220, radiusY: 70, color: palette.blue[2], alpha: 0.36, wisps: 2.4 },
    { x: 1270, y: 0, radiusX: 220, radiusY: 70, color: palette.purple[2], alpha: 0.36, wisps: 2.4 },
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
    // Below the deck's far edge: beside the station and under it.
    { x: -60, y: 232, radius: 9, speed: 1.4 },
    { x: 700, y: 208, radius: 5, speed: 2 },
    { x: -130, y: 330, radius: 5, speed: 1.8 },
    { x: 760, y: 322, radius: 12, speed: 0.8 },
    { x: 240, y: 490, radius: 8, speed: 1.2 },
  ],
  /** A rock is repeated across the sky this far apart, however wide the frame is. */
  span: 800,
  lumps: 3,
  palette: [palette.red[0], palette.brown[0], palette.orange[2], palette.brown[3]],
  parallax: 0.15,
};

/** A small cratered moon far from the planet; the craters are placed from its center. */
export const moon = {
  x: -88,
  y: 2,
  radius: 17,
  light: { x: -0.55, y: -0.5, toward: 0.6 },
  craters: [
    { x: -6, y: -5, radius: 4 },
    { x: 4, y: -9, radius: 3 },
    { x: 3, y: 3, radius: 5 },
    { x: -9, y: 5, radius: 3 },
    { x: 10, y: -2, radius: 2 },
  ],
  craterDepth: 0.2,
  palette: [palette.gray[1], palette.gray[3], palette.blue[2], palette.gray[6], palette.gray[7]],
  parallax: 0.1,
};

/** A ship passing far away, one every `span` pixels. */
export const spaceship = {
  x: -400,
  y: -36,
  speed: 14,
  span: 1300,
  rows: ['.a.......', '.bba.....', 'bbbbcbba.', '.ddddddbb', '..d..dd..'],
  palette: { a: palette.gray[6], b: palette.gray[5], c: palette.blue[5], d: palette.gray[4] },
  trail: { length: 18, row: 2, color: palette.blue[4], alpha: 0.8 },
  blinkFps: 1.5,
  parallax: 0.15,
};

/**
 * The station's lamps are always on, only the shadows of the planet's star move: they turn once
 * with it, falling away from the side it shines from, up to `reach` of a height to a side.
 */
const starShadows = { reach: 1.2, down: 0.2, alpha: 0.32, keyframes: 48 };
export const stationLight: LightCycle = {
  period: planet.lightPeriod,
  keyframes: Array.from({ length: starShadows.keyframes + 1 }, (_, index) => {
    const at = index / starShadows.keyframes;
    const angle = planet.lightAngle + fullTurn * at;
    const { reach, down, alpha } = starShadows;
    const sun = { right: -reach * Math.cos(angle), down, alpha };
    return { at, tint: '#9caae0', sun, floodlights: 0.85 };
  }),
};
