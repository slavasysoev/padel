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

export const sideWallRestitution = 0.65;
export const backWallRestitution = 0.7;

export const netHit = {
  /** How far the ball is pushed away from the net after touching it. */
  pushOut: 0.06,
  rebound: 0.15,
  dampX: 0.4,
  dampUp: 0.3,
};

const framesPerSecond = 60;

export const sim = {
  /** Overall game slowdown relative to real time. */
  gameSpeed: 0.85,
  maxFrameDeltaTime: 0.05,
  /** Physics substeps per frame — so the ball doesn't tunnel through the racket and net. */
  substeps: 4,
};

/** Trajectory look-ahead used by the bots and by the landing hint. */
export const prediction = {
  stepTime: 1 / framesPerSecond,
  interceptSteps: 220,
  landingSteps: 240,
};

/** Initial shot velocity solver (see solveShot). */
export const shotSolver = {
  minDistance: 0.5,
  iterations: 60,
  /** Factor by which flight time is extended until the ball clears the net. */
  timeGrowth: 1.05,
};
