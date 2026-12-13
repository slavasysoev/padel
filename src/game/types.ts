import type { BotStyle, BotTraits } from '../config/bots.js';
import type { SoundName } from '../config/sounds.js';
import type { Feed } from '../config/training.js';
import type { Controls } from '../input/controls.js';
import type { Position, Position3D } from '../utils/geometry.js';

/** The left wall is at x = 0. */
export const WallSide = { Left: -1, Right: 1 } as const;
export type WallSide = (typeof WallSide)[keyof typeof WallSide];

/** 0 — the player's team (bottom), 1 — the bots (top). */
export const Team = { First: 0, Second: 1 } as const;
export type Team = (typeof Team)[keyof typeof Team];
/** A value for each team, indexed by it. */
export type PerTeam<T> = [T, T];
/** Points or games of both teams, by team. */
export type Score = [number, number];

export const GameMode = {
  Singles: 0,
  DoublesWithBot: 1,
  Training: 2,
} as const;
export type GameMode = (typeof GameMode)[keyof typeof GameMode];

export type Ball = {
  x: number;
  y: number;
  z: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  /** 1 — strong topspin (a rulo has more), −1 — strong backspin, relative to the direction of flight. */
  spin: number;
  /**
   * Until its first bounce: how many times heavier than normal it flies (a heavy shot; a por 4
   * flies lighter and kicks up higher off the floor), and the speed along x it gains on that
   * bounce, m/s (a curve shot's kick).
   */
  weight: number;
  kick: number;
  /** Out of play: gone over the back wall, through broken glass, into the stands or a wall from outside. */
  isOut: boolean;
  /**
   * The arena's gravity times the Earth's. A shot is launched slower, in proportion to its
   * square root, so that it flies the same arc, only slower: it floats.
   */
  gravityScale: number;
  /** How fast it goes along its path until the next hit: 1, or less in a bubble. */
  pace: number;
};

/**
 * What the ball did: bounced off the floor, struck a wall or the net; left the court beside it,
 * over a side wall or through its opening, still in play; went out of play, or into the stands.
 */
export const PhysicsEventType = {
  Floor: 'floor',
  Wall: 'wall',
  Net: 'net',
  Exit: 'exit',
  Out: 'out',
  Stands: 'stands',
} as const;
export type PhysicsEventType = (typeof PhysicsEventType)[keyof typeof PhysicsEventType];

/** The court's walls: the back walls at the far and the near end, and the side walls. */
export const CourtWall = {
  Far: 'far',
  Near: 'near',
  Left: 'left',
  Right: 'right',
} as const;
export type CourtWall = (typeof CourtWall)[keyof typeof CourtWall];

/** The wall the ball struck, and its speed straight into it, m/s. */
export type WallHit = { wall: CourtWall; impactSpeed: number };

/** Court half where the event happened. */
export type PhysicsEvent = { courtHalf: Team } & (
  | {
      type: typeof PhysicsEventType.Wall;
      wallHit: WallHit;
      /** The ball struck the chain-link mesh, not the glass. */
      isMesh: boolean;
    }
  | {
      type: typeof PhysicsEventType.Net;
      /** The ball's speed straight into the net, m/s. */
      netImpactSpeed: number;
      /** Which way along y the ball was going, 1 toward larger y, -1 toward smaller. */
      netDirection: number;
    }
  | {
      type: Exclude<PhysicsEventType, typeof PhysicsEventType.Wall | typeof PhysicsEventType.Net>;
    }
);

/** A point where the ball can be returned: position, time to reach it, and number of bounces by then. */
export type Intercept = {
  x: number;
  y: number;
  z: number;
  time: number;
  bounces: number;
  /** The ball has got past and flies into the team's own back glass: a bot plays it off it. */
  isContraparedBall: boolean;
};

export const BotState = {
  Home: 'home',
  Wait: 'wait',
  Chase: 'chase',
} as const;
export type BotState = (typeof BotState)[keyof typeof BotState];

/**
 * How the swing looks: an underhand serve, flat, sliced or kicked; an overhead bandeja, víbora or hooked gancho; a
 * jumping smash, por 4 or rulo; a short volley before the bounce; a lob lifted from below; a soft
 * dejada or chiquita; a sliced drive; a bajada down off the glass; a contrapared hit facing the
 * own glass; or any other hit.
 */
export const SwingStyle = {
  Ground: 'ground',
  Volley: 'volley',
  Serve: 'serve',
  ServeSlice: 'serveSlice',
  ServeKick: 'serveKick',
  Bandeja: 'bandeja',
  Vibora: 'vibora',
  Smash: 'smash',
  Rulo: 'rulo',
  Lob: 'lob',
  Dejada: 'dejada',
  Contrapared: 'contrapared',
  Slice: 'slice',
  Chiquita: 'chiquita',
  Bajada: 'bajada',
  PorCuatro: 'porCuatro',
  Gancho: 'gancho',
} as const;
export type SwingStyle = (typeof SwingStyle)[keyof typeof SwingStyle];

