// Camera effects: leaning toward the ball, shake on hits, and the replay of long rallies.

/** The camera leans toward the ball: the world is drawn with a margin it can pan within, pixels. */
export const cameraPan = {
  marginX: 24,
  marginY: 12,
  /** Fraction of the ball's offset from the screen center the camera follows. */
  followX: 0.15,
  followY: 0.1,
  /** How quickly the camera catches up, 1/s. */
  rate: 2.5,
  /** Clouds move by this fraction of the pan: they are far away. */
  cloudParallax: 0.3,
};

/** Shake amplitude (pixels) and duration (s). */
export const cameraShake = {
  hit: { amplitude: 1, duration: 0.08 },
  point: { amplitude: 3, duration: 0.28 },
  powerShot: { amplitude: 4, duration: 0.3 },
  /** Kept up every frame while the court shakes under someone after a stomp. */
  quake: { amplitude: 2, duration: 0.05 },
};

/** Slow-motion close-up of the end of a long rally, before the score changes. */
export const replay = {
  /** Rallies with at least this many returns are replayed. */
  minHits: 6,
  /** How much of the rally's end is shown, s of game time. */
  duration: 2.6,
  /** The last seconds of it come after the point is decided. */
  tail: 0.6,
  speed: 0.6,
  /** Integer zoom keeps the pixels square. */
  zoom: 2,
  /** How quickly the close-up follows the ball, 1/s. */
  focusRate: 4,
  /** The close-up is centered slightly above the ball, pixels. */
  focusLift: 12,
};
