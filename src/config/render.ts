/** Internal resolution (16:9); scaled up on screen by an integer factor. */
export const screenWidth = 640;
export const screenHeight = 360;

/**
 * Perspective camera behind the near back wall, looking along the court.
 * A point at depth `distance` from the camera is drawn at
 * horizon + focalLength * (height - z) / distance.
 */
export const camera = {
  /** From the camera to the near back line, meters. */
  distance: 30,
  focalLength: 1020,
  /** Camera height above the floor, meters. */
  height: 18.4,
  /** Screen y of the near back line. */
  nearBaselineY: 345,
};

/** Player sprites are scaled by depth, within these limits (rounded to steps of 0.1). */
export const playerScale = { min: 0.7, max: 1, boost: 1.05 };
/** Frames a second of the walk cycle. */
export const walkAnimationFps = 14;
/** A ball this far behind a player, m, turns them to the back glass to follow it. */
export const turnToGlassDistance = 0.5;

/**
 * Hops of the body: the smash jump, over the swing; the split step, a hop as the opponent hits;
 * and the winners' jumps of joy, one after another. Height at the top, sprite units at scale 1;
 * the duration of one hop, s. Squash and stretch of the body, shares of its height: squashed at
 * the takeoff and the landing, within `squashWindow` of the hop from either end; stretched in
 * between.
 */
export const hops = {
  smash: { height: 9, squash: 0.18, stretch: 0.15 },
  splitStep: { duration: 0.2, height: 3, squash: 0.1, stretch: 0.06 },
  cheer: { duration: 0.35, height: 5, squash: 0.12, stretch: 0.08 },
  squashWindow: 0.15,
};

/** The shadow color, shared by its transparent and solid forms. */
const shadowRgb = '16,30,48';

export const colors = {
  outline: '#1d1828',

  sky: ['#3a86da', '#4592e0', '#529ee6', '#62aaeb', '#76b7ef', '#8cc4f2', '#a4d1f4', '#bcdff6'],
  /** Foliage-style palettes: shadow, middle, light, highlight. */
  cloud: ['#a9c2e2', '#d2e3f4', '#f2f8fd', '#ffffff'],
  farTrees: ['#2c5e4e', '#3d7556', '#56905e', '#78ad6c'],
  tree: ['#1f4f36', '#2f7443', '#4a9a4c', '#86c75e'],
  hedge: ['#244f33', '#336c3b', '#4b8f44', '#74b85a'],
  bark: ['#3e2719', '#5b3a29', '#7a4e34'],
  flowers: ['#f07aa8', '#fff4c0', '#f2c230'],
  flowerGlint: '#ffffff',

  farHills: '#93bfd0',
  farHillsSpeckle: '#86b3c6',
  nearHills: '#6aa58a',
  nearHillsSpeckle: '#5e9880',
  grass: '#4fa84a',
  grassDark: '#3f923f',
  grassLight: '#68bd56',
  grassTuft: '#8ed46a',
  paving: '#d3cab5',
  pavingSpeckle: '#c1b79f',
  pavingJoint: '#b8ad94',

  court: '#2f78c4',
  courtBand: '#2c71bb',
  courtSpeckle: '#3786d2',
  lines: '#f2f6fa',
  glass: 'rgba(200,232,250,0.16)',
  glassGlare: 'rgba(255,255,255,0.22)',
  wallFrame: '#2b3245',
  wallFrameLight: '#66718c',
  lampUnlit: '#c8ccd4',
  nearWallFrame: 'rgba(220,240,255,0.25)',
  nearWallBase: 'rgba(43,50,69,0.7)',

  wood: '#b07a4a',
  woodLight: '#d39c64',
  woodDark: '#6b4a35',
  woodShadow: '#4a3022',
  woodEnd: '#5a3e2c',

  crowdShirts: [
    '#e0483d',
    '#3d7be0',
    '#f2c230',
    '#f2f2f2',
    '#40d0a0',
    '#b070e0',
    '#f08a50',
    '#e86aa0',
  ],
  crowdSkin: ['#f0c090', '#c88a58', '#8a5a38', '#f4d0a8'],
  crowdHair: ['#2a1a10', '#5a3a20', '#c8a060', '#1a1a1a', '#a0a0a0'],
  crowdShirtShade: 'rgba(0,0,0,0.22)',
  chairFrame: '#c9ced8',
  chairRung: '#9aa0b0',
  chairSeat: '#e8ebf0',
  umpireShirt: '#2a3a5a',
  umpireSkin: '#f0c090',
  umpireHair: '#3a2a20',
  bags: [
    { main: '#e0483d', shade: '#9c2a24' },
    { main: '#3d7be0', shade: '#24509c' },
  ],
  bagGlint: 'rgba(255,255,255,0.35)',

  netFill: 'rgba(10,14,24,0.30)',
  netMesh: 'rgba(10,14,24,0.7)',
  netTape: '#ffffff',
  netTapeShade: '#c8ccd4',
  netPost: '#5a6478',

  ball: '#e4f542',
  ballShade: '#9fb81e',
  ballGlint: '#ffffff',
  shadow: `rgba(${shadowRgb},0.35)`,
  /** The shadow color without the transparency, for shadows drawn at their caster's alpha. */
  shadowSolid: `rgb(${shadowRgb})`,
  landingMark: 'rgba(255,240,120,0.7)',
  serveAim: 'rgba(255,255,255,0.75)',
  chargeHint: '#5fd35f',
  racketFrame: '#2b2633',
  racketGrip: '#e6e6e6',
  racketStringsLight: '#f8f0c8',
  eyes: '#1a1a1a',

  panelBackground: '#202640',
  panelBorder: '#c9a45c',
  scoreBackground: '#1b2440',
  scoreBorder: '#343c62',
  menuOverlay: 'rgba(5,8,15,0.62)',
  gameOverOverlay: 'rgba(5,8,15,0.55)',
  textShadow: 'rgba(0,0,0,0.7)',
  replayBars: '#000000',
  replayDot: '#e0303a',

  accent: '#f2c230',
  white: '#ffffff',
  text: '#d0d8e8',
  textSoft: '#9fb6d6',
  textDim: '#7f8fa8',
  warning: '#ff9a6a',
  team: ['#6aa8ff', '#ff7a6a'],
  teamDark: ['#24509c', '#9c2a24'],
  /** Markers above human players: player 1 and player 2. */
  humanMarker: ['#f2c230', '#7cf0a0'],
};

