import type { Controls } from '../input/controls.js';

/** 0 — the player's team (bottom), 1 — the computer (top). */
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

export type PhysEvent = {
  type: 'floor' | 'wall' | 'net' | 'out';
  /** Court half where the event happened. */
  courtHalf: Team;
};

/** A point where the ball can be returned: position, time to reach it, and number of bounces by then. */
export type Intercept = { x: number; y: number; z: number; time: number; bounces: number };

export type BotState = 'home' | 'wait' | 'chase';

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
  /** Power of the current/last hit, 0..1. */
  power: number;
  /** Hit is charging (key held). */
  isCharging: boolean;
  chargeIsLob: boolean;
  chargeElapsed: number;
  /** The current swing has already hit the ball. */
  swingHasHit: boolean;
  walkAnimationTime: number;
  isMoving: boolean;
  /** Distance to the ball on the previous step — the bot hits when the ball starts moving away. */
  previousDistance: number;

  speed: number;
  aimError: number;
  reactionDelay: number;
  botState: BotState;
  chaseTarget: Intercept | null;
};

/** replay — the end of a long rally in slow motion, before the point is awarded. */
export type Phase = 'serve' | 'rally' | 'pointOver' | 'replay' | 'gameOver';

/** What happens when the pause after a rally ends. let — the serve touched the net and landed in: serve again without a fault. */
export type PendingResult =
  { kind: 'point'; winner: Team } | { kind: 'secondServe' } | { kind: 'let' };

/** A mark left by a bounce; `life` fades from 1 to 0. */
export type BounceMark = { x: number; y: number; life: number };
