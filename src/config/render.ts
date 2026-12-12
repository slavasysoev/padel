import { palette, type Paint } from './palette.js';

/** Internal resolution (16:9); scaled up on screen by an integer factor. */
export const screenWidth = 640;
export const screenHeight = 360;
/**
 * The frame grows past the screen to fill the window up to this size: a window shown at a whole
 * scale of 2 or more never needs more; a larger window shows bars around the frame.
 */
export const maxFrame = { width: 960, height: 540 };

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
/** A ball this far behind a player, m, turns them to the back glass to follow it. */
export const turnToGlassDistance = 0.5;
/**
 * The body turns a sixteenth of a turn every `turnStepTime` s, toward a way it has wanted to face
 * for `settleTime` s, so that a wish that comes and goes doesn't twitch it. Running to the ball, the player
 * takes the racket back before the swing (see `preparationTime` in players.ts); after the swing the
 * racket comes back to the ready position over `recoveryTime` s. Slower than `minStepSpeed` m/s
 * the feet stay put: the player only shifts their weight; slower than `walkMaxSpeed` m/s the
 * player walks rather than runs.
 */
export const playerMotion = {
  turnStepTime: 0.0125,
  settleTime: 0.08,
  recoveryTime: 0.2,
  minStepSpeed: 0.8,
  walkMaxSpeed: 3,
};

/**
 * Hops of the body: the smash jump, over the swing; the split step, a hop as the opponent hits;
 * the winners' jumps of joy, one after another; the light bounce on the toes waiting for the
 * opponent's shot, each next player `stagger` of a bounce behind; and the stomp. Height at the
 * top (the smash jump's follows the ball), sprite units at scale 1; the duration of one hop, s. Squash and stretch of the body,
 * shares of its height: squashed at the takeoff and the landing, within `squashWindow` of the
 * hop from either end; stretched in between.
 */
export const hops = {
  smash: { squash: 0.18, stretch: 0.15 },
  splitStep: { duration: 0.2, height: 3, squash: 0.1, stretch: 0.06 },
  cheer: { duration: 0.35, height: 5, squash: 0.12, stretch: 0.08 },
  ready: { duration: 0.45, height: 1, squash: 0.03, stretch: 0, stagger: 0.3 },
  stomp: { height: 10, squash: 0.25, stretch: 0.15 },
  squashWindow: 0.15,
};