/** Ball height threshold above which the shadow is smaller. */
export const ballShadowHighZ = 2;
/** The near (bigger) ball sprite is used from this depth scale on. */
export const bigBallDepthScale = 0.8;
export const bounceMarkAlpha = 0.5;
/** Bounce mark fade speed, 1/s. */
export const bounceMarkFadeRate = 0.7;

/** How long the on-screen banners stay, s. */
export const bannerDuration = { matchStart: 1.6, gameWon: 1.8 };

/**
 * A spray of particles: how many, launch speed (m/s, in any horizontal direction),
 * upward speed (m/s), gravity (m/s²), lifetime (s) and colors to pick from.
 */
export type Burst = {
  count: number;
  speed: number;
  rise: number;
  gravity: number;
  lifetime: number;
  colors: readonly string[];
};

export const effects = {
  /** Sparks off the racket. */
  hit: {
    count: 5,
    speed: 3,
    rise: 2,
    gravity: 12,
    lifetime: 0.22,
    colors: ['#ffffff', '#fff4a0', '#f2c230'],
  },
  smash: {
    count: 12,
    speed: 5,
    rise: 3,
    gravity: 12,
    lifetime: 0.35,
    colors: ['#ffffff', '#fff4a0', '#f2c230', '#ff9a6a'],
  },
  /** Glints off the glass; they also fly away from the wall into the court. */
  wall: {
    count: 8,
    speed: 1.5,
    rise: 1.5,
    gravity: 8,
    lifetime: 0.45,
    colors: ['#ffffff', '#dff4ff', '#a8dcf6'],
  },
  /** Speed of the glints away from the glass, m/s. */
  wallPush: 2.5,
  /** Dust of a bounce, a step and a landing. */
  floor: {
    count: 4,
    speed: 0.8,
    rise: 0.8,
    gravity: 1,
    lifetime: 0.4,
    colors: ['rgba(230,240,255,0.7)', 'rgba(200,220,240,0.6)'],
  },
  step: {
    count: 2,
    speed: 0.5,
    rise: 0.4,
    gravity: 0.5,
    lifetime: 0.3,
    colors: ['rgba(230,240,255,0.5)'],
  },
  landing: {
    count: 7,
    speed: 1.2,
    rise: 0.5,
    gravity: 0.5,
    lifetime: 0.45,
    colors: ['rgba(230,240,255,0.7)', 'rgba(200,220,240,0.6)'],
  },
  /** Particles nearer than this depth scale are 2×2 pixels. */
  bigParticleDepthScale: 0.8,
  /** How far back in time the ball's trail reaches, s; and its opacity at the ball. */
  trailDuration: 0.08,
  trailAlpha: 0.6,
};

