import { difficulties } from '../config/ai.js';
import { colors, hudHeight, screenHeight, screenWidth } from '../config/render.js';
import { goldenPoint, pointLabels, setLengths, timing } from '../config/rules.js';
import { drawText, textWidth } from '../gfx/font.js';
import { drawPanel, drawRectangle } from '../gfx/primitives.js';
import { displayState, matchState, menuState, requireServer } from '../game/state.js';
import { GameMode } from '../game/types.js';
import {
  bannerLayout,
  gameOverLayout,
  hintY,
  hudLayout,
  lineHeight,
  middleX,
  padding,
  pauseLayout,
  pointMessageLayout,
} from './layout.js';

const dotGap = 4;
const bannerTextOffset = 7;
const reasonOffset = 6;
const headlineWithReasonOffset = 18;
const headlineOffset = 7;
const titleOffset = 12;
const gamesOffset = 38;
const hintOffset = 58;
const pauseTextOffset = 7;

function drawAccentPanel(x: number, y: number, width: number, height: number): void {
  drawPanel(x, y, width, height, colors.panelBackground, colors.accent);
}

export function drawHud(): void {
  drawRectangle(0, 0, screenWidth, hudHeight, colors.hudBackground);
  drawRectangle(0, hudHeight, screenWidth, 1, colors.standsEdge);

  const leftLabel = matchState.mode === GameMode.DoublesTwoHumans ? 'PLAYERS' : 'YOU';
  const rightLabel = 'CPU';
  drawText(leftLabel, padding, hudLayout.row1, colors.team[0]);
  drawText(rightLabel, screenWidth - padding, hudLayout.row1, colors.team[1], 1, 'right');
  drawText(
    difficulties[menuState.difficultyIndex].name,
    screenWidth - padding,
    hudLayout.row2,
    colors.textMuted,
    1,
    'right',
  );
  drawText(`TO ${setLengths[menuState.setLengthIndex]}`, padding, hudLayout.row2, colors.textMuted);

  // Ball next to the serving team.
  const dotSize = hudLayout.serveDotSize;
  const dotX =
    matchState.servingTeam === 0
      ? padding + textWidth(leftLabel) + dotGap
      : screenWidth - padding - textWidth(rightLabel) - dotGap - dotSize;
  drawRectangle(dotX, hudLayout.serveDotY, dotSize, dotSize, colors.ball);

  drawText(
    `${matchState.games[0]} : ${matchState.games[1]}`,
    middleX,
    hudLayout.row1,
    colors.white,
    1,
    'center',
  );
  const [leftPoints, rightPoints] = matchState.points;
  const pointsText =
    leftPoints === goldenPoint && rightPoints === goldenPoint
      ? 'GOLDEN POINT'
      : `${pointLabels[leftPoints]} : ${pointLabels[rightPoints]}`;
  drawText(pointsText, middleX, hudLayout.row2, colors.accent, 1, 'center');
}

export function drawServeHint(): void {
  if (matchState.phase !== 'serve') {
    return;
  }
  const server = requireServer();
  if (server.controls) {
    const playerPrefix =
      matchState.mode === GameMode.DoublesTwoHumans ? `PLAYER ${server.humanNumber}: ` : '';
    drawText(
      `${playerPrefix}${server.controls.hitLabel} - HOLD/RELEASE TO SERVE`,
      middleX,
      hintY,
      colors.white,
      1,
      'center',
    );
  } else {
    drawText('OPPONENT SERVES', middleX, hintY, colors.textSoft, 1, 'center');
  }
  if (matchState.faults === 1) {
    drawText('SECOND SERVE', middleX, hintY - lineHeight, colors.warning, 1, 'center');
  }
}

export function drawBanner(): void {
  if (displayState.bannerRemaining <= 0 || matchState.phase !== 'serve') {
    return;
  }
  drawAccentPanel(
    middleX - bannerLayout.width / 2,
    bannerLayout.y,
    bannerLayout.width,
    bannerLayout.height,
  );
  drawText(
    displayState.banner,
    middleX,
    bannerLayout.y + bannerTextOffset,
    colors.white,
    1,
    'center',
  );
}

/** The headline is colored by the winner of the point; a second serve is neutral. */
function headlineColor(): string {
  const pending = matchState.pendingResult;
  if (pending?.kind === 'point') {
    return colors.team[pending.winner];
  }
  return pending ? colors.white : colors.team[0];
}

export function drawPointMessage(): void {
  if (matchState.phase !== 'pointOver') {
    return;
  }
  const hasReason = displayState.pointReason.length > 0;
  const height = hasReason ? pointMessageLayout.heightWithReason : pointMessageLayout.height;
  const y = pointMessageLayout.y;
  drawAccentPanel(middleX - pointMessageLayout.width / 2, y, pointMessageLayout.width, height);
  if (hasReason) {
    drawText(displayState.pointReason, middleX, y + reasonOffset, colors.warning, 1, 'center');
  }
  drawText(
    displayState.pointHeadline,
    middleX,
    hasReason ? y + headlineWithReasonOffset : y + headlineOffset,
    headlineColor(),
    1,
    'center',
  );
}

export function drawGameOver(): void {
  if (matchState.phase !== 'gameOver') {
    return;
  }
  drawRectangle(0, 0, screenWidth, screenHeight, colors.gameOverOverlay);
  const { width, y, height } = gameOverLayout;
  drawAccentPanel(middleX - width / 2, y, width, height);
  const isVictory = matchState.winner === 0;
  drawText(
    isVictory ? 'VICTORY!' : 'DEFEAT',
    middleX,
    y + titleOffset,
    isVictory ? colors.accent : colors.team[1],
    2,
    'center',
  );
  drawText(
    `GAMES ${matchState.games[0]} : ${matchState.games[1]}`,
    middleX,
    y + gamesOffset,
    colors.white,
    1,
    'center',
  );
  if (matchState.gameOverElapsed > timing.gameOverInputDelay) {
    drawText('SPACE - MENU', middleX, y + hintOffset, colors.textSoft, 1, 'center');
  }
}

export function drawPause(): void {
  if (!matchState.isPaused) {
    return;
  }
  drawAccentPanel(
    middleX - pauseLayout.width / 2,
    pauseLayout.y,
    pauseLayout.width,
    pauseLayout.height,
  );
  drawText('PAUSE', middleX, pauseLayout.y + pauseTextOffset, colors.white, 2, 'center');
}