export const colors = {
  outline: palette.red[0],

  sky: [
    palette.blue[3],
    palette.blue[3],
    palette.blue[3],
    palette.blue[4],
    palette.blue[4],
    palette.blue[4],
    palette.blue[5],
    palette.blue[5],
  ],
  /** Foliage-style palettes: shadow, middle, light, highlight. */
  cloud: [palette.gray[8], palette.gray[9], palette.gray[9], palette.gray[9]],
  bark: [palette.brown[0], palette.orange[1], palette.orange[2]],

  /** The court's lines in the backdrop pictures: a test checks they lie where the rules have them. */
  lines: palette.gray[9],
  glass: { color: '#c8e8fa', alpha: 0.16 }, // glass
  /** The near pane when struck: shown for a moment, fading out with its tremble. */
  nearGlassFlash: { color: '#c8e8fa', alpha: 0.3 }, // glass
  glassGlare: { color: '#ffffff', alpha: 0.22 }, // glass
  wallFrame: palette.gray[3],
  wallFrameLight: palette.gray[5],
  nearWallFrame: { color: palette.gray[9], alpha: 0.25 },
  nearWallBase: { color: palette.gray[3], alpha: 0.7 },

  wood: palette.brown[2],
  woodLight: palette.orange[4],
  woodDark: palette.brown[1],
  woodShadow: palette.brown[0],
  woodEnd: palette.orange[1],

  /** The spectators' shirts, with their light and shaded tones. */
  crowdShirts: [
    { color: palette.red[4], light: palette.brown[3], shade: palette.orange[2] },
    { color: palette.blue[3], light: palette.blue[4], shade: palette.blue[2] },
    { color: palette.orange[5], light: palette.brown[5], shade: palette.brown[2] },
    { color: palette.gray[9], light: palette.gray[9], shade: palette.gray[7] },
    { color: palette.green[4], light: palette.green[5], shade: palette.green[3] },
    { color: palette.purple[4], light: palette.purple[5], shade: palette.purple[2] },
    { color: palette.red[5], light: palette.brown[4], shade: palette.brown[2] },
    { color: palette.purple[5], light: palette.purple[5], shade: palette.purple[3] },
    { color: palette.gray[3], light: palette.gray[5], shade: palette.gray[2] },
    { color: palette.blue[1], light: palette.gray[5], shade: palette.gray[3] },
    { color: palette.green[2], light: palette.green[3], shade: palette.green[1] },
  ],
  glasses: palette.blue[0],
  staminaBar: palette.green[4],
  /** Skins of the players and the spectators, with their shaded and lit tones. */
  crowdSkin: [
    { color: palette.brown[4], shade: palette.brown[3], light: palette.brown[5] },
    { color: palette.brown[3], shade: palette.brown[2], light: palette.brown[4] },
    { color: palette.brown[2], shade: palette.brown[1], light: palette.brown[3] },
    { color: palette.brown[1], shade: palette.brown[0], light: palette.brown[2] },
  ],
  /** Hair of the players and the spectators, with its light tone. */
  crowdHair: [
    { color: palette.orange[0], light: palette.brown[1] },
    { color: palette.orange[1], light: palette.orange[2] },
    { color: palette.orange[4], light: palette.orange[5] },
    { color: palette.gray[2], light: palette.gray[5] },
    { color: palette.gray[6], light: palette.gray[7] },
    { color: palette.orange[2], light: palette.brown[2] },
  ],
  /** Shorts or trousers: jeans, dark, khaki, white, brown; with their shaded tones. */
  crowdBottoms: [
    { color: palette.blue[2], shade: palette.blue[1] },
    { color: palette.gray[3], shade: palette.gray[2] },
    { color: palette.brown[4], shade: palette.brown[2] },
    { color: palette.gray[9], shade: palette.gray[7] },
    { color: palette.gray[4], shade: palette.gray[3] },
  ],
  crowdShoes: [
    { color: palette.gray[3], shade: palette.gray[2] },
    { color: palette.orange[1], shade: palette.brown[0] },
    { color: palette.gray[4], shade: palette.gray[3] },
  ],
  /** Caps and sun hats: white, red, blue, straw. */
  crowdHats: [palette.gray[9], palette.red[4], palette.blue[3], palette.brown[5]],
  phone: palette.gray[2],
  flagPole: palette.gray[8],
  /** Flags' stripes from the top. */
  crowdFlags: [
    [palette.red[3], palette.orange[5], palette.red[3]],
    [palette.blue[4], palette.gray[9], palette.blue[4]],
    [palette.blue[3], palette.gray[9]],
  ],
  bags: [
    { main: palette.red[4], shade: palette.red[3] },
    { main: palette.blue[3], shade: palette.blue[2] },
  ],
  bagGlint: { color: palette.gray[9], alpha: 0.35 },

  netFill: { color: palette.gray[0], alpha: 0.3 },
  netMesh: palette.gray[0],
  netTape: palette.gray[9],
  netTapeShade: palette.gray[8],
  netPost: palette.gray[5],

  ball: palette.green[5],
  ballShade: palette.green[4],
  ballGlint: palette.gray[9],
  shadow: { color: palette.gray[1], alpha: 0.35 },
  /** The shadow color without the transparency, for the silhouettes and the floor's shadows. */
  shadowSolid: palette.gray[1],
  /** The serve aim line and the rally aim cross. */
  aim: palette.gray[9],
  chargeHint: palette.green[4],
  /** The mark on the floor under the ball: plain, and when a human player can hit it. */
  ballMark: { color: palette.gray[9], alpha: 0.6 },
  ballMarkInReach: palette.green[4],
  racketFrame: palette.gray[3],
  racketGrip: palette.gray[9],
  racketStringsLight: palette.gray[9],
  eyes: palette.gray[1],

  panelBackground: palette.blue[0],
  panelBorder: palette.orange[4],
  scoreBackground: palette.blue[0],
  scoreBorder: palette.blue[1],
  textShadow: palette.gray[0],
  replayBars: palette.gray[0],
  replayDot: palette.red[4],

  accent: palette.orange[5],
  white: palette.gray[9],
  black: palette.gray[0],
  text: palette.gray[8],
  textSoft: palette.gray[7],
  textDim: palette.gray[6],
  warning: palette.orange[4],
  /** The players' team; the bots' color is their shirt's. */
  playerTeam: palette.blue[4],
  playerTeamDark: palette.blue[2],
  /** Markers above human players: player 1 and player 2. */
  humanMarker: [palette.orange[5], palette.green[5]],
  manaBar: palette.blue[3],
  /** An ability's icon not picked or short of mana: its light, middle and dark. */
  abilityIconDim: [palette.blue[3], palette.blue[2], palette.gray[4]],
  /** The frame of an ability that is ready, and of one armed for the next hit; the shade of a cooldown. */
  abilityReady: palette.blue[4],
  abilityArmed: [palette.red[5], palette.orange[5]],
  cooldownShade: { color: palette.gray[0], alpha: 0.75 },
  glassCrack: { color: '#f0faff', alpha: 0.85 }, // glass
  /** The jagged edges left of a broken pane. */
  glassEdge: { color: '#dcf0ff', alpha: 0.5 }, // glass
  /** Stars circling a stunned player's head. */
  stunStar: palette.green[5],
  stunStarGlint: palette.gray[9],
  trophy: palette.orange[5],
  trophyGlint: palette.gray[9],
  /** The ring on the floor as far as long arms reach. */
  reachRing: palette.green[5],
  /** The screen in a time slow. */
  timeSlowTint: { color: palette.purple[2], alpha: 0.3 },
  /** Afterimages of a dash, and of the player moving fast in their time slow. */
  dashAfterimage: palette.blue[5],
  timeSlowAfterimage: palette.orange[5],
  secondWindAfterimage: palette.green[4],
  bubble: palette.gray[9],
  bubbleGlint: palette.gray[9],
};

/** A player's body is overlaid with `color` at `alpha`: frozen, or in a berserk rage (pulsing). */
export const bodyTints = {
  frozen: { color: palette.blue[4], alpha: 0.5 },
  rage: { color: palette.red[4], alpha: 0.45, pulsesPerSecond: 3 },
};

/**
 * Afterimages: a snapshot of the body every `interval` s, fading out over `lifetime` s from
 * `alpha`.
 */
export const afterimage = { interval: 0.03, lifetime: 0.25, alpha: 0.5 };

/**
 * A shield's curtain: a lattice of `color` light at `alpha`, `height` m tall, `fromBaseline` m in
 * front of the back glass, its cells `cell` pixels across and its top edge `edgeWidth` pixels
 * thick. It rises over `riseTime` s, a line scans up it at `scanSpeed` m/s, a ring runs
 * `rippleRadius` pixels over `rippleTime` s where it saves a ball, and it blinks at `blinkFps` in
 * its last `blinkFrom` s.
 */
