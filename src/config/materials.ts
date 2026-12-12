// The textures drawn live: ramps of tones from shadow to light, and the lumps of the leaves.

import { palette } from './palette.js';

/** Tones in a material's ramp. */
export const rampTones = 7;
/** How far the Bayer pattern mixes neighboring tones, in tones. */
export const ditherSpread = 0.55;

/**
 * Lumps of leaves: clusters of `cluster` pixels, each tilting the surface by up to `tilt`; the edge
 * is `ragged` of a radius in and out, `teeth` bumps a radian. The darkest side keeps `darkest` of
 * the light, the bottom of a crown loses `shade` of it, and the lit rim is `rim` tones lighter.
 */
export const leaves = {
  cluster: 3,
  tilt: 0.8,
  ragged: 0.3,
  teeth: 2.4,
  darkest: 0.1,
  shade: 0.3,
  rim: 1.3,
};

/**
 * The glass mirrors the sky, stronger up the pane and on the walls seen at a slant;
 * slanting streaks `streaks` pixels wide, one every `streakPeriod`; dust up to `grimeHeight` m.
 * A glint runs along the far wall once in `glint.period` s, crossing it in `glint.time` s.
 */
export const glassLook = {
  sky: palette.gray[9],
  bottomAlpha: 0.02,
  topAlpha: 0.2,
  sideBoost: 1.4,
  streakPeriod: 95,
  streaks: [
    { from: 0, to: 5, alpha: 0.12 },
    { from: 8, to: 10, alpha: 0.08 },
  ],
  streakSlant: 0.8,
  grimeHeight: 0.35,
  grime: palette.gray[4],
  grimeAlpha: 0.22,
  glint: { period: 9, time: 1.4, width: 0.35, lean: 0.8, alpha: 0.2, color: palette.gray[9] },
};

/**
 * Shadows of the walls, as shares of the caster's darkness: through the glass, through the mesh
 * (already dotted), and under the posts and rails.
 */
export const wallShadow = { glass: 0.3, mesh: 0.7, frame: 1 };
