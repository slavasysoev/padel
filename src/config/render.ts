/** Internal resolution; scaled up on screen by an integer factor. */
export const screenWidth = 384;
export const screenHeight = 312;
/** Height of the top score bar, pixels. */
export const hudHeight = 24;

/** Pseudo-perspective: the far half of the court is narrower than the near half. */
export const perspective = {
  centerX: screenWidth / 2,
  /** Screen y of the far half's back line. */
  top: 76,
  pixelsPerMeterY: 11,
  pixelsPerMeterX: 18,
  /** Width scale at the far back line (1 at the near one). */
  farScale: 0.78,
  /** Widening along x with height, a slight volume effect. */
  heightWiden: 0.045,
};

export const colors = {
  floor: '#152232',
  floorSpeckles: ['#1a2a3d', '#122030'],
  stands: '#0f1622',
  standsEdge: '#2a3550',
  crowdShirts: ['#e0483d', '#3d7be0', '#f2c230', '#e8e8e8', '#40d0a0', '#b070e0', '#f08a50'],
  crowdSkin: ['#f0c090', '#c88a58', '#8a5a38'],
  crowdHair: ['#2a1a10', '#5a3a20', '#c8a060', '#1a1a1a'],
  standsTread: ['#1a2436', '#151e2e'],
  standsRiser: '#0a0f18',
  runoff: '#182a3e',
  adBoards: ['#f2c230', '#e0483d', '#3d7be0', '#40d0a0'],
  adText: 'rgba(255,255,255,0.8)',
  bench: '#6a4a30',
  benchLegs: '#2a2018',
  towel: '#e8e8e8',
  bottle: '#40a0e0',
  chairFrame: '#8a96a8',
  umpireShirt: '#2a3a5a',

  court: '#2d6fb5',
  courtTexture: '#2a68aa',
  courtEdge: '#1d4a7a',
  lines: '#e8eef5',
  glass: 'rgba(170,215,240,0.20)',
  glassGlare: 'rgba(255,255,255,0.18)',
  wallFrame: '#6a7a8c',
  mesh: 'rgba(20,30,40,0.55)',
  nearGlass: 'rgba(170,215,240,0.05)',
  nearGlassFrame: 'rgba(200,225,245,0.35)',

  netFill: 'rgba(10,14,20,0.35)',
  netMesh: 'rgba(10,14,20,0.75)',
  netTape: '#f4f4f4',
  netTapeShade: '#c8c8c8',
  netPost: '#3a4250',

  ballShade: '#9fb81e',
  ball: '#e4f542',
  ballGlint: '#ffffff',
  playerShadow: 'rgba(0,0,0,0.3)',
  ballShadow: 'rgba(0,0,0,0.35)',
  ballShadowHigh: 'rgba(0,0,0,0.18)',
  landingMark: 'rgba(255,240,120,0.7)',

  hudBackground: '#0d1220',
  panelBackground: 'rgba(8,12,22,0.85)',
  menuOverlay: 'rgba(5,8,15,0.62)',
  gameOverOverlay: 'rgba(5,8,15,0.55)',
  textShadow: 'rgba(0,0,0,0.7)',

  accent: '#f2c230',
  white: '#ffffff',
  text: '#d0d8e8',
  textSoft: '#9fb6d6',
  textDim: '#7f8fa8',
  textMuted: '#6a7590',
  warning: '#ff9a6a',
  team: ['#6aa8ff', '#ff7a6a'],
  /** Markers above human players: player 1 and player 2. */
  humanMarker: ['#f2c230', '#7cf0a0'],
};

/** Ball height threshold above which the shadow is lighter. */
export const ballShadowHighZ = 2;
export const bounceMarkAlpha = 0.45;
/** Bounce mark fade speed, 1/s. */
export const bounceMarkFadeRate = 0.8;

/** How long the on-screen banners stay, s. */
export const bannerDuration = { matchStart: 1.6, gameWon: 1.8 };
