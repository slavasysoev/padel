import { defaultDifficultyIndex, Tactic } from '../config/bots.js';
import { Arena } from '../config/arenas.js';
import { centerX, netY } from '../config/court.js';
import { timing } from '../config/rules.js';
import { firstLoadout } from './abilities/loadout.js';
import type { Reaction } from './players/reactions.js';
import {
  type Ability,
  Formation,
  GameMode,
  type Ball,
  type BounceMark,
  type Challenge,
  type GameEvent,
  type Loadout,
  Phase,
  ServeKind,
  type PendingResult,
  type PerTeam,
  type Player,
  type Score,
  type SoundCue,
  SwingStyle,
  Team,
  type UmpireSignal,
} from './types.js';
import { distanceBetween, type Position } from '../utils/geometry.js';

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

/** Choosing the abilities for a match of the mode: the cursor's row in `abilityKinds`. */
export type LoadoutPick = { mode: GameMode; kindIndex: number };

/** Menu cursor and the settings chosen there. */
export type MenuState = {
  isOpen: boolean;
  selectedIndex: number;
  setLengthIndex: number;
  difficultyIndex: number;
  /** Which of `arenaChoices`: 0 — a random arena for each match. */
  arenaIndex: number;
  /** The abilities the human takes to a match, kept for the next one. */
  loadout: Loadout;
  /** null — in the menu itself. */
  loadoutPick: LoadoutPick | null;
};

export const menuState: MenuState = {
  isOpen: true,
  selectedIndex: 0,
  setLengthIndex: 0,
  difficultyIndex: defaultDifficultyIndex,
  arenaIndex: 0,
  loadout: firstLoadout(),
  loadoutPick: null,
};

/** The match: who plays, the score, and the phase it is in. */
export type MatchState = {
  mode: GameMode;
  isDemo: boolean;
  isPaused: boolean;
  arena: Arena;
  phase: Phase;
  /** Game time, s (does not advance while paused). */
  time: number;
  /** Game time the match started at, s. */
  startTime: number;
  players: Player[];
  /** Our team's name, new for each match. */
  ownName: string;
  /** The bots' team: its name and the kits of its shirts and shorts, new for each match. */
  opponents: { name: string; shirt: number; shorts: number };
  /** What each team's bots play to, and the points won less lost with each tactic (see tactics.ts). */
  tactics: PerTeam<Tactic>;
  tacticBalances: PerTeam<Partial<Record<Tactic, number>>>;
  servingTeam: Team;
  serverIndexByTeam: PerTeam<number>;
  faults: number;
  points: Score;
  /** Games of the current set; after the match, of its last set. */
  games: Score;
  /** The team that served first in the tiebreak being played: it passes the serve every two points. */
  tiebreakFirstServer: Team;
  /** Games of each finished set. */
  setScores: Score[];
  winner: Team;
  pendingResult: PendingResult | null;
  /** Time left of the pause after a rally, s. */
  pointPauseRemaining: number;
  /** Time since the intro before the match began, s. */
  introElapsed: number;
  /** Time since the match ended, s. */
  gameOverElapsed: number;
};

export const matchState: MatchState = {
  mode: GameMode.DoublesWithBot,
  isDemo: true,
  isPaused: false,
  arena: Arena.Club,
  phase: Phase.Serve,
  time: 0,
  startTime: 0,
  players: [],
  ownName: '',
  opponents: { name: '', shirt: 0, shorts: 0 },
  tactics: [Tactic.Usual, Tactic.Usual],
  tacticBalances: [{}, {}],

  servingTeam: Team.First,
  serverIndexByTeam: [0, 0],
  faults: 0,

  points: [0, 0],
  games: [0, 0],
  tiebreakFirstServer: Team.First,
  setScores: [],
  winner: Team.First,

  pendingResult: null,
  pointPauseRemaining: 0,
  introElapsed: 0,
  gameOverElapsed: 0,
};