export const shieldCurtain = {
  height: 2.2,
  fromBaseline: 0.4,
  color: palette.blue[4],
  alpha: 0.3,
  edgeColor: palette.gray[9],
  cell: 11,
  edgeWidth: 2,
  riseTime: 0.3,
  scanSpeed: 1.4,
  rippleTime: 0.6,
  rippleRadius: 40,
  blinkFrom: 1.5,
  blinkFps: 8,
};

/** Ball height threshold above which the shadow is smaller. */
export const ballShadowHighZ = 2;
/** The near (bigger) ball sprite is used from this depth scale on. */
export const bigBallDepthScale = 0.8;
export const bounceMarkAlpha = 0.5;

/**
 * A changed number hops `popHeight` pixels over `popTime` s; a banner slides in over `slideTime` s;
 * the curtain opens over `curtainTime` s.
 */
export const motion = {
  popTime: 0.3,
  popHeight: 3,
  slideTime: 0.2,
  curtainTime: 0.45,
};

/**
 * A spray of particles: how many, launch speed (m/s, in any horizontal direction),
 * upward speed (m/s), gravity (m/s²), lifetime (s), colors and how they are drawn.
 */
export type Burst = {
  count: number;
  speed: number;
  rise: number;
  gravity: number;
  lifetime: number;
  colors: readonly Paint[];
  look: ParticleLook;
};

/**
 * A dot or a crumb of rubble takes one of the colors for good; a sparkle too, drawn as a small
 * cross. A spark (a streak along its flight), a flame and a puff of smoke run through the colors
 * as they age, the first color while young. Sparks, flames and sparkles shine by their own light:
 * the night does not dim them.
 */
export const ParticleLook = {
  Dot: 'dot',
  Sparkle: 'sparkle',
  Spark: 'spark',
  Flame: 'flame',
  Smoke: 'smoke',
  Debris: 'debris',
} as const;
export type ParticleLook = (typeof ParticleLook)[keyof typeof ParticleLook];

const dustColors = [
  { color: palette.gray[9], alpha: 0.7 },
  { color: palette.gray[8], alpha: 0.6 },
];
const fireColors = [
  palette.green[5],
  palette.orange[5],
  palette.orange[4],
  palette.red[4],
  palette.red[3],
];
const smokeColors = [palette.gray[6], palette.gray[5], palette.gray[4], palette.gray[4]];
const sandColors = [palette.gray[9], palette.brown[5], palette.brown[3]];
/** The colors of a power shot: its sparks, blaze and trail. */
const powerColors = [
  palette.gray[9],
  palette.gray[9],
  palette.green[5],
  palette.orange[4],
  palette.red[4],
  palette.purple[3],
];
const iceColors = [palette.gray[9], palette.gray[9], palette.blue[4]];
const manaColors = [palette.blue[3], palette.blue[4], palette.gray[9]];
const goldColors = [palette.gray[9], palette.green[5], palette.orange[5]];
/**
 * The colors of the other shot abilities, and of a berserk's hits: their sparkles,
 * the aura of a player with one armed, and their trail.
 */
export const abilityColors = {
  curve: [palette.gray[8], palette.purple[4], palette.purple[3]],
  heavy: [palette.gray[8], palette.gray[6], palette.gray[4]],
  fire: fireColors,
  decoy: [palette.gray[9], palette.gray[9], palette.gray[7]],
  rage: [palette.gray[9], palette.red[4], palette.red[3]],
  reach: [palette.gray[9], palette.green[5], palette.green[3]],
};

/** One stream of particles off a ball in flight; see `effects.ballTrails`. */
export type BallTrail = { burst: Burst; rate: number; sway?: number };
/** The size of a cast's ring and flash, and the flight of its sparkles. */
type CastSpec = {
  ringRadius: number;
  flashRadius: number;
  speed: number;
  rise: number;
  gravity: number;
};
/** What an ability lets off as it is used; see `effects.cast`. */
export type CastEffect = {
  colors: readonly string[];
  ringRadius: number;
  flashRadius: number;
  burst: Burst;
};

/** A single particle drifting off, to be tuned per use. */
const flowBurst: Burst = {
  count: 1,
  speed: 0.3,
  rise: 0,
  gravity: 0,
  lifetime: 0.3,
  colors: [],
  look: ParticleLook.Dot,
};

/** A cast: its flash's `colors`, ring and flash size, and a burst of sparks in the colors. */
function cast(castColors: readonly string[], spec: CastSpec): CastEffect {
  const { ringRadius, flashRadius, ...flight } = spec;
  const burst = {
    ...flowBurst,
    ...flight,
    count: 20,
    lifetime: 0.7,
    colors: castColors,
    look: ParticleLook.Spark,
  };
  return { colors: castColors, ringRadius, flashRadius, burst };
}

/**
 * The ball's look: it squashes for `squashTime` s of game time as it strikes something; spinning
 * faster than `minSpin` its glint circles it `glintRate` steps a second per unit of spin, and
 * its trail is tinted: warm for topspin, cold for backspin. The glint visits these cells of the
 * near ball in turn.
 */
export const ballLook = {
  squashTime: 0.05,
  minSpin: 0.4,
  glintRate: 10,
  glintCells: [
    { row: 1, column: 2 },
    { row: 2, column: 4 },
    { row: 4, column: 3 },
    { row: 3, column: 1 },
  ],
  topspinTrail: palette.orange[5],
  backspinTrail: palette.blue[5],
};

