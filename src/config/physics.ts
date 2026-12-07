export const gravity = 9.8;
export const ballRadius = 0.05;

export const floor = {
  /** Fraction of vertical speed kept on bounce. */
  restitution: 0.7,
  /** Horizontal speed lost on bounce. */
  friction: 0.82,
  /** Below this impact speed the ball rolls instead of bouncing. */
  minBounceSpeed: 0.6,
  rollFriction: 0.98,
};

/**
 * Ball spin: 1 — strong topspin (a rulo has more), −1 — strong backspin (slice), relative to the direction of flight.
 * magnus — downward pull per unit of spin per m/s of horizontal speed, m/s².
 */
export const spinEffect = {
  magnus: 0.25,
  /** Fraction of spin lost per second in flight. */
  decay: 0.3,
  /** Bounce height lost per unit of backspin (fraction of the impact speed). */
  floorBounce: 0.2,
  /** Horizontal speed kept on a floor bounce, added per unit of spin. */
  floorGrip: 0.12,
  /** Vertical speed gained off the glass per unit of spin per m/s of impact. */
  wallLift: 0.25,
  keptOnBounce: 0.4,
};

/** Air drag: deceleration = airDrag × speed², per meter. */
export const airDrag = 0.02;

/** Chain-link mesh on the side walls (beyond the glass sections): a weak, wandering bounce. */
export const meshWall = {
  restitution: 0.3,
  /** How much the rebound speed wanders, ± fraction. */
  jitter: 0.5,
  /** Fraction of the along-wall and vertical speed kept. */
  damp: 0.6,
};

/** The net's top cord: a ball crossing within `band` of it pops up and may roll over. */
export const netCord = {
  band: 0.05,
  /** Fraction of the forward speed kept. */
  keepSpeed: 0.35,
  /** Upward speed added, m/s. */
  kick: 1.5,
  passChance: 0.5,
};

export const sideWallRestitution = 0.65;
/** A ball flying into the stands drops in front of them, keeping this share of its speed along the floor. */
export const standsRebound = 0.2;
export const backWallRestitution = 0.7;

/**
 * Glass panes: a ball faster than `crackSpeed` m/s straight into one cracks it, taking
 * (speed - crackSpeed) / (breakSpeed - crackSpeed) of its strength of 1: one ball at `breakSpeed`
 * breaks a whole pane. A broken pane lets the ball through with `throughSpeed` of its speed. A
 * pane struck trembles for `trembleTime` s × speed / crackSpeed, at most `trembleTime` s.
 */
export const glass = {
  crackSpeed: 13,
  breakSpeed: 18,
  throughSpeed: 0.6,
  trembleTime: 0.6,
};

export const netHit = {
  /** How far the ball is pushed away from the net after touching it. */
  pushOut: 0.06,
  rebound: 0.15,
  dampX: 0.4,
  dampUp: 0.3,
};

const framesPerSecond = 60;

export const physicsClock = {
  /** Overall game slowdown relative to real time. */
  gameSpeed: 0.85,
  maxFrameDeltaTime: 0.05,
  /** Physics substeps per frame — so the ball doesn't tunnel through the racket and net. */
  substeps: 4,
};

/** Trajectory look-ahead used by the bots. */
export const prediction = {
  stepTime: 1 / framesPerSecond,
  interceptSteps: 220,
  landingSteps: 240,
};
