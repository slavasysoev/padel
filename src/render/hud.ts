import { difficulties } from '../config/bots.js';
import { colors, screenHeight, screenWidth } from '../config/render.js';
import { deucePoints, pointLabels, setLengths, setsToWinMatch, timing } from '../config/rules.js';
import { Align, drawText, textWidth } from '../gfx/font.js';
import { drawPanel, drawRectangle, fillCircle } from '../gfx/primitives.js';
import { pointStake, setsWonBy, Stake } from '../game/stakes.js';
import { displayState, matchState, menuState, requireServer } from '../game/state.js';
import { GameMode, Phase, type Team } from '../game/types.js';
import { blinkFrame } from '../utils/math.js';
import { curtainBarHeight, elapsedSinceChange, popOffset, slideOffset } from './transitions.js';
import {
  bannerLayout,
  gameOverLayout,
  hintY,
  hudLayout,
  lineHeight,
  middleX,
  pauseLayout,
  pointMessageLayout,
  replayLayout,
} from './layout.js';

function drawAccentPanel(x: number, y: number, width: number, height: number): void {
  drawPanel(x, y, width, height, colors.panelBackground, colors.panelBorder);
}

/** Small ball: marks the serving team. */
function drawServeBall(x: number, y: number): void {
  const radius = hudLayout.serveBallRadius;
  fillCircle(x, y, radius, colors.outline);
  fillCircle(x, y, radius - 1, colors.ball);
  drawRectangle(x - 1, y - 1, 1, 1, colors.ballGlint);
}

function teamName(team: Team): string {
  if (team === 1) {
    return 'BOTS';
  }
  return matchState.mode === GameMode.DoublesTwoHumans ? 'PLAYERS' : 'YOU';
}

function drawSetPips(team: Team, x: number, y: number): void {
  const { setPipWidth, setPipHeight, setPipGap } = hudLayout;
  const setsWon = setsWonBy(team);
  for (let index = 0; index < setsToWinMatch; index++) {
    const color = index < setsWon ? colors.accent : colors.outline;
    drawRectangle(x + index * (setPipWidth + setPipGap), y, setPipWidth, setPipHeight, color);
  }
}

/** Team pill in its top corner: name, sets and games; the serve ball beside it; a caption below. */
function drawTeamPill(team: Team, caption: string): void {
  const layout = hudLayout;
  const name = teamName(team);
  const games = String(matchState.games[team]);
  const gamesWidth = textWidth(games, layout.scoreScale);
  const width = Math.max(
    layout.minPillWidth,
    layout.pillPadding * 2 + textWidth(name) + layout.nameGap + gamesWidth,
  );
  const isLeft = team === 0;
  const x = isLeft ? layout.sideMargin : screenWidth - layout.sideMargin - width;
  const y = layout.y;
  drawPanel(x, y, width, layout.height, colors.teamDark[team], colors.team[team]);
  drawText(name, x + layout.pillPadding, y + layout.nameY, colors.white);
  drawSetPips(team, x + layout.pillPadding, y + layout.setPipsY);
  drawText(
    games,
    x + width - layout.pillPadding,
    y + layout.scoreY + popOffset(elapsedSinceChange(`games${team}`, games, matchState.time)),
    colors.white,
    layout.scoreScale,
    Align.Right,
  );
  if (matchState.servingTeam === team) {
    const ballX = isLeft ? x + width + layout.serveBallGap : x - layout.serveBallGap;
    drawServeBall(ballX, y + layout.height / 2);
  }
  // A dark chip keeps the caption readable over clouds and trees.
  const captionWidth = textWidth(caption) + layout.captionPadding * 2;
  const captionX = isLeft ? x : x + width - captionWidth;
  const captionY = y + layout.height + layout.captionGap;
  drawPanel(
    captionX,
    captionY,
    captionWidth,
    layout.captionHeight,
    colors.scoreBackground,
    colors.scoreBorder,
  );
  drawText(
    caption,
    captionX + layout.captionPadding,
    captionY + layout.captionPadding,
    colors.textSoft,
    1,
    Align.Left,
    false,
  );
}

export function drawHud(): void {
  drawTeamPill(0, `TO ${setLengths[menuState.setLengthIndex]}`);
  drawTeamPill(1, difficulties[menuState.difficultyIndex].name);

  const layout = hudLayout;
  const [leftPoints, rightPoints] = matchState.points;
  const isDeuce = leftPoints === deucePoints && rightPoints === deucePoints;
  const pointsText = isDeuce ? 'DEUCE' : `${pointLabels[leftPoints]} - ${pointLabels[rightPoints]}`;
  const width = textWidth(pointsText, layout.scoreScale) + layout.pointsPadding * 2;
  drawPanel(
    Math.round(middleX - width / 2),
    layout.y,
    width,
    layout.height,
    colors.scoreBackground,
    colors.scoreBorder,
  );
  drawText(
    pointsText,
    middleX,
    layout.y + layout.scoreY + popOffset(elapsedSinceChange('points', pointsText, matchState.time)),
    isDeuce ? colors.warning : colors.accent,
    layout.scoreScale,
    Align.Center,
  );
  drawPointStake();
}