/**
 * The body falls over about the hips in `tiltSteps` steps from upright to lying: a dive within the
 * first `fallShare` of the flight, one knocked down in `knockedTime` s. Lying it is `lyingHeight`
 * tall (sprite units); in flight it rises `flightHeight` at the top, by `turnShare` of the flight
 * turned the way there is room to lie. Landing, it bounces `bounceHeight` for `bounceTime` s and the
 * feet kick up for `kickTime` s, `flightKick` of it already in flight. On top of the partner it is
 * `pileHeight` up, in `pileTime` s. Getting up, the player braces a hand on the floor, from
 * `riseLift` of the rise the trunk comes up over the knees, upright by `riseKnees`; then a foot steps
 * forward, and from `riseCrouch` the knees straighten. Flying into a wall the body is at most
 * `wallTilt` over; then the player sinks to the floor over `slumpTime` s.
 */
export const fallMotion = {
  fallShare: 0.4,
  turnShare: 0.6,
  knockedTime: 0.18,
  lyingHeight: 10,
  flightHeight: 6,
  tiltSteps: 6,
  bounceHeight: 2.5,
  bounceTime: 0.12,
  kickTime: 0.3,
  flightKick: 0.4,
  pileHeight: 6,
  pileTime: 0.06,
  riseLift: 0.2,
  riseKnees: 0.6,
  riseCrouch: 0.8,
  wallTilt: 0.35,
  slumpTime: 0.25,
};

/**
 * Between points, waiting for the serve, a player does one of the rituals (wipes their brow, sets the
 * cap right, rubs the racket on the shirt, bounces on the toes) for `time` s every `period` s, each
 * next player `stagger` s later.
 */
export const rituals = { period: 4, time: 0.9, stagger: 1.3 };
/** The racket is rubbed on the shirt this many times a second. */
export const racketWipeRate = 3;
/** The server's partner signs behind the back for the first `time` s of the serve, `rate` times a second. */
export const backSign = { time: 1.2, rate: 2 };
/**
 * Slowing down hard for `delay` s from faster than `minSpeed` m/s, a player skids, down to `endSpeed`
 * m/s. Backing from the net at `minSpeed` m/s under a ball above `ballZ` m, they turn half away and
 * run, pointing up at it.
 */
export const skidLook = { delay: 0.03, minSpeed: 3, endSpeed: 1 };
export const trackLook = { minSpeed: 1.5, ballZ: 2, turn: 6 };

/**
 * Waiting for the serve of a tense point, a player fidgets with the racket for `time` s every
 * `period` s, the less trusted the more often, down to `shakyShare` of it; tapping the shoe or
 * spinning the racket in turn, `rate` times a second.
 */
export const fidget = { period: 3, time: 1.2, shakyShare: 0.5, rate: 3 };
/** A tired player waiting for the serve breathes this many times a second. */
export const breathingRate = 1.2;

/** A frozen player shivers this many times a second. */
export const shiverFps = 20;
/** How much longer the long arms are drawn. */
export const longArmScale = 1.3;
/** Shakes of the handshake a second. */
export const handshakeRate = 2.5;

/** A stunned player sways `daze` times a second. */
export const swayRates = { daze: 1.5 };

/** Jumping chest to chest or hugging, each is drawn this much nearer the partner, m. */
export const embraceShift = 0.11;

/** A player lying down after a lost game falls back over this long, s. */
export const lieDownTime = 0.35;

/**
 * What streams off the ball in flight after a hit with the ability (keyed by it): each stream
 * spawns `rate` particles a second, times one plus the rage of a berserk hit; one with a `sway`
 * is thrown to the sides up to that fast (m/s), `swayRate` times a second, as a ribbon.
 */
const ballTrails: Partial<Record<string, readonly BallTrail[]>> = {
  powerShot: [
    {
      burst: {
        ...flowBurst,
        speed: 1.2,
        lifetime: 0.3,
        colors: powerColors,
        look: ParticleLook.Spark,
      },
      rate: 30,
    },
  ],
  curveShot: [
    {
      burst: {
        ...flowBurst,
        lifetime: 0.35,
        colors: abilityColors.curve,
        look: ParticleLook.Sparkle,
      },
      rate: 60,
      sway: 3,
    },
  ],
  heavyShot: [
    {
      burst: { ...flowBurst, lifetime: 0.7, colors: smokeColors, look: ParticleLook.Smoke },
      rate: 30,
    },
    {
      burst: { ...flowBurst, gravity: 6, lifetime: 0.5, colors: abilityColors.heavy },
      rate: 40,
    },
  ],
  fireBall: [
    {
      burst: {
        ...flowBurst,
        speed: 0.6,
        rise: 1,
        gravity: -1.8,
        lifetime: 0.45,
        colors: fireColors,
        look: ParticleLook.Flame,
      },
      rate: 150,
    },
    {
      burst: {
        ...flowBurst,
        rise: 0.5,
        gravity: -0.4,
        lifetime: 1,
        colors: smokeColors,
        look: ParticleLook.Smoke,
      },
      rate: 20,
    },
  ],
  berserk: [
    {
      burst: {
        ...flowBurst,
        rise: 0.8,
        gravity: -1.5,
        colors: abilityColors.rage,
        look: ParticleLook.Flame,
      },
      rate: 70,
    },
  ],
};

