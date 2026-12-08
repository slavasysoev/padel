// Super abilities: each player takes one of each kind to the match: an attack, a defense and a
// control. Using one costs mana, shared by the three, and starts its own cooldown. They counter
// each other as rock, paper, scissors: an attack (a shot ability or the rage) keeps its player
// focused against control; control breaks defense; defense stops attacks.

/** A player's mana: up to `max`, refilling at `regenPerSecond`; a match starts with `startShare` of it. */
export const manaSpec = { max: 100, regenPerSecond: 1.5, startShare: 0.5 };
/** Mana an ability costs, in singles and in doubles (balanced apart: `npm run balance`). */
export const abilityCost = {
  singles: {
    powerShot: 48,
    stomp: 35,
    curveShot: 10,
    heavyShot: 48,
    fireBall: 52,
    decoy: 17,
    freeze: 24,
    manaDrain: 30,
    timeSlow: 22,
    dash: 25,
    shield: 27,
    longArms: 16,
    anthem: 35,
    berserk: 14,
    bubble: 20,
    secondWind: 35,
    silence: 8,
    gust: 37,
  },
  doubles: {
    powerShot: 100,
    stomp: 43,
    curveShot: 23,
    heavyShot: 25,
    fireBall: 66,
    decoy: 12,
    freeze: 17,
    manaDrain: 52,
    timeSlow: 17,
    dash: 19,
    shield: 35,
    longArms: 5,
    anthem: 23,
    berserk: 25,
    bubble: 20,
    secondWind: 10,
    silence: 12,
    gust: 38,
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
    dash: 14,
    shield: 30,
    longArms: 15,
    anthem: 30,
    berserk: 15,
    bubble: 18,
    secondWind: 22,
    silence: 25,
    gust: 18,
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
    longArms: 12,
    anthem: 30,
    berserk: 20,
    bubble: 18,
    secondWind: 12,
    silence: 25,
    gust: 18,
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
  returnErrorScale: 3.2,
  doublesReturnErrorScale: 1.5,
  hitStop: 0.12,
};

/**
 * The stomp: the player hops and lands `windUp` s after the key. On the landing the opponents
 * stand stunned for `stunTime` s, then the court keeps shaking under them for `shakeTime` s more,
 * and each of their swings meanwhile misses the ball with `whiffChance`. The landing also shatters
 * the opponents' shield and ends their time slow.
 */
export const stomp = { windUp: 0.3, stunTime: 0.6, shakeTime: 1.5, whiffChance: 0.35 };

/**
 * The curve shot (armed for the next hit): it flies as planned, and its first bounce kicks it out
 * toward the side at `kickSpeed` m/s. The bots don't see it coming: they predict the ball as if it bounced straight.
 * Whoever returns it has their spread multiplied by `returnErrorScale`.
 */
export const curveShot = { kickSpeed: 2, returnErrorScale: 2.2 };

/**
 * The heavy shot (armed for the next hit): a dejada `depth` m past the net along `trajectory`,
 * its aim moved `towardMiddle` of the way to the middle; the ball flies its `weight` times heavier
 * until its first bounce, when it dies: its rebound is that many times lower. Whoever returns it has
 * their spread multiplied by `returnErrorScale`.
 */
export const heavyShot = {
  depth: 2.5,
  towardMiddle: 0.2,
  returnErrorScale: 2.3,
  trajectory: { angle: 30, speedAtZero: 5, speedAtFull: 24, spin: 0, weight: 2.2 },
};

/** The fire ball (armed for the next hit): whoever returns it has their spread multiplied by `returnErrorScale`. */
export const fireBall = { returnErrorScale: 3.3 };

/**
 * The decoy (armed for the next hit): a fake ball flies with the real one, aimed as far to the
 * other side of the middle, at least `minApart` m from the real aim, and vanishes on its first
 * touch. With `foolChance` the opponents run for the fake for the first `foolTime` s.
 */
export const decoy = { minApart: 2.5, foolChance: 0.7, foolTime: 0.55 };

/** The freeze: the opponents move `speedScale` as fast for `time` s; their long arms and dash end. */
export const freeze = { speedScale: 0.35, time: 4 };

/**
 * The mana drain: takes up to `amount` mana from each opponent and gives it to the player; from
 * an opponent whose defense ability is off cooldown `defenseScale` times more.
 */
export const manaDrain = { amount: 12, defenseScale: 1.5 };

/**
 * The time slow: for `time` s the whole game runs at `scale` of its speed, but the player who
 * slowed it moves as fast as ever.
 */
export const timeSlow = { scale: 0.4, time: 4 };

/**
 * The dash: the player shoots up to `distance` m toward the ball in `time` s.
 */
export const dash = { distance: 3, time: 0.15 };

/**
 * The shield over the player's court half, for `time` s or until it saves a ball: one that would
 * bounce there a second time is lobbed back from `liftZ` m high, `depth` m past the net. Saving
 * a shot ability's ball does not use it up.
 */
export const shield = { time: 7, liftZ: 0.4, depth: 7 };

/** The long arms: the player's reach is `reachScale` times longer for `time` s. */
export const longArms = { reachScale: 1.8, time: 5 };

/**
 * The anthem: the stands roar as for a rally of `crowdHits` hits; the partner gets `mana` and their
 * abilities are off cooldown at once. Not for singles.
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
  returnErrorScale: { start: 2.4, end: 4 },
  doublesReturnErrorScale: { start: 1, end: 1.4 },
};

/** The bubble: until its next hit the ball flies the same path, but at `pace` of its speed. */
export const bubble = { pace: 0.6 };

/**
 * The second wind: the player is as strong as at the start of the match, shakes off a freeze and a
 * stomp, and runs `speedScale` times faster for `time` s.
 */
export const secondWind = { speedScale: 1.35, time: 5 };

/**
 * The silence: the opponents' armed shots and rage are gone, and none of their abilities is ready
 * sooner than in `time` s.
 */
export const silence = { time: 14 };

/** The gust blows the opponents up to `distance` m away from the ball in `time` s. */
export const gust = { distance: 2.5, time: 0.3 };

/** How long a player's body shows the ability being used, s. */
export const castTime = 0.5;

/**
 * A bot uses its ready ability when it makes sense, this many times a second on average: an `urgent`
 * one, which decides the ball in play, soon; any other, good for almost every ball, now and then.
 */
export const botAbilityChance = { urgent: 8, other: 0.2 };