/** Under the points, blinking in the team's color: the point may win them the set or the match. */
function drawPointStake(): void {
  const atStake = pointStake();
  // Once the point is won, the score is still the old one until the pause ends.
  if (!atStake || matchState.pendingResult?.kind === 'point') {
    return;
  }
  const layout = hudLayout;
  const text = atStake.stake === Stake.Match ? 'MATCH POINT' : 'SET POINT';
  const width = textWidth(text) + layout.captionPadding * 2;
  const x = Math.round(middleX - width / 2);
  const y = layout.y + layout.height + layout.captionGap;
  const isLit = blinkFrame(matchState.time, layout.stakeBlinkFps) === 0;
  drawPanel(
    x,
    y,
    width,
    layout.captionHeight,
    colors.teamDark[atStake.team],
    isLit ? colors.white : colors.team[atStake.team],
  );
  drawText(text, x + layout.captionPadding, y + layout.captionPadding, colors.white);
}

export function drawServeHint(): void {
  if (matchState.phase !== Phase.Serve) {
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
      Align.Center,
    );
  } else {
    drawText('OPPONENT SERVES', middleX, hintY, colors.textSoft, 1, Align.Center);
  }
  if (matchState.faults === 1) {
    drawText('SECOND SERVE', middleX, hintY - lineHeight, colors.warning, 1, Align.Center);
  }
}

export function drawBanner(): void {
  const isShown = displayState.bannerRemaining > 0 && matchState.phase === Phase.Serve;
  const elapsed = elapsedSinceChange('banner', String(isShown), matchState.time);
  if (!isShown) {
    return;
  }
  const layout = bannerLayout;
  const y = layout.y + slideOffset(elapsed, layout.y + layout.height);
  const width = textWidth(displayState.banner, layout.scale) + layout.padding * 2;
  drawAccentPanel(Math.round(middleX - width / 2), y, width, layout.height);
  drawText(
    displayState.banner,
    middleX,
    y + layout.textOffset,
    colors.accent,
    layout.scale,
    Align.Center,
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
  const isShown = matchState.phase === Phase.PointOver;
  const elapsed = elapsedSinceChange('pointMessage', String(isShown), matchState.time);
  if (!isShown) {
    return;
  }
  const layout = pointMessageLayout;
  const hasReason = displayState.pointReason.length > 0;
  const height = hasReason ? layout.heightWithReason : layout.height;
  const y = layout.y + slideOffset(elapsed, layout.y + height);
  drawAccentPanel(middleX - layout.width / 2, y, layout.width, height);
  if (hasReason) {
    drawText(
      displayState.pointReason,
      middleX,
      y + layout.reasonOffset,
      colors.warning,
      1,
      Align.Center,
    );
  }
  drawText(
    displayState.pointHeadline,
    middleX,
    y + (hasReason ? layout.headlineWithReasonOffset : layout.headlineOffset),
    headlineColor(),
    layout.headlineScale,
    Align.Center,
  );
}

export function drawGameOver(): void {
  if (matchState.phase !== Phase.GameOver) {
    return;
  }
  drawRectangle(0, 0, screenWidth, screenHeight, colors.gameOverOverlay);
  const layout = gameOverLayout;
  const y = layout.y;
  drawAccentPanel(middleX - layout.width / 2, y, layout.width, layout.height);
  const isVictory = matchState.winner === 0;
  drawText(
    isVictory ? 'VICTORY!' : 'DEFEAT',
    middleX,
    y + layout.titleOffset,
    isVictory ? colors.accent : colors.team[1],
    layout.titleScale,
    Align.Center,
  );
  drawText(
    matchState.setScores.map((games) => games.join(':')).join('  '),
    middleX,
    y + layout.gamesOffset,
    colors.white,
    layout.gamesScale,
    Align.Center,
  );
  if (matchState.gameOverElapsed > timing.gameOverInputDelay) {
    drawText('SPACE - MENU', middleX, y + layout.hintOffset, colors.textSoft, 1, Align.Center);
  }
}

/** Two bars open from the middle of the screen on a new match and a new set. */
export function drawCurtain(): void {
  const set = `${matchState.startTime}:${matchState.setScores.length}`;
  const barHeight = curtainBarHeight(elapsedSinceChange('curtain', set, matchState.time));
  if (barHeight === 0) {
    return;
  }
  drawRectangle(0, 0, screenWidth, barHeight, colors.outline);
  drawRectangle(0, screenHeight - barHeight, screenWidth, barHeight, colors.outline);
}

export function drawPause(): void {
  if (!matchState.isPaused) {
    return;
  }
  const layout = pauseLayout;
  drawAccentPanel(middleX - layout.width / 2, layout.y, layout.width, layout.height);
  drawText(
    'PAUSE',
    middleX,
    layout.y + layout.textOffset,
    colors.white,
    layout.scale,
    Align.Center,
  );
}

/** Letterbox bars, a blinking "recording" dot and how to skip. */
export function drawReplayOverlay(): void {
  const layout = replayLayout;
  drawRectangle(0, 0, screenWidth, layout.barHeight, colors.replayBars);
  drawRectangle(
    0,
    screenHeight - layout.barHeight,
    screenWidth,
    layout.barHeight,
    colors.replayBars,
  );
  if (blinkFrame(matchState.time, layout.blinkFps) === 0) {
    fillCircle(layout.dotX, layout.dotY, layout.dotRadius, colors.replayDot);
  }
  drawText('REPLAY', layout.labelX, layout.labelY, colors.white, 1, Align.Left, false);
  drawText(
    'SPACE/ENTER - SKIP',
    screenWidth - layout.hintMargin,
    screenHeight - layout.hintY,
    colors.textDim,
    1,
    Align.Right,
    false,
  );
}
