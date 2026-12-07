import { updateCrowd } from '../audio/crowd.js';
import { toggleMusic, updateMusic } from '../audio/music.js';
import { replay } from '../config/camera.js';
import { timing } from '../config/physics.js';
import { ceremony } from '../config/players.js';
import { bounceMarkFadeRate } from '../config/render.js';
import { matchPointSlowMotion, rallyTimeout, timing } from '../config/rules.js';
import { backKeys, lessonKeys, menuKeys, musicKeys, pauseKeys } from '../input/controls.js';
import { tapped } from '../input/keyboard.js';
import { timeScale, updateAbilities } from './abilities.js';
import { PointKind } from './stats.js';
import { planBots } from './bots.js';
import { separatePartners } from './bump.js';
import { updateGlass } from './glass.js';
import { crowdMood } from './crowdMood.js';
import { updateIntro } from './intro.js';
import { startDemo } from './match.js';
import { canContinue, openMenu, pauseToMenu, updateMenu } from './menu.js';
import { stepBall } from './physics.js';
import { updatePlayer } from './players.js';
import { checkBodyHits, endPoint, onBallEvent } from './rally.js';
import {
  clearRecording,
  endReplay,
  recordFrame,
  shouldReplay,
  startReplay,
  updateReplay,
} from './replay.js';
import { resolvePending } from './scoring.js';
import { updateServe, updateWalk } from './serve.js';
import { updateDecoy } from './shotAbilities.js';
import { checkHits } from './shots.js';
import {
  ball,
  displayState,
  isTraining,
  matchState,
  menuState,
  rallyState,
  timeSinceLastHit,
} from './state.js';
import { changeLesson } from './training.js';
import { Phase } from './types.js';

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
  updateMusic(menuState.isOpen);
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
  const deltaTime = rawDeltaTime * timing.gameSpeed * timeScale() * slowMotion;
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
    mark.life -= deltaTime * bounceMarkFadeRate;
  }
  displayState.marks = displayState.marks.filter((mark) => mark.life > 0);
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
  } else {
    updateGameOver(deltaTime);
  }
}

function updatePlay(deltaTime: number): void {
  if (matchState.phase === Phase.Rally && timeSinceLastHit() > rallyTimeout) {
    endPoint(rallyState.lastHitTeam, '', PointKind.TimedOut);
  }

  updateAbilities(deltaTime);
  planBots();
  for (const player of matchState.players) {
    updatePlayer(player, deltaTime);
  }
  separatePartners();

  for (let substep = 0; substep < timing.substeps; substep++) {
    for (const event of stepBall(ball, deltaTime / timing.substeps)) {
      onBallEvent(event);
    }
    updateDecoy(deltaTime / timing.substeps);
    if (matchState.phase === Phase.Rally) {
      checkHits();
      checkBodyHits();
    }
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
