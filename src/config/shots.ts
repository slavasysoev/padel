// Shot parameters. depth — distance from the net to the landing point.
// A shot is launched at a fixed angle for its trajectory; hit power (0..1) sets the launch speed
// from speedAtZero to speedAtFull. Where the ball lands follows from the physics: too weak — net
// or own half, too strong — the glass on the fly.

const botAimOffset = 0.8;

/** The game stands still for this long, s, as a smash or a rulo is hit: it lands with weight. */
export const heavyHitStop = 0.04;

/**
 * Launch angle above the horizontal, degrees, launch speed range, m/s, and spin (see spinEffect);
 * a heavy shot's ball flies `weight` times heavier until its first bounce.
 */
export type Trajectory = {
  angle: number;
  speedAtZero: number;
  speedAtFull: number;
  spin: number;
  weight: number;
};

export const serve = {
  height: 0.8,
  /**
   * Flat; sliced, heavier until its bounce so it stays low, its backspin sliding down the glass;
   * or kicked, higher and slower with topspin, lighter so it jumps up. `errorScale` — how many times wider each spreads than the flat one.
   */
  kinds: {
    flat: {
      trajectory: { angle: 17, speedAtZero: 9.3, speedAtFull: 19.8, spin: 0, weight: 1 },
      errorScale: 1,
    },
    slice: {
      trajectory: { angle: 17, speedAtZero: 9.8, speedAtFull: 21, spin: -0.8, weight: 1.25 },
      errorScale: 1.25,
    },
    kick: {
      trajectory: { angle: 24, speedAtZero: 8, speedAtFull: 18, spin: 1, weight: 0.9 },
      errorScale: 0.75,
    },
  },
  /**
   * Aim angle from straight ahead, degrees: turns while left/right is held, up to ±aimMaxAngle.
   * The turn starts at aimTurnSpeedStart deg/s and speeds up to aimTurnSpeed over aimTurnRampTime s.
   */
  aimTurnSpeedStart: 15,
  aimTurnSpeed: 120,
  aimTurnRampTime: 0.8,
  aimMaxAngle: 90,
  /** Length of the dashed aim line on the floor, m. */
  aimLineLength: 5,
  /** Where a bot aims, m from the middle of the box toward the side wall. */
  botAims: { serveCenter: -botAimOffset, serveBody: 0, serveWide: botAimOffset },
  /** Depth the bot aims for. */
  botDepthMin: 4.6,
  botDepthRandom: 1.6,
  humanError: 0.3,
  botErrorBase: 0.22,
  botErrorPerSkill: 0.15,
  /** The server bounces the ball off the floor while waiting: bounce height, m, and rate. */
  tossAmplitude: 0.7,
  tossFrequency: 5,
  /** Height of the ball held at the hip while the serve charges, m. */
  holdZ: 0.9,
  /** After the release the ball drops to the floor, then rises to `height`, where it is struck; s. */
  dropTime: 0.22,
  riseTime: 0.18,
  holdSide: 0.35,
  holdFront: 0.25,
};

/**
 * Drive trajectories chosen with down / nothing / up held at the hit.
 * Speeds are set so that from the back of the court the in-court power is around the middle of the bar.
 */
export const drive = {
  flat: { angle: 10, speedAtZero: 12, speedAtFull: 30.4, spin: 0.5, weight: 1 },
  normal: { angle: 16, speedAtZero: 9.3, speedAtFull: 25, spin: 0.3, weight: 1 },
  high: { angle: 24, speedAtZero: 6.1, speedAtFull: 21.6, spin: 0.2, weight: 1 },
};
/** A drive hit with the slice key, or a lob with up held: backspin; a sliced drive is also slower. */
export const slice = { spin: -0.7, driveSpeedScale: 0.88 };
function sliced(trajectory: Trajectory): Trajectory {
  return {
    ...trajectory,
    speedAtZero: trajectory.speedAtZero * slice.driveSpeedScale,
    speedAtFull: trajectory.speedAtFull * slice.driveSpeedScale,
    spin: slice.spin,
  };
}
export const slicedDrive = {
  flat: sliced(drive.flat),
  normal: sliced(drive.normal),
  high: sliced(drive.high),
};
export const smashSpec = {
  minZ: 1.1,
  trajectory: { angle: 1, speedAtZero: 12, speedAtFull: 34, spin: 0, weight: 1 },
};
/** Smash with the slice key: slower, and the ball dies off the glass. */
export const bandeja = { angle: 5, speedAtZero: 9, speedAtFull: 24, spin: -0.9, weight: 1 };
/**
 * Smash with up held: topspin far beyond a drive's climbs the back glass; hit hard cross from the
 * side, the ball goes out over the side wall (por 3).
 */