/**
 * A super ability. The shot ones are armed for the next hit: a power shot, a curve, a heavy
 * dejada, a fire ball, a decoy flying with the ball. The rest act at once: a stomp, a freeze, a
 * mana drain, a time slow, a dash, a shield, long arms, an anthem for the partner, a berserk rage, a
 * bubble around the ball, a second wind, a silence, a gust.
 */
export const Ability = {
  PowerShot: 'powerShot',
  Stomp: 'stomp',
  CurveShot: 'curveShot',
  HeavyShot: 'heavyShot',
  FireBall: 'fireBall',
  Decoy: 'decoy',
  Freeze: 'freeze',
  ManaDrain: 'manaDrain',
  TimeSlow: 'timeSlow',
  Dash: 'dash',
  Shield: 'shield',
  LongArms: 'longArms',
  Anthem: 'anthem',
  Berserk: 'berserk',
  Bubble: 'bubble',
  SecondWind: 'secondWind',
  Silence: 'silence',
  Gust: 'gust',
} as const;
export type Ability = (typeof Ability)[keyof typeof Ability];

/** A player takes one ability of each kind to a match. */
export const AbilityKind = {
  Attack: 'attack',
  Defense: 'defense',
  Control: 'control',
} as const;
export type AbilityKind = (typeof AbilityKind)[keyof typeof AbilityKind];
export type Loadout = Record<AbilityKind, Ability>;

/** The stroke key a hit is charged with: a drive (a smash overhead), a slice (a bandeja), a lob. */
export const StrokeKind = {
  Drive: 'drive',
  Slice: 'slice',
  Lob: 'lob',
} as const;
export type StrokeKind = (typeof StrokeKind)[keyof typeof StrokeKind];
/** The keys a stroke is played with: its key, and up (1) or down (−1) held. */
export type StrokeKeys = { stroke: StrokeKind; arc: number };

/** The kinds of serve (see `serve.kinds`). */
export const ServeKind = {
  Flat: 'flat',
  Slice: 'slice',
  Kick: 'kick',
} as const;
export type ServeKind = (typeof ServeKind)[keyof typeof ServeKind];

/** The challenges that are not a shot of a bot's style (see `BotTraits`): a flat serve, a serve's aim, a ball off the glass. */
export const ExtraChallenge = {
  ServeFlat: 'serveFlat',
  ServeCenter: 'serveCenter',
  ServeBody: 'serveBody',
  ServeWide: 'serveWide',
  Glass: 'glass',
} as const;
/** What a ball puts the player meeting it to. */
export type Challenge = keyof BotTraits | (typeof ExtraChallenge)[keyof typeof ExtraChallenge];

/** What a replay records of a player: where they are, how they run and swing. */
export type PlayerMotion = {
  x: number;
  y: number;
  /** Stride cycles run so far: grows with the speed, so the steps quicken as the player speeds up. */
  stridesRun: number;
  isMoving: boolean;
  /** Current velocity, m/s; builds up and dies down with the player's `inertia`. */
  velocityX: number;
  velocityY: number;
  /** The player slowed down on the last step. */
  isBraking: boolean;
  /** How long the player has been running at `sprint.minSpeed` or faster without slowing below it, s. */
  sprintElapsed: number;
  /** Time left until the swing animation ends, s. */
  swingRemaining: number;
  swingStyle: SwingStyle;
  /** The swing meets the ball on the side away from the racket arm, across the body. */
  isBackhand: boolean;
  /** Where the body leans during the swing toward a far ball, m from the feet; 0 — no lunge. */
  lungeX: number;
  lungeY: number;
  /** Height of the ball the swing meets, m: low — the knees bend deep, high — the player jumps. */
  contactZ: number;
  /** Struck by the ball, s; ran into the net, s. */
  bodyHitRemaining: number;
  netTouchRemaining: number;
  /** Braced against the wall run into, s; which one. */
  wallTouchRemaining: number;
  wallTouched: CourtWall;
  /** Bumped by the partner: the body jolts away and the player can't hit, s. */
  bumpRemaining: number;
  /** Flying in a dive, s; then lying on the floor, s, and for how long already; the way the body fell, a unit vector across the court. */
  diveRemaining: number;
  lieRemaining: number;
  lieElapsed: number;
  fallDirectionX: number;
  fallDirectionY: number;
  /** Lying knocked down by the partner's dive, not after one's own; lying on top of the partner. */
  isKnockedDown: boolean;
  isOnPartner: boolean;
  /** Ducking under the partner's shot, s. */
  duckRemaining: number;
  /** The swing meets the ball between the legs, the back to the net. */
  isTweener: boolean;
  /** The swing has missed the ball, s. */
  missRemaining: number;
};

