/** Maximum distance from player to ball at which a hit is possible. */
export const reach = 1.15;
/**
 * A racket held up overhead reaches this high, m, and a jump adds up to `maxJump`. A higher ball
 * can't be reached: the player has to step back to where it comes down.
 */
export const racketReachZ = 1.3;
export const maxJump = 0.3;
export const hitMaxZ = racketReachZ + maxJump;
/** A ball is met at least this high: a lower one still rising is let climb to it, m. */
export const comfortZ = 0.5;
/** Ideal distance to the ball: the further from it, the less accurate the hit. */
export const sweetSpot = 0.55;
export const swingTime = 0.3;
/** Fraction of the swing at which the racket meets the ball: a bot starts its swing this far ahead. */
export const swingContact = 0.5;
/** How much of the swing is left once the racket has met the ball, s. */
export const swingRemainingAfterContact = swingTime * (1 - swingContact);
/** Running to the ball, a player takes the racket back over this long before the swing, s. */
export const preparationTime = 0.25;
/** A ball met below this height is played with the knees bent deep, m. */
export const lowBallZ = 0.75;
/** How long a player struck by the ball, or having run into the net, shows it, s. */
export const flinch = { bodyHitTime: 1.2, netTouchTime: 1.2 };
/**
 * Going to the places for the next serve: at `speed` m/s at least, faster if needed to be there in
 * `arriveTime` s; the serve starts after `maxTime` s at the latest.
 */
export const serveWalk = { speed: 2.5, arriveTime: 1.3, maxTime: 1.5, arriveDistance: 0.05 };
/**
 * After the match: from `netAt` s everyone walks to the net; from `trophyAt` s the winners come to the middle of their half, `fromNet` m from
 * the net and `apart` m from each other, and lift the trophy once within `arriveSlack` m of it; the
 * results show from `panelAt` s.
 */
export const ceremony = {
  netAt: 2,
  trophyAt: 4.5,
  panelAt: 8,
  fromNet: 3,
  apart: 1,
  arriveSlack: 0.3,
};
/**
 * Before a demo match the players come in from beside the court, `entranceFromNet` m from the net,
 * `queueGap` m behind one another, walking at `speed` m/s. From `shakeAt` s they shake hands across
 * the net, the pairs `apart` m from each other and the opponents `handReach` m to either side; from
 * `warmUpAt` s they warm up `warmUpFromNet` m from the net, a practice swing every
 * `practiceSwingPeriod` s,
 * until `endAt` s.
 */
export const intro = {
  entranceFromNet: 0.7,
  queueGap: 0.6,
  speed: 3.2,
  shakeAt: 3,
  warmUpAt: 4.8,
  endAt: 8,
  apart: 2.4,
  handReach: 0.4,
  warmUpFromNet: 3,
  practiceSwingPeriod: 1.1,
};
/** After a swing that misses the ball the player is carried on by it, then looks at the racket, s. */
export const missTime = 0.6;
/** A ball farther than `minDistance` is reached with a lunge: the body leans toward it, up to `maxOffset` m. */
export const lunge = { minDistance: 0.75, maxOffset: 0.45 };
/**
 * Partners in each other's way. Their bodies keep `bodyDistance` m apart; running into each other
 * faster than `minSpeed` m/s they bump. A racket meeting the ball with the partner closer than
 * `racketDistance` m clips them, and the shot spreads `errorScale` times wider. A bumped player
 * can't hit for `staggerTime` s, the body jolting up to `jolt` m away from the partner and back;
 * they knock together `contactZ` m above the floor.
 */
export const bump = {
  bodyDistance: 0.5,
  minSpeed: 2,
  racketDistance: 1,
  errorScale: 3,
  staggerTime: 0.35,
  jolt: 0.2,
  contactZ: 1.1,
};
/** The ball touching a player's body loses them the point. The hitting team is safe for `hitterGrace` s after the hit. */
export const bodyHit = { radius: 0.25, height: 1.1, hitterGrace: 0.25 };
/** Closer than this, a ball flying into a player is played at once, not to be hit by it, m. */
export const selfDefenseDistance = 0.4;
/** Time to charge a hit to full power, s. Holding the key builds power; releasing it hits. */
export const chargeTime = 0.8;

