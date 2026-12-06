// The score: points, games, sets, who serves, and when the match is over.
import { crowd } from '../config/crowd.js';
import { bannerDuration } from '../config/render.js';
import { deucePoints, setsToWinMatch } from '../config/rules.js';
import { opponentOf } from './geometry.js';
import { celebratePoint, shout, winnerShout } from './rally.js';
import { setupServe } from './serve.js';
import { isGameWon, isSetWon, setsWonBy } from './stakes.js';
import { displayState, matchState, teamPlayers } from './state.js';
import { Phase, type Team } from './types.js';

/** Ends the pause after a rally: awards the point or gives a second serve. */
export function resolvePending(): void {
  const pending = matchState.pendingResult;
  matchState.pendingResult = null;
  if (pending?.kind === 'point') {
    awardPoint(pending.winner);
  } else {
    setupServe();
  }
}

function awardPoint(winner: Team): void {
  const points = matchState.points;
  const loser = opponentOf(winner);
  points[winner]++;
  if (points[winner] === points[loser]) {
    // Advantage lost: back to deuce, so the score never runs past "AD".
    points[winner] = deucePoints;
    points[loser] = deucePoints;
  }
  if (isGameWon(points, winner)) {
    matchState.points = [0, 0];
    matchState.games[winner]++;
    const servingTeam = matchState.servingTeam;
    matchState.serverIndexByTeam[servingTeam]++;
    matchState.servingTeam = opponentOf(servingTeam);
    if (isSetWon(matchState.games, winner)) {
      matchState.setScores.push([...matchState.games]);
      if (setsWonBy(winner) >= setsToWinMatch) {
        finishMatch(winner);
        return;
      }
      matchState.games = [0, 0];
      displayState.banner = winner === 0 ? 'YOUR SET!' : 'OPPONENT SET';
      displayState.bannerRemaining = bannerDuration.setWon;
    } else {
      displayState.banner = winner === 0 ? 'YOUR GAME!' : 'OPPONENT GAME';
      displayState.bannerRemaining = bannerDuration.gameWon;
    }
  }
  matchState.faults = 0;
  setupServe();
}

function finishMatch(winner: Team): void {
  matchState.phase = Phase.GameOver;
  matchState.winner = winner;
  matchState.gameOverElapsed = 0;
  celebratePoint(winner, crowd.applause.maxHits);
  for (const player of teamPlayers(winner)) {
    shout(player, winnerShout);
  }
  // Cheer until leaving to the menu.
  displayState.cheerRemaining = Infinity;
}