export const rulo = { angle: 0, speedAtZero: 12, speedAtFull: 34, spin: 2, weight: 1 };
/**
 * Smash with down held within `netDistance` m of the net: hit steeply down, the ball flying
 * `weight` times as heavy until its bounce, so it kicks up off the floor and out over the back
 * wall (por 4). Farther from the net it is a plain smash.
 */
export const porCuatro = {
  trajectory: { angle: -15, speedAtZero: 6, speedAtFull: 34, spin: 0, weight: 0.3 },
  netDistance: 3,
};
/**
 * Smash with down and slice held: faster than a bandeja, the backspin keeps it low off the glass,
 * and the first bounce kicks it `kick` m/s out toward the side it was aimed at (sidespin).
 */
export const vibora = {
  trajectory: { angle: 3, speedAtZero: 10, speedAtFull: 28, spin: -1, weight: 1 },
  kick: 2,
};
/** A víbora hit at the net off a ball lower than a smash, from `minZ` within `netDistance` m of the net. */
export const gancho = {
  trajectory: { angle: 5, speedAtZero: 9, speedAtFull: 24, spin: -0.8, weight: 1 },
  minZ: 0.9,
  netDistance: 4,
};
/**
 * Slice with down held closer than `dejadaNetDistance` m to the net: a soft ball just past the net
 * that dies on the bounce.
 */
export const dejada = { angle: 30, speedAtZero: 7, speedAtFull: 13, spin: -1, weight: 1 };
export const dejadaNetDistance = 5;
/** Slice with down held further back: a slow low ball with topspin dipping at the net players' feet. */
export const chiquita = { angle: 18, speedAtZero: 8, speedAtFull: 18, spin: 0.8, weight: 1 };
/** A drive at a ball come off the own back glass at least `minZ` high: hit down hard with topspin. */
export const bajada = {
  trajectory: { angle: 4, speedAtZero: 12, speedAtFull: 30, spin: 0.6, weight: 1 },
  minZ: 0.8,
};
/** Lob with down held: off the hitter's own back glass and over the net. */
export const contrapared = {
  trajectory: { angle: 50, speedAtZero: 8.3, speedAtFull: 23.8, spin: 0, weight: 1 },
  /** Aim point depth from the net: negative — behind the hitter's own back wall. */
  aimDepth: -25,
};
export const lobSpec = { angle: 45, speedAtZero: 6.6, speedAtFull: 18, spin: 0.1, weight: 1 };
/** A lob with up held. */
export const slicedLob = { ...lobSpec, spin: slice.spin };
/** A lob from beside the court: steep, to clear the side wall on its way back in. */
export const outsideLob = { angle: 65, speedAtZero: 8, speedAtFull: 20, spin: 0.1, weight: 1 };

/** What the hitter shouts playing a named shot. */
export const shotCalls = new Map<Trajectory, string>([
  [bandeja, 'BANDEJA!'],
  [rulo, 'RULO!'],
  [porCuatro.trajectory, 'POR CUATRO!'],
  [vibora.trajectory, 'VIBORA!'],
  [gancho.trajectory, 'GANCHO!'],
  [contrapared.trajectory, 'CONTRAPARED!'],
  [dejada, 'DEJADA!'],
  [chiquita, 'CHIQUITA!'],
  [bajada.trajectory, 'BAJADA!'],
]);

/** Effect of hit power (0..1) on accuracy. */
export const powerSpec = {
  /** Added spread at maximum power (fraction). */
  errorMax: 0.6,
  /** Bot power spread per unit of its aimError: the bot misjudges power too. */
  botNoise: 0.1,
};

/**
 * Shot error multiplier from the situation, for humans and bots alike:
 * (speedBase + incoming ball speed / speedDivisor) × volley before the bounce × (1 + perRallyHit per hit so far).
 */
export const situationError = {
  speedBase: 0.7,
  speedDivisor: 22,
  volley: 1.25,
  perRallyHit: 0.1,
};

/** How shot error is distributed: direction (meters at the aim point), speed (fraction) and lift (m/s). */
export const shotNoise = { speedMultiplier: 0.04, liftMultiplier: 0.3 };

/**
 * Where the human aims: with no left/right held during the charge and the swing — the center
 * line; otherwise `offset` m aside of it, toward the side last held.
 */
export const humanAim = {
  offset: 4.5,
  /** Depth of the aim point: it sets only the direction, power and trajectory set the length. */
  depth: 6,
};

/** The charge bar hint: power range that lands the ball in the court. */
export const chargeHint = {
  /** Assumed contact height for a rally hit, m. */
  contactHeight: 1,
  samples: 50,
  /** The hint simulates `samples` shots: it is recomputed this often while charging, s. */
  refreshInterval: 0.1,
};
