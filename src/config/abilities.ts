// Super abilities: each player gets one at random for the match. Using it costs mana and starts
// its cooldown. They counter each other as rock, paper, scissors: an attack (a shot ability or the
// rage) keeps its player focused against control; control breaks defense; defense stops attacks.

/** A player's mana: up to `max`, refilling at `regenPerSecond`; a match starts with `startShare` of it. */
export const manaSpec = { max: 100, regenPerSecond: 1.5, startShare: 0.5 };
/** Mana an ability costs, in singles and in doubles (balanced apart: `npm run balance`). */
export const abilityCost = {
  singles: {
    powerShot: 75,
    stomp: 95,
    curveShot: 5,
    heavyShot: 55,
    fireBall: 75,
    decoy: 20,
    freeze: 75,
    manaDrain: 20,
    timeSlow: 10,
    dash: 20,
    shield: 75,
    longArms: 20,
    anthem: 35,
    berserk: 10,
  },
  doubles: {
    powerShot: 100,
    stomp: 95,
    curveShot: 15,
    heavyShot: 55,
    fireBall: 75,
    decoy: 8,
    freeze: 45,
    manaDrain: 30,
    timeSlow: 10,
    dash: 10,
    shield: 55,
    longArms: 8,
    anthem: 20,
    berserk: 40,
  },
};
/** Time before an ability can be used again, s, in singles and in doubles. */
export const abilityCooldown = {
  singles: {
    powerShot: 30,
    stomp: 35,
    curveShot: 10,
    heavyShot: 15,
    fireBall: 20,
    decoy: 15,
    freeze: 25,
    manaDrain: 12,
    timeSlow: 20,
    dash: 8,
    shield: 30,
    longArms: 15,
    anthem: 30,
    berserk: 15,
  },
  doubles: {
    powerShot: 30,
    stomp: 25,
    curveShot: 15,
    heavyShot: 15,
    fireBall: 20,
    decoy: 15,
    freeze: 25,
    manaDrain: 12,
    timeSlow: 20,
    dash: 3,
    shield: 30,
    longArms: 15,
    anthem: 30,
    berserk: 20,
  },
};

/**
 * The power shot: armed by the ability key, it fires on the player's next hit. It flies
 * `speedScale` times faster with heavy topspin, at the angle between `minAngle` and `maxAngle`
 * degrees that lands it where the same hit would without it (within `landingTolerance` m), but
 * at least `minDepth` m past the net. Where no angle does (a low ball must rise over the net),
 * it tries `speedBackoff` slower at a time. It flies true (its spread is multiplied by
 * `errorScale`), and whoever returns it has their spread multiplied by `returnErrorScale`
 * (`doublesReturnErrorScale` in doubles, where a partner covers the court).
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
  doublesReturnErrorScale: 1.5,
  hitStop: 0.12,
};

/**
 * The stomp: the player hops and lands `windUp` s after the key. On the landing the opponents
 * stand stunned for `stunTime` s, then the court keeps shaking under them for `shakeTime` s more,
 * and each of their swings meanwhile misses the ball with `whiffChance`. The landing also shatters
 * the opponents' shield and ends their time slow.
 */
export const stomp = { windUp: 0.3, stunTime: 0.4, shakeTime: 1.5, whiffChance: 0.25 };

/**
 * The curve shot (armed for the next hit): it flies as planned, and its first bounce kicks it out
 * toward the side at `kickSpeed` m/s. The bots don't see it coming: they predict the ball as if it bounced straight.
 * Whoever returns it has their spread multiplied by `returnErrorScale`.
 */
export const curveShot = { kickSpeed: 2, returnErrorScale: 1.6 };

/**
 * The heavy shot (armed for the next hit): a drop shot `depth` m past the net along `trajectory`,
 * its aim moved `towardMiddle` of the way to the middle; the ball flies its `weight` times heavier
 * until its first bounce, when it dies: its rebound is that many times lower.
 */
export const heavyShot = {
  depth: 2,
  towardMiddle: 0.5,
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

/** The freeze: the opponents move `speedScale` as fast for `time` s; their long arms and dash end. */
export const freeze = { speedScale: 0.5, time: 2.5 };

/**
 * The mana drain: takes up to `amount` mana from each opponent and gives it to the player; from
 * an opponent with a defense ability `defenseScale` times more.
 */
export const manaDrain = { amount: 20, defenseScale: 1.5 };

/**
 * The time slow: for `time` s the whole game runs at `scale` of its speed, but the player who
 * slowed it moves as fast as ever.
 */
export const timeSlow = { scale: 0.4, time: 4 };

/**
 * The dash: the player shoots up to `distance` m toward the ball in `time` s. A bot dashes when
 * the spot it runs for is farther than `botMinDistance` m.
 */
export const dash = { distance: 3, time: 0.15, botMinDistance: 2 };

/**
 * The shield over the player's court half, for `time` s or until it saves a ball: one that would
 * bounce there a second time is lobbed back from `liftZ` m high, `depth` m past the net. Saving
 * a shot ability's ball does not use it up.
 */
export const shield = { time: 7, liftZ: 0.4, depth: 7 };

/** The long arms: the player's reach is `reachScale` times longer for `time` s. */
export const longArms = { reachScale: 1.6, time: 5 };

/**
 * The anthem: the stands roar as for a rally of `crowdHits` hits; the partner gets `mana` and their
 * ability is off cooldown at once. Not dealt in singles.
 */
export const anthem = { mana: 55, crowdHits: 10, cheerTime: 1.5 };

/**
 * The berserk rage: for `time` s every hit is a power shot that grows as the rage does: from its
 * `start` to its `end` value, its speed is multiplied by `speedScale`, its spread by `errorScale`,
 * and whoever returns it has their spread multiplied by `returnErrorScale` (`doublesReturnErrorScale`
 * in doubles, where a partner covers the court).
 */
export const berserk = {
  time: 8,
  speedScale: { start: 1.2, end: 1.8 },
  errorScale: { start: 1, end: 0 },
  returnErrorScale: { start: 1.5, end: 4 },
  doublesReturnErrorScale: { start: 1, end: 1.4 },
};

/** How long a player's body shows the ability being used, s. */
export const castTime = 0.5;

/** A bot uses its ready ability when it makes sense, with this chance a second. */
export const botAbilityChance = 0.8;
