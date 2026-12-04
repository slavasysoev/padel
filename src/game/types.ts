import type { Controls } from '../input/controls.js';

/** 0 — the player's team (bottom), 1 — the bots (top). */
export type Team = 0 | 1;

export const GameMode = {
  Singles: 0,
  DoublesWithBot: 1,
  DoublesTwoHumans: 2,
} as const;
export type GameMode = (typeof GameMode)[keyof typeof GameMode];

export type Ball = {
  x: number;
  y: number;
  z: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  /** 1 — strong topspin, −1 — strong backspin, relative to the direction of flight. */
  spin: number;
  /** The ball flew over the wall and is no longer in play. */
  isOut: boolean;
};

export const PhysicsEventType = {
  Floor: 'floor',
  Wall: 'wall',
  Net: 'net',
  Out: 'out',
} as const;
export type PhysicsEventType = (typeof PhysicsEventType)[keyof typeof PhysicsEventType];

export type PhysicsEvent = {
  type: PhysicsEventType;
  /** Court half where the event happened. */
  courtHalf: Team;
};

/** A point where the ball can be returned: position, time to reach it, and number of bounces by then. */
export type Intercept = { x: number; y: number; z: number; time: number; bounces: number };

export const BotState = {
  Home: 'home',
  Wait: 'wait',
  Chase: 'chase',
} as const;
export type BotState = (typeof BotState)[keyof typeof BotState];

/**
 * How the swing looks: an underhand serve, an overhead bandeja or a jumping smash, a short volley
 * before the bounce, or any other hit.
 */
export const SwingStyle = {
  Ground: 'ground',
  Volley: 'volley',
  Serve: 'serve',
  Bandeja: 'bandeja',
  Smash: 'smash',
} as const;
export type SwingStyle = (typeof SwingStyle)[keyof typeof SwingStyle];

export type Player = {
  team: Team;
  /** Index within the pair: 0 or 1. */
  indexInTeam: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  /** Human controls; null — bot. */
  controls: Controls | null;
  /** Human player number (1, 2) for the marker; 0 — bot. */
  humanNumber: number;
  /** The pair's player playing on the high-x side (x > center). */
  playsHighX: boolean;

  /** Time left until the swing animation ends, s. */
  swingRemaining: number;
  swingIsLob: boolean;
  swingStyle: SwingStyle;
  /** The swing meets the ball on the side away from the racket arm, across the body. */
  isBackhand: boolean;
  /** Where the body leans during the swing toward a far ball, m from the feet; 0 — no lunge. */
  lungeX: number;
  lungeY: number;
  /** Power of the current/last hit, 0..1. */
  power: number;
  /** Hit is charging (key held). */
  isCharging: boolean;
  chargeIsLob: boolean;
  chargeElapsed: number;
  /** The current swing has already hit the ball. */
  swingHasHit: boolean;
  walkAnimationElapsed: number;
  isMoving: boolean;
  /** Current velocity, m/s; a human's builds up and dies down over `human.accelerationTime`. */
  velocityX: number;
  velocityY: number;
  /** How long the player has been running across the court without slowing or turning along it, s. */
  runAcrossElapsed: number;
  /** What the player shouts, shown above the head while `shoutRemaining` > 0, s. */
  shout: string;
  shoutRemaining: number;
  /** Distance to the ball on the previous step — the bot hits when the ball starts moving away. */
  previousDistance: number;

  speed: number;
  aimError: number;
  reactionDelay: number;
  botState: BotState;
  chaseTarget: Intercept | null;
};

/** Replay — the end of a long rally in slow motion, before the point is awarded. */
export const Phase = {
  Serve: 'serve',
  Rally: 'rally',
  PointOver: 'pointOver',
  Replay: 'replay',
  GameOver: 'gameOver',
} as const;
export type Phase = (typeof Phase)[keyof typeof Phase];

/** What happens when the pause after a rally ends. let — the serve touched the net and landed in: serve again without a fault. */
export type PendingResult =
  { kind: 'point'; winner: Team } | { kind: 'secondServe' } | { kind: 'let' };

/** What the ball struck: a racket, the floor or the glass. */
export const ImpactKind = {
  Hit: 'hit',
  Smash: 'smash',
  Floor: 'floor',
  Wall: 'wall',
} as const;
export type ImpactKind = (typeof ImpactKind)[keyof typeof ImpactKind];

/** Something the ball struck this frame, and where it happened. */
export type Impact = { kind: ImpactKind; x: number; y: number; z: number };

/** A mark left by a bounce; `life` fades from 1 to 0. */
export type BounceMark = { x: number; y: number; life: number };
