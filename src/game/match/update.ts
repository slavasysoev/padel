import { updateCrowd } from '../../audio/crowd.js';
import { toggleMusic, updateMusic } from '../../audio/music.js';
import { replay } from '../../config/camera.js';
import { physicsClock } from '../../config/physics.js';
import { motion } from '../../config/render.js';
import { ceremony } from '../../config/players.js';
import { matchPointSlowMotion, rallyTimeout, timing } from '../../config/rules.js';
import { backKeys, lessonKeys, menuKeys, musicKeys, pauseKeys } from '../../input/controls.js';
import { tapped } from '../../input/keyboard.js';
import { timeScale, updateAbilities } from '../abilities/abilities.js';
import { updateBotAbilities } from '../players/botAbilities.js';
import { PointKind } from '../rules/stats.js';
import { planReturn } from '../players/bots.js';
import { separatePartners } from '../players/bump.js';
import { updateDucks } from '../players/duck.js';
import { updateGlass } from '../ball/glass.js';
import { crowdMood } from './crowdMood.js';
import { musicCue } from './musicCue.js';
import { updateIntro } from './intro.js';
import { startDemo } from './match.js';
import { canContinue, openMenu, pauseToMenu, updateMenu } from './menu.js';
import { stepBall } from '../ball/physics.js';
import { updatePlayer } from '../players/players.js';
import { checkBodyHits, endPoint, onBallEvent } from '../rules/rally.js';
import {
  clearRecording,
  endReplay,
  recordFrame,
  shouldReplay,
  startReplay,
  updateReplay,
} from './replay.js';
import { resolvePending } from '../rules/scoring.js';
import { updateServe, updateWalk } from '../shots/serve.js';
import { updateDecoy } from '../abilities/shotAbilities.js';
import { checkHits } from '../shots/hits.js';
import {
  ball,
  displayState,
  isTraining,
  matchState,
  menuState,
  rallyState,
  timeSinceLastHit,
} from '../state.js';
import { changeLesson, isBallSettled } from './training.js';
import { Phase } from '../types.js';

export function update(rawDeltaTime: number): void {
  displayState.impacts.length = 0;
  if (tapped(musicKeys)) {
    toggleMusic();
  }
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
    if (isTraining() && !matchState.isPaused) {
      if (tapped(lessonKeys.next)) {
        changeLesson(1);
      } else if (tapped(lessonKeys.previous)) {
        changeLesson(-1);
      }
    }
    if (
      matchState.phase === Phase.GameOver &&
      matchState.gameOverElapsed > timing.gameOverInputDelay &&
      tapped(menuKeys.confirm)
    ) {
      // The first press cuts the ceremony short, the next one leaves.
      if (matchState.gameOverElapsed < ceremony.panelAt) {
        matchState.gameOverElapsed = ceremony.panelAt;
      } else {
        openMenu();
        return;
      }
    }
  }
  updateCrowd(crowdMood(), rawDeltaTime);
  updateMusic(musicCue());
  if (matchState.isPaused) {
    return;
  }
  if (displayState.hitStopRemaining > 0) {
    displayState.hitStopRemaining -= rawDeltaTime;
    return;
  }

  let slowMotion = 1;
  if (displayState.slowMotionRemaining > 0) {
    displayState.slowMotionRemaining -= rawDeltaTime;
    slowMotion = matchPointSlowMotion.scale;
  }
  const deltaTime = rawDeltaTime * physicsClock.gameSpeed * timeScale() * slowMotion;
  matchState.time += deltaTime;
  // The banner waits for the serve it announces.
  const isBannerWaiting = matchState.phase === Phase.Intro || matchState.phase === Phase.Walk;
  if (displayState.bannerRemaining > 0 && !isBannerWaiting) {
    displayState.bannerRemaining -= deltaTime;
  }
  if (displayState.cheerRemaining > 0) {
    displayState.cheerRemaining -= deltaTime;
  }
  if (displayState.groanRemaining > 0) {
    displayState.groanRemaining -= deltaTime;
  }
  if (displayState.waveRemaining > 0) {
    displayState.waveRemaining -= deltaTime;
  }
  for (const mark of displayState.marks) {
    mark.remaining -= deltaTime;
  }
  displayState.marks = displayState.marks.filter((mark) => mark.remaining > 0);
  for (const player of matchState.players) {
    player.shoutRemaining = Math.max(0, player.shoutRemaining - deltaTime);
  }
  updateGlass(deltaTime);

  if (matchState.phase === Phase.Intro) {
    updateIntro(deltaTime);
  } else if (matchState.phase === Phase.Walk) {
    updateWalk(deltaTime, tapped(menuKeys.confirm));
  } else if (matchState.phase === Phase.Serve) {
    clearRecording();
    updateServe(deltaTime);
  } else if (matchState.phase === Phase.Replay) {
    if (updateReplay(deltaTime) || tapped(menuKeys.confirm)) {
      endReplay();
      resolvePending();
    }
  } else if (matchState.phase === Phase.Rally || matchState.phase === Phase.PointOver) {
    updatePlay(deltaTime);
  } else if (matchState.phase === Phase.TrainingPause) {
    updateTrainingPause(deltaTime);
  } else {
    updateGameOver(deltaTime);
  }
}

function updatePlay(deltaTime: number): void {
  if (matchState.phase === Phase.Rally && timeSinceLastHit() > rallyTimeout) {
    endPoint(rallyState.lastHitTeam, '', PointKind.TimedOut);
  }

  updateAbilities(deltaTime);
  updateBotAbilities(deltaTime);
  planReturn();
  for (const player of matchState.players) {
    updatePlayer(player, deltaTime);
  }
  separatePartners(deltaTime);
  updateDucks();

  for (let substep = 0; substep < physicsClock.substeps; substep++) {
    for (const event of stepBall(ball, deltaTime / physicsClock.substeps)) {
      onBallEvent(event);
    }
    updateDecoy(deltaTime / physicsClock.substeps);
    if (matchState.phase === Phase.Rally) {
      checkHits();
    }
    checkBodyHits();
  }

  // The replay shows the rally and a moment after the point, not the whole pause. A demo (also the
  // balance matches) is never replayed.
  if (
    !matchState.isDemo &&
    !isTraining() &&
    (matchState.phase === Phase.Rally ||
      timing.pointPause - matchState.pointPauseRemaining < replay.tail)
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

/**
 * Between training attempts: the players settle, and the judged ball rolls on until it settles
 * too; then the curtain closes.
 */
function updateTrainingPause(deltaTime: number): void {
  for (const player of matchState.players) {
    updatePlayer(player, deltaTime);
  }
  if (matchState.pendingResult?.kind === 'landing') {
    for (let substep = 0; substep < physicsClock.substeps; substep++) {
      for (const event of stepBall(ball, deltaTime / physicsClock.substeps)) {
        onBallEvent(event);
      }
      checkBodyHits();
    }
    if (isBallSettled()) {
      matchState.pointPauseRemaining = Math.min(
        matchState.pointPauseRemaining,
        motion.trainingCurtainTime,
      );
    }
  }
  matchState.pointPauseRemaining -= deltaTime;
  if (matchState.pointPauseRemaining <= 0) {
    resolvePending();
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