export const human = {
  /** Speed across the court, m/s. */
  speedX: 5.2,
  /** Speed along the court: faster than sideways, since perspective shrinks depth on screen. */
  speedY: 7,
  /** Base shot spread for human players, meters. */
  aimError: 0.35,
  /** Extra spread per meter of deviation from sweetSpot. */
  offCenterError: 0.45,
  /** Spread of the hit power (0..1 scale) times the situation multiplier: the shot falls short or long. */
  powerError: 0.18,
  /** Aiming at humanAim.maxOffset from the center multiplies the spread by 1 + angleRisk. */
  angleRisk: 3,
  /** After pressing hit the player steps to the ball on their own only from this close to it, m. */
  assistRadius: 1.5,
};

/**
 * Every player, human or bot, takes `accelerationTime` s to reach the top speed from a standstill
 * and `brakingTime` s to stop from it.
 */
export const inertia = { accelerationTime: 0.3, brakingTime: 0.2 };

/**
 * Stride cycles (two steps each) a second: from `standing` as the player sets off up to
 * `topSpeed` at the human's top speed — the faster the run, the quicker the steps.
 */
export const strideRate = { standing: 0.5, topSpeed: 2.4 };

/**
 * Running at `minSpeed` m/s or faster the player turns the way they run: forward at once,
 * sideways or backward after `turnDelay` s instead of shuffling or stepping back.
 */
export const sprint = { turnDelay: 0.25, minSpeed: 2.5 };

/** How long a shout stays above the player's head, s. */
export const shoutTime = 1;
/**
 * After a point everyone reacts to it, each picking one of `reactionVariants` ways; a rally of
 * `longRallyHits` leaves the losers out of breath. A partner consoles at `consoleSpeed` m/s from
 * `consoleDistance` m; a knee slide goes up to `kneeSlide.distance` m. After the match everyone
 * walks to the net at `walkSpeed` m/s to tap rackets with the opponent across it.
 */
export const celebration = {
  walkSpeed: 2.5,
  /** Divides evenly by the length of every list of reactions, so that each is as likely. */
  reactionVariants: 60,
  longRallyHits: 8,
  /** After an own error the partner comes to console, except once in this many. */
  consoleSkipPeriod: 4,
  consoleSpeed: 4,
  consoleDistance: 0.6,
  kneeSlide: { time: 0.6, speed: 3.5, distance: 1.2 },
};

/**
 * On the way to the next serve, after `chance` of the points, trusting partners meet `distance` m apart,
 * reaching out from `reachDistance` m, and high-five, holding it `holdTime` s, `contactZ` m up.
 */
export const highFive = {
  chance: 0.65,
  distance: 0.6,
  reachDistance: 1.6,
  holdTime: 0.4,
  contactZ: 1.1,
};

/** How close a player can get to the wall and the net. */
export const wallMargin = 0.3;
export const netMargin = 0.4;
/** How far past a side wall a player can run, through its opening, m: short of the stands. */
export const besideCourtReach = 1.4;
/**
 * The dive: a low ball (below `maxZ` m) that will pass the player no farther than `reach` m is
 * met in a dive: the player flies up to `distance` m in `time` s, then lies for `lieTime` s
 * unable to move or hit, getting up over the last `riseTime` s.
 */
export const dive = {
  reach: 2.05,
  time: 0.25,
  distance: 1.6,
  lieTime: 0.8,
  riseTime: 0.4,
  maxZ: 1.2,
};
/**
 * A body on the floor reaches `ahead` m from the hips with the racket stretched out, `head` m with
 * the head, and `behind` m with the feet, and keeps `clearance` m off the walls and the net: it turns
 * to lie along them. If less than `minAlong` (the cosine of the turn) of the fall would be left, a
 * wall is sat down against instead. Landing from a dive it keeps `slideShare` of the speed and
 * slides, slowed by `friction` m/s².
 */
