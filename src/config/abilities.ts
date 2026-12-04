// Super abilities: each player gets one at random for the match. Using it costs mana and starts
// its cooldown.

/** A player's mana: up to `max`, refilling at `regenPerSecond`; a match starts with `startShare` of it. */
export const manaSpec = { max: 100, regenPerSecond: 1.5, startShare: 0.5 };
/** Mana an ability costs. */
export const abilityCost = {
  powerShot: 40,
  stomp: 60,
  curveShot: 30,
  heavyShot: 30,
  fireBall: 35,
  decoy: 45,
  freeze: 40,
  manaDrain: 20,
  timeSlow: 60,
  dash: 20,
  shield: 50,
  longArms: 35,
  anthem: 50,
  berserk: 50,
};
/** Time before an ability can be used again, s. */
export const abilityCooldown = {
  powerShot: 30,
  stomp: 15,
  curveShot: 15,
  heavyShot: 15,
  fireBall: 20,
  decoy: 25,
  freeze: 20,
  manaDrain: 20,
  timeSlow: 30,
  dash: 6,
  shield: 30,
  longArms: 20,
  anthem: 40,
  berserk: 30,
};

/**
 * The power shot: armed by the ability key, it fires on the player's next hit. It flies
 * `speedScale` times faster with heavy topspin, at the angle between `minAngle` and `maxAngle`
 * degrees that lands it where the same hit would without it (within `landingTolerance` m), but
 * at least `minDepth` m past the net. Where no angle does (a low ball must rise over the net),
 * it tries `speedBackoff` slower at a time. It flies true (its spread is multiplied by
 * `errorScale`), and whoever returns it has their spread multiplied by `returnErrorScale`.
 * The game stops for `hitStop` s as it is hit.
 */
export const powerShot = {
  speedScale: 1.5,
  speedBackoff: 0.1,
  /** Heavy topspin: it pulls the fast ball down into the court. */
  spin: 1,
  minAngle: -15,
  maxAngle: 35,
  landingTolerance: 0.4,
  minDepth: 7,
  errorScale: 0,
  returnErrorScale: 2.5,
  hitStop: 0.12,
};

/**
 * The stomp: the player hops and lands `windUp` s after the key. On the landing the opponents
 * stand stunned for `stunTime` s, then the court keeps shaking under them for `shakeTime` s more,
 * and each of their swings meanwhile misses the ball with `whiffChance`.
 */
export const stomp = { windUp: 0.3, stunTime: 0.5, shakeTime: 2, whiffChance: 0.35 };

/**
 * The curve shot (armed for the next hit): until its first bounce the ball is pushed sideways,
 * toward the middle of the court, at `acceleration` m/s². The bots and the landing hint don't
 * see it coming: they predict the ball as if it flew straight.
 */
export const curveShot = { acceleration: 4.5 };

/**
 * The heavy shot (armed for the next hit): a drop shot `depth` m past the net along `trajectory`;
 * the ball flies its `weight` times heavier until its first bounce, when it dies: its rebound is
 * that many times lower.
 */
export const heavyShot = {
  depth: 2,
  trajectory: { angle: 30, speedAtZero: 5, speedAtFull: 24, spin: 0, weight: 2.2 },
};

/** The fire ball (armed for the next hit): whoever returns it has their spread multiplied by `returnErrorScale`. */
export const fireBall = { returnErrorScale: 3 };

/**
 * The decoy (armed for the next hit): a fake ball flies with the real one, aimed as far to the
 * other side of the middle, at least `minApart` m from the real aim, and vanishes on its first
 * touch. With `foolChance` the opponents run for the fake for the first `foolTime` s.
 */
export const decoy = { minApart: 2.5, foolChance: 0.5, foolTime: 0.4 };

/** The freeze: the opponents move `speedScale` as fast for `time` s. */
export const freeze = { speedScale: 0.5, time: 3 };

/** The mana drain: takes up to `amount` mana from each opponent and gives it to the player. */
export const manaDrain = { amount: 25 };

/**
 * The time slow: for `time` s the whole game runs at `scale` of its speed, but the player who
 * slowed it moves as fast as ever.
 */
export const timeSlow = { scale: 0.4, time: 2.5 };

/**
 * The dash: the player shoots up to `distance` m toward the ball in `time` s. A bot dashes when
 * the spot it runs for is farther than `botMinDistance` m.
 */
export const dash = { distance: 3, time: 0.15, botMinDistance: 2 };

/**
 * The shield over the player's court half, for `time` s or until it saves a ball: one that would
 * bounce there a second time is lobbed back from `liftZ` m high, `depth` m past the net.
 */
export const shield = { time: 8, liftZ: 0.4, depth: 7 };

/** The long arms: the player's reach is `reachScale` times longer for `time` s. */
export const longArms = { reachScale: 1.6, time: 5 };

/**
 * The anthem: the stands roar as for a rally of `crowdHits` hits; the partner gets `mana` and their
 * ability is off cooldown at once. Not dealt in singles.
 */
export const anthem = { mana: 40, crowdHits: 10, cheerTime: 1.5 };

/**
 * The berserk rage: for `time` s every hit is a lesser power shot, `speedScale` times faster
 * with its spread multiplied by `errorScale`.
 */
export const berserk = { time: 6, speedScale: 1.25, errorScale: 1.5 };

/** A bot uses its ready ability when it makes sense, with this chance a second. */
export const botAbilityChance = 0.8;
