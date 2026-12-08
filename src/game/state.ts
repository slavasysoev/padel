import { defaultDifficultyIndex, Tactic } from '../config/bots.js';
import { Arena } from '../config/arenas.js';
import { centerX, netY } from '../config/court.js';
import { kitColors } from '../config/opponents.js';
import { timing } from '../config/rules.js';
import { firstLoadout } from './abilities/loadout.js';
import { distanceFrom } from './geometry.js';
import type { Reaction } from './players/reactions.js';
import {
  type Ability,
  Formation,
  GameMode,
  type Ball,
  type BounceMark,
  type Challenge,
  type Impact,
  type Loadout,
  Phase,
  ServeKind,
  type PendingResult,
  type PerTeam,
  type Player,
  type Score,
  SwingStyle,
  Team,
  type UmpireSignal,
} from './types.js';
import type { Position } from '../utils/geometry.js';

export const ball: Ball = {
  x: centerX,
  y: netY,
  z: 1,
  velocityX: 0,
  velocityY: 0,
  velocityZ: 0,
  spin: 0,
  weight: 1,
  kick: 0,
  isOut: false,
  gravityScale: 1,
  pace: 1,
};

/** Menu cursor and the settings chosen there. */
export const menuState: {
  isOpen: boolean;
  selectedIndex: number;
  setLengthIndex: number;
  difficultyIndex: number;
  arenaIndex: number;
  loadouts: [Loadout, Loadout];
  loadoutPick: { mode: GameMode; humanIndex: number; kindIndex: number } | null;
} = {
  isOpen: true,
  selectedIndex: 0,
  setLengthIndex: 0,
  difficultyIndex: defaultDifficultyIndex,
  /** Which of `arenaChoices`: 0 — a random arena for each match. */
  arenaIndex: 0,
  /** The abilities each human takes to a match, kept for the next one. */
  loadouts: [firstLoadout(), firstLoadout()],
  /**
   * Choosing the abilities for a match of the mode: whose, and the cursor's row in `abilityKinds`;
   * null — in the menu itself.
   */
  loadoutPick: null,
};

/** The match: who plays, the score, and the phase it is in. */
export const matchState: {
  mode: GameMode;
  isDemo: boolean;
  isPaused: boolean;
  arena: Arena;
  phase: Phase;
  time: number;
  startTime: number;
  players: Player[];
  opponents: { name: string; shirt: string; shorts: string };
  tactics: PerTeam<Tactic>;
  tacticBalances: PerTeam<Partial<Record<Tactic, number>>>;
  servingTeam: Team;
  serverIndexByTeam: PerTeam<number>;
  faults: number;
  points: Score;
  games: Score;
  tiebreakFirstServer: Team;
  setScores: Score[];
  winner: Team;
  pendingResult: PendingResult | null;
  pointPauseRemaining: number;
  introElapsed: number;
  gameOverElapsed: number;
} = {
  mode: GameMode.DoublesWithBot,
  isDemo: true,
  isPaused: false,
  arena: Arena.Club,
  phase: Phase.Serve,
  /** Game time, s (does not advance while paused). */
  time: 0,
  /** Game time the match started at, s. */
  startTime: 0,
  players: [],
  /** The bots' team: its name and kit, new for each match. */
  opponents: { name: '', shirt: kitColors[0], shorts: kitColors[0] },
  /** What each team's bots play to, and the points won less lost with each tactic (see tactics.ts). */
  tactics: [Tactic.Usual, Tactic.Usual],
  tacticBalances: [{}, {}],

  servingTeam: Team.First,
  serverIndexByTeam: [0, 0],
  faults: 0,

  points: [0, 0],
  /** Games of the current set; after the match, of its last set. */
  games: [0, 0],
  /** The team that served first in the tiebreak being played: it passes the serve every two points. */
  tiebreakFirstServer: Team.First,
  /** Games of each finished set. */
  setScores: [],
  winner: Team.First,

  pendingResult: null,
  /** Time left of the pause after a rally, s. */
  pointPauseRemaining: 0,
  /** Time since the intro before the match began, s. */
  introElapsed: 0,
  /** Time since the match ended, s. */
  gameOverElapsed: 0,
};