/** An ability the player has, and the time until it can be used again, s. */
export type AbilitySlot = { ability: Ability; cooldownRemaining: number };

/** The player's abilities for the match and what is left to spend on them. */
export type AbilityState = {
  /** In the order of the player's ability keys; none in the training. */
  abilities: AbilitySlot[];
  /** Spent on the abilities, refills slowly. */
  mana: number;
};

/** What the abilities do to a player, each lasting that many seconds; none outlasts the point. */
export type AbilityEffects = {
  /** Time until the stomp lands, s; the player hops in place meanwhile. */
  stompRemaining: number;
  /** Stunned by an opponent's stomp: can neither move nor hit, s. */
  stunRemaining: number;
  /** The court shakes under the player after an opponent's stomp: swings may miss, s. */
  shakenRemaining: number;
  /** Frozen by an opponent: moves slower, s. */
  slowRemaining: number;
  /** Running faster with a second wind, s. */
  secondWindRemaining: number;
  /** Dashing at the player's velocity, or blown away by a gust, s. */
  dashRemaining: number;
  longArmsRemaining: number;
  berserkRemaining: number;
  /** Showing that an ability is being used, s; the one last used in the point. */
  castRemaining: number;
  castAbility: Ability | null;
};

type PlayerBase = PlayerMotion &
  AbilityState & {
    effects: AbilityEffects;
    team: Team;
    /** Index within the pair: 0 or 1. */
    indexInTeam: number;
    homeX: number;
    homeY: number;
    /** The pair's player playing on the high-x side (x > center). */
    playsHighX: boolean;

    /** Power of the current/last hit, 0..1. */
    power: number;
    /** Charging a hit, the key held: only a human does. */
    isCharging: boolean;
    /** The current swing has already hit the ball. */
    swingHasHit: boolean;
    /** Distance to the ball on the previous step — a bot hits when the ball starts moving away. */
    previousDistance: number;
    /** What the player shouts, shown above the head while `shoutRemaining` > 0, s. */
    shout: string;
    shoutRemaining: number;

    speed: number;
    aimError: number;
    /** How often, 0 to 1, the player has lately failed to return each ball (see weaknesses.ts). */
    weaknesses: Partial<Record<Challenge, number>>;
    reactionDelay: number;
    /** Strength left, 0 to 1 (see stamina.ts). */
    stamina: number;
    /** How far the player is relied on, 0 to 1 (see trust.ts). */
    trust: number;
    chaseTarget: Intercept | null;

    /** The shot ability the next hit is played with. */
    armedShot: Ability | null;
    /** Time left of a silence on the player, s: an anthem doesn't cut the cooldowns below it. */
    silenceRemaining: number;
  };

/** A human at the keys: they charge, aim and play each stroke themselves. */
export type HumanPlayer = PlayerBase & {
  controls: Controls;
  /** The number on the player's marker: 1, 2. */
  humanNumber: number;
  /** The stroke as hit was released, played at the contact. */
  swingKeys: StrokeKeys;
  /** The stroke key that started the charge. */
  chargeStroke: StrokeKind;
  chargeElapsed: number;
  /** The rally aim: the side (−1, 0, 1) last held since pressing hit. */
  aimSide: number;
  /** The side the player tends to aim at: −1 — low x, 1 — high x, 0 — neither. */
  aimHabit: number;
};

/** A bot: how it judges, chases and plays the ball. */
export type BotPlayer = PlayerBase & {
  controls: null;
  /** How far off the bot is about what a shot is worth (see shotChoice.ts). */
  misjudgment: number;
  /** How often, 0 to 1, the bot has lately played each shot when it could. */
  shotHabits: Partial<Record<Challenge, number>>;
  /** The bot's chance to dive in a point, and whether it has it in mind in this one. */
  diveChance: number;
  isDiver: boolean;
  botState: BotState;
  /** The stroke the bot means to play as it takes the racket back; null — not decided. */
  plannedStyle: SwingStyle | null;
  botStyle: BotStyle;
};

/** A player of either kind: `controls` tells them apart. */
export type Player = HumanPlayer | BotPlayer;

/** How a pair of bots stands: keeps its home, presses at the net, or drops back to defend. */
export const Formation = {
  Hold: 'hold',
  Push: 'push',
  Drop: 'drop',
} as const;
export type Formation = (typeof Formation)[keyof typeof Formation];