export const effects = {
  /** Sparks off the racket. */
  hit: {
    count: 5,
    speed: 4,
    rise: 2,
    gravity: 12,
    lifetime: 0.22,
    colors: [palette.gray[9], palette.green[5], palette.orange[5]],
    look: ParticleLook.Spark,
  },
  smash: {
    count: 12,
    speed: 6,
    rise: 3,
    gravity: 12,
    lifetime: 0.35,
    colors: [palette.gray[9], palette.green[5], palette.orange[5], palette.orange[4]],
    look: ParticleLook.Spark,
  },
  /** Glints off the glass; they also fly away from the wall into the court. */
  wall: {
    count: 8,
    speed: 1.5,
    rise: 1.5,
    gravity: 8,
    lifetime: 0.45,
    colors: [palette.gray[9], palette.gray[9], palette.blue[5]],
    look: ParticleLook.Sparkle,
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
    colors: [
      { color: palette.gray[9], alpha: 0.7 },
      { color: palette.gray[8], alpha: 0.6 },
    ],
    look: ParticleLook.Dot,
  },
  step: {
    count: 2,
    speed: 0.5,
    rise: 0.4,
    gravity: 0.5,
    lifetime: 0.3,
    colors: [{ color: palette.gray[9], alpha: 0.5 }],
    look: ParticleLook.Dot,
  },
  /** Dust kicked up by a hard stop: faster than `skidMinSpeed` m/s, `skidRate` bursts a second. */
  skidMinSpeed: 4.5,
  skidRate: 25,
  skid: {
    count: 3,
    speed: 0.6,
    rise: 0.5,
    gravity: 0.5,
    lifetime: 0.4,
    colors: dustColors,
    look: ParticleLook.Dot,
  },
  landing: {
    count: 7,
    speed: 1.2,
    rise: 0.5,
    gravity: 0.5,
    lifetime: 0.45,
    colors: [
      { color: palette.gray[9], alpha: 0.7 },
      { color: palette.gray[8], alpha: 0.6 },
    ],
    look: ParticleLook.Dot,
  },
  /** The power shot: a spray of hot sparks off the racket. */
  powerShot: {
    count: 48,
    speed: 9,
    rise: 5,
    gravity: 9,
    lifetime: 0.8,
    colors: powerColors,
    look: ParticleLook.Spark,
  },
  /** Embers floating up around a player with a power shot armed, `powerAuraRate` a second. */
  powerAura: {
    count: 1,
    speed: 0.3,
    rise: 1.2,
    gravity: -1,
    lifetime: 0.5,
    colors: fireColors,
    look: ParticleLook.Flame,
  },
  powerAuraRate: 30,
  /** Rubble and dust thrown up by the stomp's landing. */
  stomp: {
    count: 16,
    speed: 4,
    rise: 3,
    gravity: 14,
    lifetime: 1.4,
    colors: [palette.blue[4], palette.blue[3], palette.blue[1]],
    look: ParticleLook.Debris,
  },
  /**
   * Shards of a broken pane: from all over it, pushed off the wall at up to `glassShardsPush`
   * m/s, `glassShardsInward` of them into the court and the rest out with the ball.
   */
  glassShards: {
    count: 90,
    speed: 1,
    rise: 1,
    gravity: 9,
    lifetime: 1.4,
    colors: [palette.gray[9], palette.gray[9], palette.blue[5], palette.blue[4]],
    look: ParticleLook.Sparkle,
  },
  glassShardsPush: 3,
  glassShardsInward: 0.3,
  /** A broken pane leaves `teeth` teeth of glass along each side of its frame, up to `depth` m. */
  brokenGlass: { teeth: 5, depth: 0.4 },
  /** A struck pane trembles: up to `amplitude` pixels, `frequency` times a second. */
  glassTremble: { amplitude: 4, frequency: 18 },
  /**
   * A struck panel of the chain-link mesh trembles for `duration` s, `frequency` times a second,
   * up to `amplitude` pixels for a ball of `fullSpeed` m/s or faster; the panels beside it
   * `neighborShare` as much.
   */
  meshTremble: { amplitude: 2, fullSpeed: 12, frequency: 14, duration: 0.5, neighborShare: 0.4 },
  /**
   * The net is a cloth of `columns` by `rows` points, held at the posts and the floor, with the
   * cord along its top stiffer. A strike by the ball (`ball`) or by a player running into the net
   * (`body`) pushes it the way it went, most at the strike and nothing `width` m along the net or
   * `height` m up it from there. The strike gives the cloth `gain` pixels/s per m/s of its speed
   * and per square root of the mass, kg, striking it (the ball's own; of a player, only the part
   * that meets the net), up to the striker's `maxKick` pixels/s, which it nears more and more
   * slowly: a wider strike has a smaller one for the same dent. The
   * cloth springs back `frequency` times a second and runs to the posts as a wave of `waveSpeed`
   * m/s (`cordSpeed` along the cord); the swing shrinks e-fold every 1 / `decay` s, a ripple
   * between neighbors `viscosity` s of it faster per 1/s² of its sharpness, and no point moves more
   * than `maxPixels`. The mesh is drawn toward the dent by the slope of a row,
   * pixels/m, times `crumple` m, bunching up there, and its fill is `shading` denser per pixel
   * pushed toward the camera (fainter away from it), within `minShading`..`maxShading` times.
   * The cord at rest sags `sag` m between the posts.
   */
  net: {
    columns: 41,
    rows: 8,
    waveSpeed: 5,
    cordSpeed: 9,
    frequency: 1.8,
    decay: 0.8,
    viscosity: 0.004,
    maxPixels: 12,
    crumple: 0.7,
    shading: 0.15,
    minShading: 0.2,
    maxShading: 2.2,
    sag: 0.08,
    gain: 100,
    ball: { mass: 0.057, maxKick: 380, width: 0.5, height: 0.5 },
    body: { mass: 0.27, maxKick: 240, width: 1.2, height: 1.5 },
  },
  /** Sparks where partners knock together. */
  highFive: {
    count: 6,
    speed: 1.5,
    rise: 1,
    gravity: 5,
    lifetime: 0.25,
    colors: [palette.gray[9], palette.green[5]],
    look: ParticleLook.Sparkle,
  },
  bump: {
    count: 8,
    speed: 2,
    rise: 1.5,
    gravity: 6,
    lifetime: 0.3,
    colors: [palette.gray[9], palette.green[5], palette.orange[5]],
    look: ParticleLook.Sparkle,
  },
  /**
   * Cracks from a hit: `rays` jagged rays of `segments` segments each, up to `radius` m long
   * for the strongest hit (`minShare` of it for the weakest), each segment turning up to `bend`
   * radians; a ring joins the rays at `innerRing` of their length, and on a crack of at least
   * `outerRingSize` another at `outerRing`.
   */
  glassCracks: {
    rays: 7,
    segments: 3,
    radius: 0.9,
    minShare: 0.4,
    bend: 0.35,
    innerRing: 0.35,
    outerRing: 0.7,
    outerRingSize: 0.5,
  },
  /** Particles nearer than this depth scale are 2×2 pixels. */
  bigParticleDepthScale: 0.8,
  /** How far back in time the ball's trail reaches, s; and its opacity at the ball. */
  trailDuration: 0.08,
  trailAlpha: 0.6,
  /** The trail of a power shot: longer, nearly opaque, striped in its colors. */
  powerTrailDuration: 0.16,
  powerTrailAlpha: 0.95,
  powerColors,
  /**
   * The power shot's blaze, over `duration` s: a glow `glow` pixels across and `rays` rays of light up
   * to `rayLength` pixels long; the air bends in a ring growing to `wave.radius` pixels, magnified
   * `wave.strength`.
   */
  powerBurst: {
    duration: 0.5,
    glow: 40,
    rays: 12,
    rayLength: 60,
    wave: { radius: 90, strength: 0.08 },
    colors: powerColors,
  },
  /**
   * The screen flashes at `alpha` as a power shot is hit, fading over `duration` s; for the first
   * `impactFrames` frames it is at `impactAlpha`.
   */
  flash: { alpha: 0.3, duration: 0.12, color: palette.gray[9], impactFrames: 4, impactAlpha: 0.5 },
  /**
   * The stomp's shockwave: a ring on the floor growing to `radius` m over `duration` s, the floor
   * under it magnified `strength`.
   */
  shockwave: {
    duration: 0.55,
    radius: 5,
    colors: [palette.gray[9], palette.brown[4]],
    strength: 0.05,
  },
  /**
   * Stars circling over a stunned player's head: how many, how fast (turns a second), and the
   * half-axes of their circle, pixels.
   */
  stunStars: { count: 3, turnsPerSecond: 1.2, radiusX: 9, radiusY: 2 },
  /** Sparkles off the racket of a hit with a shot ability, in the ability's colors. */
  abilityShot: {
    count: 24,
    speed: 6,
    rise: 4,
    gravity: 9,
    lifetime: 0.5,
    colors: powerColors,
    look: ParticleLook.Spark,
  },
  /**
   * The aura of a player with a shot armed, in a rage, or with long arms, in its colors:
   * `abilityAuraRate` particles a second.
   */
  abilityAuraRate: 20,
  /** A puff where the decoy vanishes. */
  decoyPop: {
    count: 10,
    speed: 1.2,
    rise: 1,
    gravity: 0,
    lifetime: 0.4,
    colors: abilityColors.decoy,
    look: ParticleLook.Smoke,
  },
  ballTrails,
  swayRate: 30,
  /** The fake ball of a decoy shimmers as it flies. */
  decoyTrail: {
    burst: { ...flowBurst, colors: abilityColors.decoy, look: ParticleLook.Sparkle },
    rate: 40,
  },
  /** Embers thrown up by a fire ball's bounce, and the scorch it leaves on the floor. */
  embers: {
    count: 24,
    speed: 3.5,
    rise: 3.5,
    gravity: 8,
    lifetime: 0.6,
    colors: fireColors,
    look: ParticleLook.Spark,
  },
  /** The flash of flame and the smoke where a fire ball bounces. */
  fireBounce: {
    count: 16,
    speed: 1.2,
    rise: 1.2,
    gravity: -1.5,
    lifetime: 0.5,
    colors: fireColors,
    look: ParticleLook.Flame,
  },
  fireSmoke: {
    count: 6,
    speed: 0.4,
    rise: 0.8,
    gravity: -0.3,
    lifetime: 1.4,
    colors: smokeColors,
    look: ParticleLook.Smoke,
  },
  /** Smoke rising off a scorch for its first `smoulderTime` s, `smoulderRate` puffs a second. */
  smoulder: {
    count: 1,
    speed: 0.15,
    rise: 0.6,
    gravity: -0.3,
    lifetime: 1.4,
    colors: smokeColors,
    look: ParticleLook.Smoke,
  },
  smoulderTime: 2.5,
  smoulderRate: 7,
  /** The ring of dust a stomp raises, flying out along the floor. */
  stompDust: {
    count: 34,
    speed: 4.5,
    rise: 0.4,
    gravity: 0,
    lifetime: 0.8,
    colors: sandColors,
    look: ParticleLook.Smoke,
  },
  /** Cold mist creeping around a frozen player, `mistRate` puffs a second. */
  mist: {
    count: 1,
    speed: 0.6,
    rise: 0,
    gravity: 0,
    lifetime: 1.4,
    colors: [palette.gray[9], palette.blue[5]],
    look: ParticleLook.Smoke,
  },
  mistRate: 7,
  /**
   * A fire ball's mark: a burnt patch `radius` m across, split by `cracks` glowing cracks that cool
   * over `coolTime` s; the patch fades over the last `fadeTime` s of its `lifetime`.
   */
  scorch: {
    lifetime: 5,
    radius: 0.5,
    cracks: 7,
    coolTime: 2.5,
    fadeTime: 1.5,
    color: palette.gray[1],
    alpha: 0.7,
    glow: fireColors,
  },
  /**
   * The cracks of a stomp: `rays` jagged rays up to `radius` m long, turning up to `bend` radians
   * every `segment` m; they close up from their ends over the last `fadeTime` s of the `lifetime`.
   */
  stompCracks: {
    rays: 9,
    radius: 2.6,
    segment: 0.2,
    bend: 0.7,
    lifetime: 3,
    fadeTime: 1.2,
    color: palette.gray[1],
    edge: palette.blue[4],
  },
  /** Ice on the floor under a frozen player, `radius` m across, spreading over `growTime` s. */
  frostPatch: {
    radius: 1,
    growTime: 0.35,
    colors: [palette.gray[9], palette.gray[9], palette.blue[4]],
    alpha: 0.7,
  },
  /** A curve shot's kick off the floor: sparkles flung `curveKickPush` m/s the way it kicks. */
  curveKick: {
    count: 14,
    speed: 2,
    rise: 1.5,
    gravity: 4,
    lifetime: 0.5,
    colors: abilityColors.curve,
    look: ParticleLook.Sparkle,
  },
  curveKickPush: 3,
  /** A heavy shot dying on its bounce: a thud of dust and rubble. */
  heavyDrop: {
    count: 14,
    speed: 2.2,
    rise: 1.2,
    gravity: 0.5,
    lifetime: 0.7,
    colors: sandColors,
    look: ParticleLook.Smoke,
  },
  /**
   * What an ability lets off as it is used (keyed by it), for `castDuration` s: a ring on the floor
   * growing to `ringRadius` m, a flash of light `flashRadius` pixels across at the chest and a burst of
   * particles; the flash's core, light and rays are the `colors`.
   */
  castDuration: 0.5,
  cast: {
    powerShot: cast([palette.gray[9], palette.orange[5], palette.red[5]], {
      ringRadius: 2,
      flashRadius: 22,
      speed: 3,
      rise: 3,
      gravity: -1,
    }),
    stomp: cast([palette.gray[9], palette.brown[4], palette.brown[2]], {
      ringRadius: 3,
      flashRadius: 20,
      speed: 3,
      rise: 2,
      gravity: 8,
    }),
    curveShot: cast(abilityColors.curve, {
      ringRadius: 1.5,
      flashRadius: 18,
      speed: 2,
      rise: 2,
      gravity: 0,
    }),
    heavyShot: cast(abilityColors.heavy, {
      ringRadius: 2,
      flashRadius: 20,
      speed: 2.5,
      rise: 1,
      gravity: 6,
    }),
    fireBall: cast(fireColors, { ringRadius: 2, flashRadius: 24, speed: 2, rise: 4, gravity: -3 }),
    decoy: cast(abilityColors.decoy, {
      ringRadius: 1.5,
      flashRadius: 16,
      speed: 2,
      rise: 1,
      gravity: 0,
    }),
    freeze: cast(iceColors, { ringRadius: 3, flashRadius: 22, speed: 2, rise: 3, gravity: 2 }),
    manaDrain: cast(manaColors, {
      ringRadius: 2,
      flashRadius: 18,
      speed: 1.5,
      rise: 2,
      gravity: -1,
    }),
    timeSlow: cast([palette.gray[9], palette.gray[8], palette.purple[3]], {
      ringRadius: 5,
      flashRadius: 16,
      speed: 4,
      rise: 0.5,
      gravity: 0,
    }),
    dash: cast([palette.gray[9], palette.gray[9], palette.blue[4]], {
      ringRadius: 1.5,
      flashRadius: 14,
      speed: 3,
      rise: 0.5,
      gravity: 2,
    }),
    shield: cast([palette.gray[9], palette.blue[5], palette.blue[5]], {
      ringRadius: 4,
      flashRadius: 20,
      speed: 3,
      rise: 2,
      gravity: 0,
    }),
    longArms: cast(abilityColors.reach, {
      ringRadius: 2.5,
      flashRadius: 16,
      speed: 2,
      rise: 2,
      gravity: -1,
    }),
    anthem: cast(goldColors, {
      ringRadius: 3,
      flashRadius: 24,
      speed: 1.5,
      rise: 3.5,
      gravity: -0.5,
    }),
    bubble: cast([palette.gray[9], palette.gray[9], palette.blue[4]], {
      ringRadius: 2,
      flashRadius: 14,
      speed: 1,
      rise: 2,
      gravity: -1,
    }),
    secondWind: cast([palette.gray[9], palette.green[4], palette.green[3]], {
      ringRadius: 1.5,
      flashRadius: 18,
      speed: 2,
      rise: 3,
      gravity: -1,
    }),
    silence: cast([palette.gray[9], palette.purple[4], palette.purple[2]], {
      ringRadius: 2,
      flashRadius: 18,
      speed: 1,
      rise: 1,
      gravity: 2,
    }),
    gust: cast([palette.gray[9], palette.gray[9], palette.gray[6]], {
      ringRadius: 3,
      flashRadius: 16,
      speed: 5,
      rise: 1,
      gravity: 0,
    }),
    berserk: cast(abilityColors.rage, {
      ringRadius: 3,
      flashRadius: 26,
      speed: 3,
      rise: 3,
      gravity: -1,
    }),
  },
  /**
   * The flashes of the abilities: a glow and `rays` rays of light, spinning `turnRate` radians a
   * second. A hit with a shot ability makes one of `hit.radius` pixels, `hit.perRage` more for a
   * berserk's at full rage, lasting `hit.duration` s, and no sooner than `hit.minGap` s after the
   * last.
   */
  abilityFlash: {
    rays: 8,
    turnRate: 0.8,
    chestHeight: 1,
    hit: { radius: 14, perRage: 14, duration: 0.3, minGap: 0.6 },
  },
  /** Ice bursting out around a frozen player. */
  freeze: {
    count: 30,
    speed: 2,
    rise: 2,
    gravity: 4,
    lifetime: 0.7,
    colors: iceColors,
    look: ParticleLook.Spark,
  },
  /** Snow falling around a frozen player from up to `frostHeight` m, `frostRate` flakes a second. */
  frost: {
    count: 1,
    speed: 0.3,
    rise: 0,
    gravity: 1,
    lifetime: 0.7,
    colors: iceColors,
    look: ParticleLook.Sparkle,
  },
  frostHeight: 2,
  frostRate: 16,
  /** Mana streaming from a drained opponent to the drainer: the sparkles arrive as they fade. */
  manaDrain: {
    count: 26,
    speed: 0.5,
    rise: 0.3,
    gravity: 0,
    lifetime: 0.6,
    colors: manaColors,
    look: ParticleLook.Sparkle,
  },
  /** The shield ringing as it lobs the ball back. */
  shieldSave: {
    count: 40,
    speed: 5,
    rise: 3,
    gravity: 6,
    lifetime: 0.6,
    colors: [palette.gray[9], palette.blue[5], palette.blue[5]],
    look: ParticleLook.Spark,
  },
  /** Dust kicked up by a dash. */
  dash: {
    count: 6,
    speed: 1.5,
    rise: 0.6,
    gravity: 0,
    lifetime: 0.35,
    colors: sandColors,
    look: ParticleLook.Smoke,
  },
  /** Gold sparkles rising around the singer and the partner. */
  anthem: {
    count: 26,
    speed: 1,
    rise: 2.5,
    gravity: -0.5,
    lifetime: 1,
    colors: goldColors,
    look: ParticleLook.Sparkle,
  },
};