/** The current rally and the serve that starts it. */
export const rallyState: {
  lastHitTeam: Team;
  lastHitter: Player | null;
  bounces: number;
  isServe: boolean;
  isNetTouched: boolean;
  isOffBackGlass: boolean;
  lastHitTime: number;
  hits: number;
  returningTeam: Team | null;
  formationByTeam: PerTeam<Formation>;
  isCallDecided: boolean;
  isHardReturn: boolean;
  challenges: Challenge[];
  answeredChallenges: Challenge[];
  receiver: Player | null;
  calledReceiver: Player | null;
  lastShotStyle: SwingStyle;
  lastShotAbility: Ability | null;
  abilitiesUsed: Map<Player, Set<Ability>>;
  lastRage: number;
  decoy: Ball | null;
  isDecoyFooling: boolean;
  shieldRemaining: PerTeam<number>;
  timeSlowRemaining: number;
  timeSlowCaster: Player | null;
  server: Player | null;
  serveElapsed: number;
  serveKind: ServeKind;
  botServeDelay: number;
  serveAimAngle: number;
  serveChallenges: Challenge[];
  serveTurnElapsed: number;
  serveRelease: { power: number; error: number; elapsed: number } | null;
  serveBox: { minX: number; maxX: number };
  servePlaces: Map<Player, Position>;
  walkElapsed: number;
  highFive: { spots: Map<Player, Position>; clapElapsed: number | null } | null;
  ballPickup: { from: Position; elapsed: number | null } | null;
} = {
  lastHitTeam: Team.First,
  /** Who hit the ball last; null — no player did (a shield). */
  lastHitter: null,
  bounces: 0,
  isServe: false,
  isNetTouched: false,
  /** The ball came off the receiver's back glass after its bounce: it can be hit down (a bajada). */
  isOffBackGlass: false,
  /** Game time of the last hit, s. */
  lastHitTime: 0,
  hits: 0,
  /** The team that has the ball to return: its bot runs to it; null — nobody can. */
  returningTeam: null,
  /** How each team's pair of bots stands, decided at the last hit. */
  formationByTeam: [Formation.Hold, Formation.Hold],
  /** A bot has already decided whether to call the ball since the last hit. */
  isCallDecided: false,
  /** The last hit was played against an opponent's ability (see trust.ts). */
  isHardReturn: false,
  /** What the last hit puts the opponents to, and what the ball it returned put its player to. */
  challenges: [],
  answeredChallenges: [],
  /** Whose ball it is since the last hit; null — nobody's: it can't be returned. */
  receiver: null,
  /** Whose ball it is by a human's call, whichever side it flies to; null — nobody called it. */
  calledReceiver: null,
  /** The stroke of the last hit as played: the swing may still show the one it began as. */
  lastShotStyle: SwingStyle.Ground,
  /** The shot ability the last hit was played with: a power shot, a curve...; a berserk's hit. */
  lastShotAbility: null,
  /** Which abilities of each player have acted in this rally. */
  abilitiesUsed: new Map<Player, Set<Ability>>(),
  /** How far the rage had grown at the last hit, if it was a berserk's: 0 to 1. */
  lastRage: 0,
  /** The fake ball flying with a decoy shot, until it touches anything. */
  decoy: null,
  /** The opponents run for the decoy for a moment after the hit. */
  isDecoyFooling: false,
  /** Time left of each team's shield, s; it is gone once it saves a ball. */
  shieldRemaining: [0, 0],
  /** Time left of the time slow, s, and who slowed it: they alone move as fast as ever. */
  timeSlowRemaining: 0,
  timeSlowCaster: null,

  server: null,
  serveElapsed: 0,
  /** Picked by the server's keys, or by a bot, until the ball is released. */
  serveKind: ServeKind.Flat,
  botServeDelay: 1,
  /** Serve aim, degrees from straight ahead; positive turns toward higher x. */
  serveAimAngle: 0,
  /** What the serve a bot has picked puts the receiver to; a human's serve is not told apart. */
  serveChallenges: [],
  /** How long left/right has been held turning the serve aim, s; 0 — not turning. */
  serveTurnElapsed: 0,
  /** Set once the server releases the charge: the ball drops, bounces and is struck. */
  serveRelease: null,
  /** The service box the serve must land in (x range). */
  serveBox: { minX: 0, maxX: centerX },
  /** Where each player stands for the coming serve, and how long they have been going there, s. */
  servePlaces: new Map<Player, Position>(),
  walkElapsed: 0,
  /**
   * The partners meeting on the way: where each goes, and for how long they have been
   * high-fiving, s (null — not there yet).
   */
  highFive: null,
  /**
   * The ball rolling to the server from where the last point left it, and for how long they have
   * been picking it up, s (null — not yet); null — it is in their hand.
   */
  ballPickup: null,
};

