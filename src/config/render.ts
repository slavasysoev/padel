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
export const walkAnimationFps = 10;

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
  shadow: 'rgba(16,30,48,0.35)',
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