export const fall = {
  ahead: 1.1,
  head: 0.8,
  behind: 0.4,
  clearance: 0.1,
  minAlong: 0.3,
  slideShare: 0.35,
  friction: 10,
};
/**
 * A dive into the partner knocks them off their feet: they slide away at `speed` m/s and lie for
 * `lieTime` s. Partners diving into each other stop `diversDistance` m apart. Bodies on the floor closer than `touchDistance` m lie one on the other: the upper
 * gets up after `upperLieTime` s, the lower `lowerDelay` s later. Anyone up is kept off a lying
 * body, moved away at up to `stepOffSpeed` m/s.
 */
export const knockDown = {
  speed: 1.5,
  lieTime: 0.8,
  diversDistance: 0.8,
  touchDistance: 0.35,
  upperLieTime: 0.6,
  lowerDelay: 0.2,
  stepOffSpeed: 3,
};

/**
 * A player reaching the net still running into it at `minSpeed` m/s or faster touches it and
 * loses the point; slower, the net only stops them.
 */
export const netTouch = { minSpeed: 3 };

/**
 * Running into a wall at `minSpeed` m/s or faster the player braces against it for `time` s: it
 * costs nothing, the wall only stops them.
 */
export const wallTouch = { minSpeed: 2.5, time: 0.35 };

/**
 * Strength, 1 to 0, spent in a rally by every meter run, an overhead stroke and a dive; some of it
 * comes back after each point, most after a set. Below `tiredBelow` the player runs slower and hits
 * wider, down to `minSpeedScale` and up to `maxErrorScale` with none left; below `shownBelow` it
 * shows.
 */
export const stamina = {
  perMeter: 0.003,
  overhead: 0.02,
  dive: 0.05,
  pointRecovery: 0.036,
  setRecovery: 0.8,
  tiredBelow: 0.5,
  minSpeedScale: 0.85,
  maxErrorScale: 1.35,
  shownBelow: 0.35,
};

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

/**
 * The partner of the hitter ducks under a ball about to pass over them: closer than `distance` m,
 * within `leadTime` s, lower than `maxZ` m (one below `bodyHit.height` would strike them). They stay
 * down `holdTime` s after it.
 */
export const duck = { distance: 0.5, leadTime: 0.3, maxZ: 2, holdTime: 0.15 };
/**
 * A ball below `maxZ` m that got past the player, `minBehind` m farther from the net and no more than
 * `maxSide` m aside, caught up with running back at `minSpeed` m/s or faster, is hit between the legs.
 */
export const tweener = { maxZ: 0.8, minSpeed: 3.5, minBehind: 0.3, maxSide: 0.35 };
/**
 * What trusting partners do together after a point, going to each other at `speed` m/s from up to
 * `maxDistance` m. One left on the floor waits up to `helpWait` s for a hand, given from `helpReach` m
 * beyond the head; once they are up the partner is `patDistance` m away. After `joyChance` of the games won they jump chest to chest or hug, `joyDistance` m apart.
 */
export const pairMoment = {
  speed: 4,
  maxDistance: 4,
  helpWait: 1.1,
  helpReach: 1,
  patDistance: 0.6,
  joyChance: 0.6,
  joyDistance: 0.54,
  arriveSlack: 0.2,
};
/**
 * Before a new point the ball rolls to the server's place in `rollTime` s, `aside` m to the racket's
 * side of them; they scoop it up with the racket over to the free hand in `time` s.
 */
export const ballPickup = { rollTime: 0.9, aside: 0.45, time: 0.5 };
/** One who hit a ball called out argues with the umpire once in this many. */
export const arguePeriod = 3;