/** Which training lesson is on, and how many of its strokes have passed. */
export const trainingState = { lessonIndex: 0, successes: 0 };

/** The player's part in a moment with the partner, and where they go for it: null — nowhere fixed. */
export type PairMoment = { reaction: Reaction; partner: Player; spot: Position | null };

/** What the screen shows on top of the simulation. */
export const displayState: {
  isCrowdSeated: boolean;
  pointReason: string;
  pointHeadline: string;
  pointIsOwnError: boolean;
  pointWinsGame: boolean;
  umpireSignal: UmpireSignal | null;
  reactionVariant: number;
  pairMoments: Map<Player, PairMoment>;
  banner: string;
  bannerRemaining: number;
  marks: BounceMark[];
  impacts: Impact[];
  cheerRemaining: number;
  groanRemaining: number;
  waveRemaining: number;
  hitStopRemaining: number;
  slowMotionRemaining: number;
} = {
  /** Told by the frame loop: the intro waits for the crowd to take its seats. */
  isCrowdSeated: true,
  /** Why the point ended ("NET", "TWO BOUNCES"...); empty — no reason line. */
  pointReason: '',
  pointHeadline: '',
  /** The point is the loser's own error: they hit the last ball into the net, out... */
  pointIsOwnError: false,
  /** The point wins its winner a game. */
  pointWinsGame: false,
  /** What the umpire shows during the pause after a rally. */
  umpireSignal: null,
  /** Picks how the players take the last point. */
  reactionVariant: 0,
  /** What partners do together after the last point, by player. */
  pairMoments: new Map<Player, PairMoment>(),
  banner: '',
  bannerRemaining: 0,
  marks: [],
  /** What the ball struck since the last update; emptied at the start of each update. */
  impacts: [],
  /** How many more seconds the stands cheer after a point, or groan at an error. */
  cheerRemaining: 0,
  groanRemaining: 0,
  /** A wave runs along the stands for this much longer, s. */
  waveRemaining: 0,
  /** The game stands still for a moment as a power shot is hit, s. */
  hitStopRemaining: 0,
  /** The point that wins the match is played slowly for this long, s of real time. */
  slowMotionRemaining: 0,
};

/** The player serving right now; the serve phase always has one. */
export function requireServer(): Player {
  const server = rallyState.server;
  if (!server) {
    throw new Error('no server in the serve phase');
  }
  return server;
}

export function isTraining(): boolean {
  return matchState.mode === GameMode.Training;
}

export function teamPlayers(team: Team): Player[] {
  return matchState.players.filter((player) => player.team === team);
}

export function isLeftToPartner(player: Player): boolean {
  const called = rallyState.calledReceiver;
  return called !== null && called !== player && called.team === player.team;
}

export function distanceToBall(player: Player): number {
  return distanceFrom(player, ball.x, ball.y);
}

export function timeSinceLastHit(): number {
  return matchState.time - rallyState.lastHitTime;
}

/** Who won the point or the match, and how long ago, s. */
export type Celebration = { winner: Team; elapsed: number };

/** The pause after a won point, or the end of the match. */
export function celebrationOf(): Celebration | null {
  const pending = matchState.pendingResult;
  if (matchState.phase === Phase.PointOver && pending?.kind === 'point') {
    return { winner: pending.winner, elapsed: timing.pointPause - matchState.pointPauseRemaining };
  }
  if (matchState.phase === Phase.GameOver) {
    return { winner: matchState.winner, elapsed: matchState.gameOverElapsed };
  }
  return null;
}
