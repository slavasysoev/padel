import { updateCrowd } from '../audio/crowd.js';
import { replay } from '../config/camera.js';
import { sim } from '../config/physics.js';
import { bounceMarkFadeRate } from '../config/render.js';
import { rallyTimeout, timing } from '../config/rules.js';
import { backKeys, menuKeys, pauseKeys } from '../input/controls.js';
import { tapped } from '../input/keyboard.js';
import { timeScale, updateAbilities } from './abilities.js';
import { planBots } from './bots.js';
import { updateGlass } from './glass.js';
import { crowdMood } from './crowdMood.js';
import { startDemo } from './match.js';
import { canContinue, openMenu, pauseToMenu, updateMenu } from './menu.js';
import { predictLanding, stepBall } from './physics.js';
import { updatePlayer } from './players.js';
import { checkBodyHits, endPoint, onBallEvent } from './rally.js';
import { clearRecording, recordFrame, shouldReplay, startReplay, updateReplay } from './replay.js';
import { resolvePending } from './scoring.js';
import { updateServe } from './serve.js';
import { ballSeenBy, updateDecoy } from './shotAbilities.js';
import { checkHits } from './shots.js';
import {
  ball,
  displayState,
  matchState,
  menuState,
  rallyState,
  timeSinceLastHit,
} from './state.js';
import { Phase } from './types.js';

export function update(rawDeltaTime: number): void {
  displayState.impacts.length = 0;
  if (menuState.isOpen) {
    updateMenu();
  } else {
    if (tapped(backKeys)) {
      if (canContinue()) {
        pauseToMenu();
      } else {
        openMenu();
      }
      return;
    }
    if (tapped(pauseKeys)) {
      matchState.isPaused = !matchState.isPaused;
    }
    if (
      matchState.phase === Phase.GameOver &&
      matchState.gameOverElapsed > timing.gameOverInputDelay &&
      tapped(menuKeys.confirm)
    ) {
      openMenu();
      return;
    }
  }
  updateCrowd(crowdMood(), rawDeltaTime);
  if (matchState.isPaused) {
    return;
  }
  if (displayState.hitStopRemaining > 0) {
    displayState.hitStopRemaining -= rawDeltaTime;
    return;
  }

  const deltaTime = rawDeltaTime * sim.gameSpeed * timeScale();
  matchState.time += deltaTime;
  if (displayState.bannerRemaining > 0) {
    displayState.bannerRemaining -= deltaTime;
  }
  if (displayState.cheerRemaining > 0) {
    displayState.cheerRemaining -= deltaTime;
  }
  for (const mark of displayState.marks) {
    mark.life -= deltaTime * bounceMarkFadeRate;
  }
  displayState.marks = displayState.marks.filter((mark) => mark.life > 0);
  for (const player of matchState.players) {
    player.shoutRemaining = Math.max(0, player.shoutRemaining - deltaTime);
  }
  updateGlass(deltaTime);

  if (matchState.phase === Phase.Serve) {
    clearRecording();
    updateServe(deltaTime);
  } else if (matchState.phase === Phase.Replay) {
    if (updateReplay(deltaTime) || tapped(menuKeys.confirm)) {
      resolvePending();
    }
  } else if (matchState.phase === Phase.Rally || matchState.phase === Phase.PointOver) {
    updatePlay(deltaTime);
  } else {
    updateGameOver(deltaTime);
  }
}

function updatePlay(deltaTime: number): void {
  if (matchState.phase === Phase.Rally && timeSinceLastHit() > rallyTimeout) {
    endPoint(rallyState.lastHitTeam, '');
  }

  updateAbilities(deltaTime);
  planBots();
  for (const player of matchState.players) {
    updatePlayer(player, deltaTime);
  }

  for (let substep = 0; substep < sim.substeps; substep++) {
    for (const event of stepBall(ball, deltaTime / sim.substeps)) {
      onBallEvent(event);
    }
    updateDecoy(deltaTime / sim.substeps);
    if (matchState.phase === Phase.Rally) {
      checkHits();
      checkBodyHits();
    }
  }

  // Hint for the player: where the opponent's ball will land; none while a decoy flies.
  displayState.landing = null;
  if (
    matchState.phase === Phase.Rally &&
    !matchState.isDemo &&
    rallyState.lastHitTeam === 1 &&
    rallyState.bounces === 0 &&
    !rallyState.decoy
  ) {
    displayState.landing = predictLanding(ballSeenBy(0));
  }
  // The replay shows the rally and a moment after the point, not the whole pause.
  if (
    matchState.phase === Phase.Rally ||
    timing.pointPause - matchState.pointPauseRemaining < replay.tail
  ) {
    recordFrame(deltaTime);
  }

  if (matchState.phase === Phase.PointOver) {
    matchState.pointPauseRemaining -= deltaTime;
    if (matchState.pointPauseRemaining <= 0) {
      if (shouldReplay()) {
        startReplay();
      } else {
        resolvePending();
      }
    }
  }
}

function updateGameOver(deltaTime: number): void {
  matchState.gameOverElapsed += deltaTime;
  // The players cheer and meet at the net.
  for (const player of matchState.players) {
    updatePlayer(player, deltaTime);
  }
  if (matchState.isDemo && matchState.gameOverElapsed > timing.demoRestart) {
    startDemo();
  }
}
