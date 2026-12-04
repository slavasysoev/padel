/** Maximum distance from player to ball at which a hit is possible. */
export const reach = 1.15;
/** Balls above this height can't be reached. */
export const hitMaxZ = 2.6;
/** Ideal distance to the ball: the further from it, the less accurate the hit. */
export const sweetSpot = 0.55;
export const swingTime = 0.3;
/** Fraction of the swing at which the racket meets the ball: a bot starts its swing this far ahead. */
export const swingContact = 0.5;
/** A ball farther than `minDistance` is reached with a lunge: the body leans toward it, up to `maxOffset` m. */
export const lunge = { minDistance: 0.75, maxOffset: 0.45 };
/** The ball touching a player's body loses them the point. The hitting team is safe for `hitterGrace` s after the hit. */
export const bodyHit = { radius: 0.25, height: 1.8, hitterGrace: 0.25 };
/** Time to charge a hit to full power, s. Holding the key builds power; releasing it hits. */
export const chargeTime = 1.0;

export const human = {
  /** Speed across the court, m/s. */
  speedX: 5.2,
  /** Speed along the court: faster than sideways, since perspective shrinks depth on screen. */
  speedY: 7,
  /** Time to reach full speed from a standstill, or to stop from it, s. */
  accelerationTime: 0.08,
  /** Base shot spread for human players, meters. */
  aimError: 0.35,
  /** Extra spread per meter of deviation from sweetSpot. */
  offCenterError: 0.45,
};

/**
 * Moving mostly across the court at `minSpeed` m/s or faster for longer than `turnDelay` s, the
 * player turns side-on and runs instead of shuffling.
 */
export const runAcross = { turnDelay: 0.25, minSpeed: 2.5 };

/** How long a shout stays above the player's head, s. */
export const shoutTime = 1;
/**
 * After a point the winners cheer for `cheerTime` s, then walk to their partner at `walkSpeed`
 * m/s and high-five from `highFiveDistance` m. After the match everyone walks to the net to tap
 * rackets with the opponent across it.
 */
export const celebration = { cheerTime: 0.7, walkSpeed: 2.5, highFiveDistance: 0.7 };

/** How close a player can get to the wall and the net. */
export const wallMargin = 0.3;
export const netMargin = 0.4;

/** Player positions. Y distances are measured from the net or the back line. */
export const positions = {
  startFromNet: 6,
  homeFromNetSingles: 6.5,
  homeFromNetDoubles: 5.5,
  /** Lanes for the pair's players: left and right. */
  laneLow: 2.5,
  laneHigh: 7.5,

  serverFromCenter: 1.6,
  serverFromBaseline: 1.8,
  serverPartnerFromNet: 3.2,

  receiverFromCenter: 2.3,
  receiverFromBaseline: 1.2,
  receiverPartnerFromNet: 5.5,
};
