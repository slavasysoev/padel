// The textures of the detailed venues: ramps of tones from shadow to light, and how far the grain,
// the patches and the wear move a pixel along its ramp, in tones.

/** Tones in a material's ramp. */
export const rampTones = 7;
/** How far the Bayer pattern mixes neighboring tones, in tones. */
export const ditherSpread = 0.55;

/**
 * The court's turf: grain over pairs of pixels, patches `patchSize` m across, specks of sand, and
 * the wear where the players stand: ovals around `wearSpots`, meters.
 */
export const courtTurf = {
  grain: 0.6,
  patches: 1,
  patchSize: 2,
  wear: 0.35,
  wearSpots: [
    { x: 5, y: 1.3 },
    { x: 5, y: 18.7 },
  ],
  wearRadius: { x: 2.5, y: 1.1 },
  sand: '#8ea3bd',
  sandShare: 0.006,
  wornSandShare: 0.025,
};

/**
 * A mown lawn: stripes `stripeWidth` m wide, patches `patchSize` m across, and blades two pixels
 * tall, a share of them lit and a share in shadow.
 */
export const lawn = {
  stripeWidth: 2.4,
  stripe: 0.4,
  patches: 1.1,
  patchSize: 2.5,
  litShare: 0.12,
  shadedShare: 0.08,
};

/** Paving slabs `slabSize` m square, each a shade of its own. */
export const slabs = { slabSize: 0.55, joint: 0.9, shade: 0.6, grain: 0.5 };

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

/** The air before what stands far: the share of the sky's color in the far trees and in the hills. */
export const haze = { farTrees: 0.3, hills: 0.2, hedge: 0.08 };

/** Hills seen far off: patches `patchSize` pixels across, a lit crest, paler toward their foot. */
export const hillside = { patches: 1.2, patchSize: 7, crest: 1.5, fade: 0.012 };

/**
 * The detailed glass: it mirrors the sky, stronger up the pane and on the walls seen at a slant;
 * slanting streaks `streaks` pixels wide, one every `streakPeriod`; dust up to `grimeHeight` m.
 * A glint runs along the far wall once in `glint.period` s, crossing it in `glint.time` s.
 */
export const glassLook = {
  sky: '#d6ecff',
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
  grime: '#464c46',
  grimeAlpha: 0.22,
  glint: { period: 9, time: 1.4, width: 0.35, lean: 0.8, alpha: 0.2, color: '#ffffff' },
};

/**
 * Shadows of the walls, as shares of the caster's darkness: through the glass, through the mesh
 * (already dotted), and under the posts and rails.
 */
export const wallShadow = { glass: 0.3, mesh: 0.7, frame: 1 };