/**
 * A light casting shadows on the floor: for each pixel of height above the floor the shadow
 * falls this many pixels right and toward the camera (negative — left, away); drawn at `alpha`.
 */
export type ShadowCaster = { right: number; down: number; alpha: number };

/**
 * A shadow on the floor takes the floor `steps` down its ramps; a caster of `fullAlpha` or more
 * darkens every pixel of its shadow, a fainter one fewer of them.
 */
export const floorShade = { steps: 1, fullAlpha: 0.3 };

/**
 * Skies of the day, not tinted by the light: color bands from the top, dithered into each other
 * (the last fills down to the horizon), the cloud palette (shadow, middle, light, highlight),
 * and how many stars shine in the top `starsDepth` pixels.
 */
export const skies = {
  day: { bands: colors.sky, clouds: colors.cloud, stars: 0 },
  sunset: {
    bands: [
      palette.blue[1],
      palette.blue[2],
      palette.purple[3],
      palette.purple[4],
      palette.purple[5],
      palette.orange[4],
      palette.orange[5],
      palette.orange[5],
    ],
    clouds: [palette.purple[4], palette.purple[5], palette.brown[4], palette.brown[5]],
    stars: 0,
  },
  night: {
    bands: [
      palette.gray[0],
      palette.gray[1],
      palette.gray[1],
      palette.blue[0],
      palette.blue[0],
      palette.gray[3],
      palette.blue[1],
      palette.blue[1],
    ],
    clouds: [palette.gray[2], palette.blue[0], palette.gray[3], palette.blue[1]],
    stars: 90,
  },
  dawn: {
    bands: [
      palette.blue[1],
      palette.blue[2],
      palette.gray[5],
      palette.purple[4],
      palette.purple[5],
      palette.brown[4],
      palette.brown[5],
      palette.brown[5],
    ],
    clouds: [palette.blue[3], palette.gray[7], palette.gray[8], palette.gray[9]],
    stars: 12,
  },
};
export type SkyName = keyof typeof skies;
export const starsDepth = 70;
export const starColors = [palette.gray[9], palette.gray[9], palette.gray[9]];

