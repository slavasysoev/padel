import { setGameSoundMuted } from '../audio/context.js';
import { arenaChoices, arenaGravity, Arena } from '../config/arenas.js';
import { bannerDuration } from '../config/render.js';
import { randomPick } from '../utils/random.js';
import { teams } from './geometry.js';
import { renewAllGlass } from './glass.js';
import { buildPlayers } from './roster.js';
import { startIntro } from './intro.js';
import { setupServe } from './serve.js';
import { resetStats } from './stats.js';
import { ball, displayState, matchState, menuState } from './state.js';
import { GameMode } from './types.js';

export function startMatch(mode: GameMode, isDemo: boolean): void {
  matchState.mode = mode;
  matchState.isDemo = isDemo;
  matchState.isPaused = false;
  matchState.startTime = matchState.time;
  matchState.arena = arenaChoices[menuState.arenaIndex] ?? randomPick(Object.values(Arena));
  ball.gravityScale = arenaGravity[matchState.arena];
  setGameSoundMuted(isDemo);

  matchState.players = buildPlayers(mode, isDemo);
  matchState.points = [0, 0];
  matchState.games = [0, 0];
  matchState.setScores = [];
  matchState.serverIndexByTeam = [0, 0];
  matchState.servingTeam = randomPick(teams);
  matchState.faults = 0;
  resetStats();
  displayState.marks = [];
  displayState.cheerRemaining = 0;
  displayState.groanRemaining = 0;
  displayState.waveRemaining = 0;
  renewAllGlass();
  displayState.banner = isDemo ? '' : serveBanner();
  displayState.bannerRemaining = bannerDuration.matchStart;
  setupServe();
  // Only the demo has the intro: whoever chose to play is not kept waiting.
  if (isDemo) {
    startIntro();
  }
}

function serveBanner(): string {
  return matchState.servingTeam === 0 ? 'YOU SERVE' : 'OPPONENT SERVES';
}

/** Demo mode behind the menu: bots play doubles. */
export function startDemo(): void {
  startMatch(GameMode.DoublesWithBot, true);
}