/** The current rally. */
export type RallyState = {
  lastHitTeam: Team;
  /** Who hit the ball last; null — no player did (a shield). */
  lastHitter: Player | null;
  bounces: number;
  isServe: boolean;
  isNetTouched: boolean;
  /** The ball came off the receiver's back glass after its bounce: it can be hit down (a bajada). */
  isOffBackGlass: boolean;
  /** Game time of the last hit, s. */
  lastHitTime: number;
  hits: number;
  /** The team that has the ball to return: its bot runs to it; null — nobody can. */
  returningTeam: Team | null;
  /** How each team's pair of bots stands, decided at the last hit. */
  formationByTeam: PerTeam<Formation>;
  /** A bot has already decided whether to call the ball since the last hit. */
  isCallDecided: boolean;
  /** The last hit was played against an opponent's ability (see trust.ts). */
  isHardReturn: boolean;
  /** What the last hit puts the opponents to. */
  challenges: Challenge[];
  /** What the ball the last hit returned put its player to. */
  answeredChallenges: Challenge[];
  /** Whose ball it is since the last hit; null — nobody's: it can't be returned. */
  receiver: Player | null;
  /** Whose ball it is by a human's call, whichever side it flies to; null — nobody called it. */
  calledReceiver: Player | null;
  /** The stroke of the last hit as played: the swing may still show the one it began as. */
  lastShotStyle: SwingStyle;
  /** The shot ability the last hit was played with: a power shot, a curve...; a berserk's hit. */
  lastShotAbility: Ability | null;
  /** Which abilities of each player have acted in this rally. */
  abilitiesUsed: Map<Player, Set<Ability>>;
  /** How far the rage had grown at the last hit, if it was a berserk's: 0 to 1. */
  lastHitRage: number;
};

export const rallyState: RallyState = {
  lastHitTeam: Team.First,
  lastHitter: null,
  bounces: 0,
  isServe: false,
  isNetTouched: false,
  isOffBackGlass: false,
  lastHitTime: 0,
  hits: 0,
  returningTeam: null,
  formationByTeam: [Formation.Hold, Formation.Hold],
  isCallDecided: false,
  isHardReturn: false,
  challenges: [],
  answeredChallenges: [],
  receiver: null,
  calledReceiver: null,
  lastShotStyle: SwingStyle.Ground,
  lastShotAbility: null,
  abilitiesUsed: new Map<Player, Set<Ability>>(),
  lastHitRage: 0,
};

/** The abilities acting on the court in this rally: a decoy, the shields, a time slow. */
export type CourtEffects = {
  /** The fake ball flying with a decoy shot, until it touches anything. */
  decoy: Ball | null;
  /** The opponents run for the decoy for a moment after the hit. */
  isDecoyFooling: boolean;
  /** Time left of each team's shield, s; it is gone once it saves a ball. */
  shieldRemaining: PerTeam<number>;
  /** Time left of the time slow, s. */
  timeSlowRemaining: number;
  /** Who slowed the time: they alone move as fast as ever. */
  timeSlowCaster: Player | null;
};

export const courtEffects: CourtEffects = {
  decoy: null,
  isDecoyFooling: false,
  shieldRemaining: [0, 0],
  timeSlowRemaining: 0,
  timeSlowCaster: null,
};

/** The serve after the server releases the charge: the ball drops, bounces and is struck. */
export type ServeRelease = { power: number; error: number; elapsed: number };

/**
 * The partners meeting on the way to their places: where each goes, and for how long they have
 * been high-fiving, s (null — not there yet).
 */
export type HighFive = { spots: Map<Player, Position>; clapElapsed: number | null };

/** The walk to the places for the next serve, and the serve until the ball is struck. */
export type ServeState = {
  server: Player | null;
  elapsed: number;
  /** Picked by the server's keys, or by a bot, until the ball is released. */
  kind: ServeKind;
  botServeDelay: number;
  /** Serve aim, degrees from straight ahead; positive turns toward higher x. */
  aimAngle: number;
  /** What the serve a bot has picked puts the receiver to; a human's serve is not told apart. */
  challenges: Challenge[];
  /** How long left/right has been held turning the serve aim, s; 0 — not turning. */
  turnElapsed: number;
  /** null — the charge is not released yet. */
  release: ServeRelease | null;
  /** The service box the serve must land in (x range). */
  box: { minX: number; maxX: number };
  /** Where each player stands for the coming serve. */
  places: Map<Player, Position>;
  /** How long the players have been going to their places, s. */
  walkElapsed: number;
  highFive: HighFive | null;
};