/** Darkness by the palette's ramps, in steps down: the light's darkest. */
export const rampShade = { darkest: 4 };

/** The scene under the menu and the game-over panel: covered by the darkest color in a checker. */
export const screenDim = { color: palette.gray[0], alpha: 0.5 };

/**
 * The light of a venue over a cycle of `period` seconds; every match starts at the first keyframe.
 * Keyframes run over the cycle by `at`, 0..1, the last one at 1, and are mixed linearly between:
 * `tint` lights the scene below the sky, `sun` casts the shadows, `floodlights` is how bright they
 * shine, 0..1. Only the tint's brightness counts: the darker, the further down its ramp each color
 * goes, `rampShade.darkest` steps in black.
 */
export type LightKeyframe = { at: number; tint: string; sun: ShadowCaster; floodlights: number };
export type LightCycle<Keyframe extends LightKeyframe = LightKeyframe> = {
  period: number;
  keyframes: Keyframe[];
};

/** Day and night at the club; `sky` names the sky from `skies`. */
export const dayCycle: LightCycle<LightKeyframe & { sky: SkyName }> = {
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
  poolColor: palette.gray[8],
  haloRadius: 22,
  haloColor: palette.gray[9],
  haloAlpha: 0.55,
  lampLit: palette.gray[9],
  shadows: [
    { right: 0.35, down: 0.3, alpha: 0.25 },
    { right: -0.35, down: 0.3, alpha: 0.25 },
  ],
};
