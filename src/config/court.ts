export const courtWidth = 10;
export const courtLength = 20;
export const centerX = courtWidth / 2;
export const netY = courtLength / 2;
export const netHeight = 0.9;

/** Distance from the net to the service line. */
export const serviceDistance = 6.95;

export const backWallHeight = 4;
export const sideWallHeight = 3;

/** Length of the glass sections of the side walls near the back lines (beyond — chain-link mesh). */
export const sideGlassLength = 4;

/**
 * The opening in both side walls at the net, the net in its middle: `halfWidth` m to each side of
 * the net, `height` m high, with the mesh going on above it. A ball gone out over the walls after its bounce stays in play
 * outside, and the players run out through it to play the ball back.
 */
export const sideOpening = { halfWidth: 1.4, height: 2 };

/** Tolerance for "ball on the line": such a ball counts as in. */
export const lineTolerance = 0.05;