export const serveState: ServeState = {
  server: null,
  elapsed: 0,
  kind: ServeKind.Flat,
  botServeDelay: 1,
  aimAngle: 0,
  challenges: [],
  turnElapsed: 0,
  release: null,
  box: { minX: 0, maxX: centerX },
  places: new Map<Player, Position>(),
  walkElapsed: 0,
  highFive: null,
};

/** Which training chapter and lesson are on, how many strokes have passed, and attempts played out. */
export const trainingState = { chapterIndex: 0, lessonIndex: 0, successes: 0, attemptsFinished: 0 };

/** The player's part in a moment with the partner, and where they go for it: null — nowhere fixed. */
export type PairMoment = { reaction: Reaction; partner: Player; spot: Position | null };

/** What one update produced: emptied at its start. */
export type FrameOutput = {
  /** What happened in the update. */
  events: GameEvent[];
  /** What the game asked to be heard: played after the update. */
  sounds: SoundCue[];
};

export const frameOutput: FrameOutput = { events: [], sounds: [] };

/** How the last point ended, and how the players and the umpire take it in the pause after it. */
export type PointOutcome = {
  /** Why the point ended ("NET", "TWO BOUNCES"...); empty — no reason line. */
  reason: string;
  /** The big line of the pause after a rally ("YOUR POINT!", "FAULT", a lesson's number...). */
  headline: string;
  /** The point is the loser's own error: they hit the last ball into the net, out... */
  isOwnError: boolean;
  /** The point wins its winner a game. */
  winsGame: boolean;
  /** What the umpire shows during the pause after a rally. */
  umpireSignal: UmpireSignal | null;
  /** Picks how the players take the last point. */
  reactionVariant: number;
  /** What partners do together after the last point, by player. */
  pairMoments: Map<Player, PairMoment>;
};

export const pointOutcome: PointOutcome = {
  reason: '',
  headline: '',
  isOwnError: false,
  winsGame: false,
  umpireSignal: null,
  reactionVariant: 0,
  pairMoments: new Map<Player, PairMoment>(),
};

/** What the screen shows on top of the simulation. */
export type DisplayState = {
  banner: string;
  bannerRemaining: number;
  marks: BounceMark[];
  /** How many more seconds the stands cheer after a point, or groan at an error. */
  cheerRemaining: number;
  groanRemaining: number;
  /** A wave runs along the stands for this much longer, s. */
  waveRemaining: number;
  /** The game stands still for a moment as a power shot is hit, s. */
  hitStopRemaining: number;
  /** The point that wins the match is played slowly for this long, s of real time. */
  slowMotionRemaining: number;
};

export const displayState: DisplayState = {
  banner: '',
  bannerRemaining: 0,
  marks: [],
  cheerRemaining: 0,
  groanRemaining: 0,
  waveRemaining: 0,
  hitStopRemaining: 0,
  slowMotionRemaining: 0,
};

/** The player serving right now; the serve phase always has one. */
export function requireServer(): Player {
  const server = serveState.server;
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
  return distanceBetween(player, ball);
}

export function timeSinceLastHit(): number {
  return matchState.time - rallyState.lastHitTime;
}

/** Who won the point or the match, and how long ago, s. */
export type Celebration = { winner: Team; elapsed: number };

/** The pause after a won point, or the end of the match. */
export function currentCelebration(): Celebration | null {
  const pending = matchState.pendingResult;
  if (matchState.phase === Phase.PointOver && pending?.kind === 'point') {
    return { winner: pending.winner, elapsed: timing.pointPause - matchState.pointPauseRemaining };
  }
  if (matchState.phase === Phase.GameOver) {
    return { winner: matchState.winner, elapsed: matchState.gameOverElapsed };
  }
  return null;
}
