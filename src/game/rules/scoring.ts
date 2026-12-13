// The score: points, games, sets, who serves, and when the match is over.
import { crowd } from '../../config/crowd.js';
import { highFive, stamina } from '../../config/players.js';
import { bannerDuration, deucePoints, setsToWinMatch } from '../../config/rules.js';
import { crowdView } from '../../config/venue.js';
import { opponentOf } from '../courtGeometry.js';
import { celebratePoint } from './rally.js';
import { shout, winnerShout } from '../players/shout.js';
import { walkToServe } from '../shots/serve.js';
import { recoverStamina } from '../players/stamina.js';
import { changeTactic } from '../players/tactics.js';
import { isGameWon, isSetWon, isTiebreak, setsWonBy } from './stakes.js';
import { displayState, matchState, teamPlayers } from '../state.js';
import { endLanding, feedAttempt, resolveAttempt } from '../match/training.js';
import { Phase, Team } from '../types.js';

/** Ends the pause after a rally: awards the point or gives a second serve; the players walk to it. */
export function resolvePending(): void {
  const pending = matchState.pendingResult;
  matchState.pendingResult = null;
  if (pending?.kind === 'point') {
    awardPoint(pending.winner);
  } else if (pending?.kind === 'attempt') {
    resolveAttempt();
  } else if (pending?.kind === 'landing') {
    endLanding();
  } else if (pending?.kind === 'feed') {
    feedAttempt(pending.feed);
  } else {
    walkToServe();
  }
}

function awardPoint(winner: Team): void {
  const points = matchState.points;
  const loser = opponentOf(winner);
  const wasTiebreak = isTiebreak(matchState.games);
  recoverStamina(stamina.pointRecovery);
  points[winner]++;
  if (!wasTiebreak && points[winner] > deucePoints && points[winner] === points[loser]) {
    // Advantage lost: back to deuce, so the score never runs past "AD".
    points[winner] = deucePoints;
    points[loser] = deucePoints;
  }
  if (isGameWon(points, winner)) {
    matchState.points = [0, 0];
    matchState.games[winner]++;
    changeTactic(loser);
    const servingTeam = matchState.servingTeam;
    matchState.serverIndexByTeam[servingTeam]++;
    // The one who received first in a tiebreak serves first in the next set.
    matchState.servingTeam = opponentOf(wasTiebreak ? matchState.tiebreakFirstServer : servingTeam);
    if (isSetWon(matchState.games, winner)) {
      matchState.setScores.push([...matchState.games]);
      if (setsWonBy(winner) >= setsToWinMatch) {
        finishMatch(winner);
        return;
      }
      matchState.games = [0, 0];
      recoverStamina(stamina.setRecovery);
      displayState.banner = winner === Team.First ? 'YOUR SET!' : 'OPPONENT SET';
      displayState.bannerRemaining = bannerDuration.setWon;
    } else {
      displayState.banner = winner === Team.First ? 'YOUR GAME!' : 'OPPONENT GAME';
      displayState.bannerRemaining = bannerDuration.gameWon;
      if (isTiebreak(matchState.games)) {
        matchState.tiebreakFirstServer = matchState.servingTeam;
        displayState.banner = 'TIEBREAK';
      }
    }
    displayState.waveRemaining = crowdView.wave.time;
  } else if (wasTiebreak) {
    passTiebreakServe();
  }
  matchState.faults = 0;
  walkToServe(Math.random() < highFive.chance);
}

/** In a tiebreak the first server serves one point, then the teams take turns serving two each. */
function passTiebreakServe(): void {
  const played = matchState.points[Team.First] + matchState.points[Team.Second];
  const first = matchState.tiebreakFirstServer;
  const team = Math.floor((played + 1) / 2) % 2 === 0 ? first : opponentOf(first);
  if (team !== matchState.servingTeam) {
    matchState.serverIndexByTeam[matchState.servingTeam]++;
    matchState.servingTeam = team;
  }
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
