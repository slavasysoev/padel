import { replay } from '../../config/camera.js';
import { physicsClock } from '../../config/physics.js';
import { ceremony } from '../../config/players.js';
import {
  matchPointSlowMotion,
  rallyTimeout,
  timing,
  trainingCurtainTime,
} from '../../config/rules.js';
import { countDown } from '../../utils/math.js';
import { updateAbilities } from '../abilities/abilities.js';
import { timeScale } from '../abilities/status.js';
import { updateBotAbilities } from '../players/botAbilities.js';
import { PointKind } from '../rules/stats.js';
import { planReturn } from '../players/bots.js';
import { separatePartners } from '../players/bump.js';
import { updateDucks } from '../players/duck.js';
import { updateGlass } from '../ball/glass.js';
import { updateIntro } from './intro.js';
import { startDemo } from './match.js';
import { canContinue, openMenu, pauseToMenu, updateMenu } from './menu.js';
import { stepBall } from '../ball/physics.js';
import { updatePlayer } from '../players/players.js';
import { checkBodyHits, checkNetTouches, endPoint, onBallEvent } from '../rules/rally.js';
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
  frameOutput,
  ball,
  displayState,
  isTraining,
  matchState,
  menuState,
  rallyState,
  timeSinceLastHit,
} from '../state.js';
import { changeLesson, isBallSettled } from './training.js';
import { type FrameInput, idleHumanInput, isHuman, Phase } from '../types.js';

/** One frame of the game, played by what the keys ask for in `input`. */
export function update(rawDeltaTime: number, input: FrameInput): void {
  frameOutput.events.length = 0;
  frameOutput.sounds.length = 0;
  const keys = input.app;
  for (const player of matchState.players) {
    if (isHuman(player)) {
      player.input = input.humans.get(player.controls) ?? idleHumanInput;
    }
  }
  if (menuState.isOpen) {
    updateMenu(keys);
  } else {
    if (keys.back) {
      if (canContinue()) {
        pauseToMenu();
      } else {
        openMenu();
      }
      return;
    }
    if (keys.pause) {
      matchState.isPaused = !matchState.isPaused;
    }
    if (isTraining() && !matchState.isPaused) {
      if (keys.nextLesson) {
        changeLesson(1);
      } else if (keys.previousLesson) {
        changeLesson(-1);
      }
    }
    if (
      matchState.phase === Phase.GameOver &&
      matchState.gameOverElapsed > timing.gameOverInputDelay &&
      keys.confirm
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
  if (matchState.isPaused) {
    return;
  }
  if (displayState.hitStopRemaining > 0) {
    displayState.hitStopRemaining = countDown(displayState.hitStopRemaining, rawDeltaTime);
    return;
  }

  const slowMotion = displayState.slowMotionRemaining > 0 ? matchPointSlowMotion.scale : 1;
  displayState.slowMotionRemaining = countDown(displayState.slowMotionRemaining, rawDeltaTime);
  const deltaTime = rawDeltaTime * physicsClock.gameSpeed * timeScale() * slowMotion;
  matchState.time += deltaTime;
  // The banner waits for the serve it announces.
  const isBannerWaiting = matchState.phase === Phase.Intro || matchState.phase === Phase.Walk;
  if (!isBannerWaiting) {
    displayState.bannerRemaining = countDown(displayState.bannerRemaining, deltaTime);
  }
  displayState.cheerRemaining = countDown(displayState.cheerRemaining, deltaTime);
  displayState.groanRemaining = countDown(displayState.groanRemaining, deltaTime);
  displayState.waveRemaining = countDown(displayState.waveRemaining, deltaTime);
  for (const mark of displayState.marks) {
    mark.remaining -= deltaTime;
  }
  displayState.marks = displayState.marks.filter((mark) => mark.remaining > 0);
  for (const player of matchState.players) {
    player.shoutRemaining = countDown(player.shoutRemaining, deltaTime);
  }
  updateGlass(deltaTime);

  if (matchState.phase === Phase.Intro) {
    updateIntro(deltaTime);
  } else if (matchState.phase === Phase.Walk) {
    updateWalk(deltaTime, keys.confirm);
  } else if (matchState.phase === Phase.Serve) {
    clearRecording();
    updateServe(deltaTime);
  } else if (matchState.phase === Phase.Replay) {
    if (updateReplay(deltaTime) || keys.confirm) {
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
  checkNetTouches();
  separatePartners(deltaTime);
  updateDucks();

  stepPhysics(deltaTime, (substepTime) => {
    updateDecoy(substepTime);
    if (matchState.phase === Phase.Rally) {
      checkHits();
    }
  });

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
    matchState.pointPauseRemaining = countDown(matchState.pointPauseRemaining, deltaTime);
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
    stepPhysics(deltaTime);
    if (isBallSettled()) {
      matchState.pointPauseRemaining = Math.min(
        matchState.pointPauseRemaining,
        trainingCurtainTime,
      );
    }
  }
  matchState.pointPauseRemaining = countDown(matchState.pointPauseRemaining, deltaTime);
  if (matchState.pointPauseRemaining <= 0) {
    resolvePending();
  }
}

/**
 * Moves the ball in `physicsClock.substeps` steps, reacting to what it does and to the bodies it
 * meets; `eachSubstep` runs before the bodies are checked.
 */
function stepPhysics(deltaTime: number, eachSubstep?: (substepTime: number) => void): void {
  const substepTime = deltaTime / physicsClock.substeps;
  for (let substep = 0; substep < physicsClock.substeps; substep++) {
    for (const event of stepBall(ball, substepTime)) {
      onBallEvent(event);
    }
    eachSubstep?.(substepTime);
    checkBodyHits();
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
