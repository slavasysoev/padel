import { setGameSoundMuted } from '../../audio/context.js';
import { arenaChoices, arenaGravity, Arena } from '../../config/arenas.js';
import { kitCount, teamAdjectives, teamNouns } from '../../config/opponents.js';
import { Tactic } from '../../config/bots.js';
import { bannerDuration } from '../../config/rules.js';
import { randomPick } from '../../utils/random.js';
import { teams } from '../geometry.js';
import { renewAllGlass } from '../ball/glass.js';
import { buildPlayers } from './roster.js';
import { startIntro } from './intro.js';
import { setupServe } from '../shots/serve.js';
import { resetStats } from '../rules/stats.js';
import { startTraining } from './training.js';
import { ball, displayState, matchState, menuState } from '../state.js';
import { GameMode, Team } from '../types.js';

export function startMatch(mode: GameMode, isDemo: boolean): void {
  matchState.mode = mode;
  matchState.isDemo = isDemo;
  matchState.isPaused = false;
  matchState.startTime = matchState.time;
  matchState.arena = arenaChoices[menuState.arenaIndex] ?? randomPick(Object.values(Arena));
  ball.gravityScale = arenaGravity[matchState.arena];
  setGameSoundMuted(isDemo);

  matchState.players = buildPlayers(mode, isDemo);
  matchState.ownName = pickTeamName(mode);
  let opponentName = pickTeamName(mode);
  while (opponentName === matchState.ownName) {
    opponentName = pickTeamName(mode);
  }
  matchState.opponents = {
    name: opponentName,
    shirt: Math.floor(Math.random() * kitCount),
    shorts: Math.floor(Math.random() * kitCount),
  };
  matchState.tactics = [Tactic.Usual, Tactic.Usual];
  matchState.tacticBalances = [{}, {}];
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
  displayState.banner = isDemo ? '' : serveLabel(matchState.servingTeam);
  displayState.bannerRemaining = bannerDuration.matchStart;
  setupServe();
  if (mode === GameMode.Training) {
    displayState.bannerRemaining = 0;
    startTraining();
  }
  // Only the demo has the intro: whoever chose to play is not kept waiting.
  if (isDemo) {
    startIntro();
  }
}

/** A team's name: an adjective and an animal; in singles the name is of one animal. */
function pickTeamName(mode: GameMode): string {
  const plural = mode === GameMode.Singles || mode === GameMode.Training ? '' : 'S';
  return `${randomPick(teamAdjectives)} ${randomPick(teamNouns)}${plural}`;
}

/** Who serves, in words. */
export function serveLabel(team: Team): string {
  return team === Team.First ? `${matchState.ownName} SERVES` : 'OPPONENT SERVES';
}

/** Demo mode behind the menu: bots play doubles. */
export function startDemo(): void {
  startMatch(GameMode.DoublesWithBot, true);
}