/**
 * Intro — before a demo match the players come in, shake hands and warm up (see intro.ts).
 * Replay — the end of a long rally in slow motion, before the point is awarded. Walk — the players
 * go to their places for the next serve. TrainingPause — between training attempts: the judged
 * ball rolls on until it settles, otherwise no ball but the feeder's held one before a feed.
 */
export const Phase = {
  Intro: 'intro',
  Walk: 'walk',
  Serve: 'serve',
  Rally: 'rally',
  PointOver: 'pointOver',
  TrainingPause: 'trainingPause',
  Replay: 'replay',
  GameOver: 'gameOver',
} as const;
export type Phase = (typeof Phase)[keyof typeof Phase];

/** What the umpire shows: the ball is out, or the point is played again. */
export const UmpireSignal = {
  Out: 'out',
  Let: 'let',
} as const;
export type UmpireSignal = (typeof UmpireSignal)[keyof typeof UmpireSignal];

/**
 * What happens when the pause after a rally ends. let — the serve touched the net and landed in:
 * serve again without a fault. attempt — in training, the next try; landing — the judged ball
 * settles, then the next try; feed — the ball is fed to it, the players waiting if placed for it
 * (see training.ts).
 */
export type PendingResult =
  | { kind: 'point'; winner: Team }
  | { kind: 'secondServe' }
  | { kind: 'let' }
  | { kind: 'attempt' }
  | { kind: 'landing' }
  | { kind: 'feed'; feed: Feed; isPlaced: boolean };

/**
 * What happened, for the screen and the stands to show. The ball struck a racket (with a shot ability, an ability shot), the floor, a wall or the
 * net, or broke a pane, or flew into the stands; a player running into the net; a decoy vanishing;
 * where a stomp landed, a player froze, mana was drained from, a shield saved the ball, a player
 * dashed from, the anthem was sung, or partners bumped or high-fived.
 */
export const GameEventKind = {
  Hit: 'hit',
  Smash: 'smash',
  Floor: 'floor',
  Wall: 'wall',
  Net: 'net',
  NetTouch: 'netTouch',
  PowerShot: 'powerShot',
  AbilityShot: 'abilityShot',
  Stomp: 'stomp',
  GlassBreak: 'glassBreak',
  Stands: 'stands',
  DecoyPop: 'decoyPop',
  Freeze: 'freeze',
  ManaDrain: 'manaDrain',
  ShieldSave: 'shieldSave',
  Dash: 'dash',
  Anthem: 'anthem',
  Bump: 'bump',
  HighFive: 'highFive',
  Cast: 'cast',
} as const;
export type GameEventKind = (typeof GameEventKind)[keyof typeof GameEventKind];

/** Something that happened this frame, and where. */
export type GameEvent = Position3D &
  (
    | WallImpact
    | NetImpact
    | { kind: typeof GameEventKind.GlassBreak; wall: CourtWall }
    /** Drained mana flies `toward` the drainer. */
    | { kind: typeof GameEventKind.ManaDrain; toward: Position }
    /** The use of an ability. */
    | { kind: typeof GameEventKind.Cast; ability: Ability }
    | {
        kind: Exclude<
          GameEventKind,
          | typeof GameEventKind.Wall
          | typeof GameEventKind.Net
          | typeof GameEventKind.NetTouch
          | typeof GameEventKind.GlassBreak
          | typeof GameEventKind.ManaDrain
          | typeof GameEventKind.Cast
        >;
      }
  );
/** The ball struck `wall` `impactSpeed` m/s straight into it. */
type WallImpact = { kind: typeof GameEventKind.Wall; wall: CourtWall; impactSpeed: number };
/**
 * The ball (or a player) struck the net `impactSpeed` m/s straight into it, going along y
 * `impactDirection` (1 toward larger y, -1 toward smaller).
 */
type NetImpact = {
  kind: typeof GameEventKind.Net | typeof GameEventKind.NetTouch;
  impactSpeed: number;
  impactDirection: number;
};
export type GameEventOf<K extends GameEventKind> = Extract<GameEvent, { kind: K }>;

/**
 * What the speakers play: a game sound (muted in the demo), an interface sound (always heard), the
 * stands applauding a point after `rallyHits` hits, or their gasp of `strength` 0..1.
 */
export type SoundCue =
  | { kind: 'game'; sound: SoundName }
  | { kind: 'ui'; sound: SoundName }
  | { kind: 'cheer'; rallyHits: number }
  | { kind: 'gasp'; strength: number };

/** A mark left by a bounce, fading over the `remaining` seconds. */
export type BounceMark = { x: number; y: number; remaining: number };