/**
 * A light casting shadows on the floor: for each pixel of height above the floor the shadow
 * falls this many pixels right and toward the camera (negative — left, away); drawn at `alpha`.
 */
export type ShadowCaster = { right: number; down: number; alpha: number };

/**
 * Skies of the day, not tinted by the light: color bands from the top, dithered into each other
 * (the last fills down to the horizon), the cloud palette (shadow, middle, light, highlight),
 * and how many stars shine in the top `starsDepth` pixels.
 */
export const skies = {
  day: { bands: colors.sky, clouds: colors.cloud, stars: 0 },
  sunset: {
    bands: ['#3b3a78', '#5a4a8a', '#8a5a92', '#b8668e', '#e07a7a', '#f0956a', '#f6b16a', '#f8cc7a'],
    clouds: ['#9a6a8a', '#d08a90', '#f0b0a0', '#ffd8c0'],
    stars: 0,
  },
  night: {
    bands: ['#060a1c', '#0a1026', '#0e1630', '#121c3a', '#162244', '#1c2a50', '#22325a', '#2a3c66'],
    clouds: ['#141a2e', '#1c243c', '#252e4a', '#2e3854'],
    stars: 90,
  },
  dawn: {
    bands: ['#2c3a78', '#4a5090', '#7a66a0', '#a87aa8', '#d096a8', '#e8b0a8', '#f2c8b0', '#f6dcc0'],
    clouds: ['#8a7aa0', '#c0a0b8', '#e8c8d0', '#fff0ec'],
    stars: 12,
  },
};
export type SkyName = keyof typeof skies;
export const starsDepth = 70;
export const starColors = ['#ffffff', '#dfe8ff', '#fff4d0'];

/**
 * Day and night, one full cycle in `period` seconds; every match starts at the first keyframe.
 * Keyframes run over the cycle by `at`, 0..1, and are mixed linearly between: `sky` names the
 * sky from `skies`, `tint` multiplies the scene below it, `sun` casts the shadows,
 * `floodlights` is how bright they shine, 0..1.
 */
export const dayCycle: {
  period: number;
  keyframes: { at: number; sky: SkyName; tint: string; sun: ShadowCaster; floodlights: number }[];
} = {
  period: 60,
  keyframes: [
    {
      at: 0,
      sky: 'day',
      tint: '#ffffff',
      sun: { right: 0.5, down: 0.25, alpha: 0.35 },
      floodlights: 0,
    },
    {
      at: 0.3,
      sky: 'day',
      tint: '#fff8ec',
      sun: { right: 1, down: 0.2, alpha: 0.35 },
      floodlights: 0,
    },
    {
      at: 0.42,
      sky: 'sunset',
      tint: '#ffa878',
      sun: { right: 1.8, down: 0.15, alpha: 0.3 },
      floodlights: 0.4,
    },
    {
      at: 0.52,
      sky: 'night',
      tint: '#2c3468',
      sun: { right: 1.8, down: 0.15, alpha: 0 },
      floodlights: 1,
    },
    {
      at: 0.8,
      sky: 'night',
      tint: '#2c3468',
      sun: { right: -1.6, down: 0.15, alpha: 0 },
      floodlights: 1,
    },
    {
      at: 0.9,
      sky: 'dawn',
      tint: '#d8a8c8',
      sun: { right: -1.6, down: 0.15, alpha: 0.25 },
      floodlights: 0.4,
    },
    {
      at: 1,
      sky: 'day',
      tint: '#ffffff',
      sun: { right: 0.5, down: 0.25, alpha: 0.35 },
      floodlights: 0,
    },
  ],
};

/**
 * Floodlights at full strength: the light pools on the court (centers and radius in meters,
 * the color added to the scene's light at a pool's center), the glow around the lamps
 * (radius in pixels, color and its opacity at the lamps),
 * and the shadows cast by the left and the right mast.
 */
export const floodlightLook = {
  pools: [
    { x: 2.5, y: 5 },
    { x: 7.5, y: 5 },
    { x: 2.5, y: 15 },
    { x: 7.5, y: 15 },
  ],
  poolRadius: 7,
  poolColor: '#d0c8a8',
  haloRadius: 22,
  haloColor: '#ffecbe',
  haloAlpha: 0.55,
  /** Brightness steps of the pools and the glow, dithered into each other. */
  poolLevels: 4,
  haloLevels: 3,
  lampLit: '#fffbe8',
  shadows: [
    { right: 0.35, down: 0.3, alpha: 0.25 },
    { right: -0.35, down: 0.3, alpha: 0.25 },
  ],
};
