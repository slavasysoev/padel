// Shot parameters. depth — distance from the net to the landing point.

const botAimOffset = 0.8;

export const serve = {
  height: 0.8,
  speed: 11.5,
  netClearance: 0.2,
  /** Aim offset along x per unit of left/right input. */
  aimSpread: 1.4,
  botAims: [-botAimOffset, 0, botAimOffset],
  depthMin: 4.6,
  depthRandom: 1.6,
  humanError: 0.3,
  botErrorBase: 0.22,
  botErrorPerSkill: 0.15,
  liftNoise: 0.15,
  /** Ball toss before the serve. */
  tossBase: 0.2,
  tossAmplitude: 0.7,
  tossFrequency: 5,
  holdSide: 0.35,
  holdFront: 0.25,
};

export const drive = { speed: 12.5, speedRandom: 2.5, netClearance: 0.15 };
export const smashSpec = { minZ: 1.9, speed: 19, netClearance: 0.08 };
export const lobSpec = { depth: 8.2, depthRandom: 0.4, flightTime: 1.75, netClearance: 1.6 };

/** Effect of hit power (0..1). A weak hit is slower and more accurate; a strong one is faster but less accurate. */
export const powerSpec = {
  /** Drive and smash speed multiplier at power = 0 and 1. */
  speedMin: 0.5,
  speedMax: 1.7,
  /** Lob depth multiplier at power = 0 and 1. */
  lobDepthMin: 0.6,
  lobDepthMax: 1.0,
  /** Added spread at maximum power (fraction). */
  errorMax: 0.6,
  /** Bot hit power. */
  botMin: 0.35,
  botRandom: 0.45,
};

/** How shot error is distributed across the axes. */
export const shotNoise = { depthMultiplier: 1.2, liftMultiplier: 0.3 };

/** Where the human aims depending on the held directions. */
export const humanAim = {
  sideX: 3.2,
  randomSpread: 3,
  deep: 8.0,
  normal: 6.3,
  short: 3.8,
};
