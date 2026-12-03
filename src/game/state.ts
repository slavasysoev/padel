import { defaultDifficultyIndex } from '../config/ai.js';
import { centerX, netY } from '../config/court.js';
import type { Point } from '../utils/geometry.js';
import {
  GameMode,
  type Ball,
  type BounceMark,
  type PendingResult,
  type Phase,
  type Player,
  type Team,
} from './types.js';

export const ball: Ball = {
  x: centerX,
  y: netY,
  z: 1,
  velocityX: 0,
  velocityY: 0,
  velocityZ: 0,
  spin: 0,
  isOut: false,
};

/** Menu cursor and the settings chosen there. */
export const menuState = {
  isOpen: true,
  selectedIndex: 0,
  setLengthIndex: 0,
  difficultyIndex: defaultDifficultyIndex,
};

/** The match: who plays, the score, and the phase it is in. */
export const matchState = {
  mode: GameMode.DoublesWithBot as GameMode,
  isDemo: true,
  isPaused: false,
  phase: 'serve' as Phase,
  /** Game time, s (does not advance while paused). */
  time: 0,
  players: [] as Player[],

  servingTeam: 0 as Team,
  serverIndexByTeam: [0, 0] as [number, number],
  faults: 0,

  points: [0, 0] as [number, number],
  games: [0, 0] as [number, number],
  winner: 0 as Team,

  pendingResult: null as PendingResult | null,
  /** Time left of the pause after a rally, s. */
  pointPauseRemaining: 0,
  /** Time since the match ended, s. */
  gameOverElapsed: 0,
};

/** The current rally and the serve that starts it. */
export const rallyState = {
  lastHitTeam: 0 as Team,
  bounces: 0,
  isServe: false,
  netTouched: false,
  lastHitTime: 0,
  elapsed: 0,
  hits: 0,
  /** The team that will return the ball (its bot should run to the ball). */
  teamIsReturning: [false, false] as [boolean, boolean],

  server: null as Player | null,
  serveElapsed: 0,
  botServeDelay: 1,
  /** Serve aim, degrees from straight ahead; positive turns toward higher x. */
  serveAimAngle: 0,
  /** The service box the serve must land in (x range). */
  serveBox: { minX: 0, maxX: centerX },
};

/** What the screen shows on top of the simulation. */
export const displayState = {
  /** Why the point ended ("NET", "TWO BOUNCES"...); empty — no reason line. */
  pointReason: '',
  pointHeadline: '',
  banner: '',
  bannerRemaining: 0,
  marks: [] as BounceMark[],
  landing: null as Point | null,
  /** How many more seconds the stands cheer after a point. */
  cheerRemaining: 0,
};

/** The player serving right now; the serve phase always has one. */
export function requireServer(): Player {
  const server = rallyState.server;
  if (!server) {
    throw new Error('no server in the serve phase');
  }
  return server;
}

export function teamPlayers(team: Team): Player[] {
  return matchState.players.filter((player) => player.team === team);
}

export function distanceToBall(player: Player): number {
  return Math.hypot(ball.x - player.x, ball.y - player.y);
}
