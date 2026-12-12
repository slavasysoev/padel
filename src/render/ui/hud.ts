import { difficulties } from '../../config/bots.js';
import { ceremony } from '../../config/players.js';
import { colors, motion, screenWidth, rampShade } from '../../config/render.js';
import {
  deucePoints,
  pointLabels,
  setLengths,
  setsToWinMatch,
  timing,
  trainingCurtainTime,
} from '../../config/rules.js';
import { drawingContext } from '../../gfx/canvas.js';
import { Align, drawText, textWidth } from '../../gfx/font.js';
import { frame } from '../../gfx/frame.js';
import { drawPanel, drawRectangle, fillCircle } from '../../gfx/primitives.js';
import { lockToPalette } from '../../gfx/paletteLock.js';
import { abilityKinds } from '../../game/abilities/loadout.js';
import { isTiebreak, pointStake, setsWonBy, Stake } from '../../game/rules/stakes.js';
import { abilityHighlights, matchStats, type OwnAbility } from '../../game/rules/stats.js';
import {
  displayState,
  matchState,
  menuState,
  rallyState,
  isTraining,
  requireServer,
  trainingState,
} from '../../game/state.js';
import { serveLabel } from '../../game/match/match.js';
import { GameMode, Phase, type Player, Team } from '../../game/types.js';
import { blinkFrame } from '../../utils/math.js';
import { teamColor, teamDarkColor } from '../players/teamLook.js';
import { abilityNames } from './abilityLook.js';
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
  if (team === Team.Second) {
    return matchState.opponents.name;
  }
  return matchState.ownName;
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
  const isLeft = team === Team.First;
  const x = isLeft ? layout.sideMargin : screenWidth - layout.sideMargin - width;
  const y = layout.y;
  drawPanel(x, y, width, layout.height, teamDarkColor(team), teamColor(team));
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
  drawTeamPill(Team.First, `TO ${setLengths[menuState.setLengthIndex]}`);
  drawTeamPill(Team.Second, difficulties[menuState.difficultyIndex].name);

  const layout = hudLayout;
  const [leftPoints, rightPoints] = matchState.points;
  const isTiebreakGame = isTiebreak(matchState.games);
  const isDeuce = !isTiebreakGame && leftPoints === deucePoints && rightPoints === deucePoints;
  let pointsText = `${leftPoints} - ${rightPoints}`;
  if (isDeuce) {
    pointsText = 'DEUCE';
  } else if (!isTiebreakGame) {
    pointsText = `${pointLabels[leftPoints]} - ${pointLabels[rightPoints]}`;
  }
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
    teamDarkColor(atStake.team),
    isLit ? colors.white : teamColor(atStake.team),
  );
  drawText(text, x + layout.captionPadding, y + layout.captionPadding, colors.white);
}

export function drawServeHint(): void {
  if (matchState.phase !== Phase.Serve) {
    return;
  }
  const server = requireServer();
  if (server.controls) {
    drawText(
      `${server.controls.hitLabel} - HOLD/RELEASE TO SERVE`,
      middleX,
      hintY,
      colors.white,
      1,
      Align.Center,
    );
    drawText(
      `${rallyState.serveKind.toUpperCase()} SERVE (${server.controls.serveKindsLabel})`,
      middleX,
      hintY - lineHeight,
      colors.textSoft,
      1,
      Align.Center,
    );
  } else {
    drawText(serveLabel(server.team), middleX, hintY, colors.textSoft, 1, Align.Center);
  }
  if (matchState.faults === 1) {
    const y = hintY - (server.controls ? 2 : 1) * lineHeight;
    drawText('SECOND SERVE', middleX, y, colors.warning, 1, Align.Center);
  }
}

export function drawBanner(): void {
  const isShown = displayState.bannerRemaining > 0 && matchState.phase === Phase.Serve;
  const elapsed = elapsedSinceChange('banner', String(isShown), matchState.time);
  if (!isShown) {
    return;
  }
  const layout = bannerLayout;
  const y = layout.y + slideOffset(elapsed, layout.y + layout.height - frame.top);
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
    return teamColor(pending.winner);
  }
  return pending ? colors.white : colors.playerTeam;
}

export function drawPointMessage(): void {
  // The pause before a training feed has no message.
  const isPause = matchState.phase === Phase.PointOver || matchState.phase === Phase.TrainingPause;
  const isShown = isPause && displayState.pointHeadline.length > 0;
  const elapsed = elapsedSinceChange('pointMessage', String(isShown), matchState.time);
  if (!isShown) {
    return;
  }
  const layout = pointMessageLayout;
  const hasReason = displayState.pointReason.length > 0;
  const height = hasReason ? layout.heightWithReason : layout.height;
  const y = layout.y + slideOffset(elapsed, layout.y + height - frame.top);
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

/** Rows of the table: the caption and what the stats hold for each team. */
const statRows: { caption: string; values: () => readonly [number, number] }[] = [
  { caption: 'POINTS', values: () => matchStats.pointsWon },
  { caption: 'WINNERS', values: () => matchStats.winners },
  { caption: 'ACES', values: () => matchStats.aces },
  { caption: 'ERRORS', values: () => matchStats.errors },
  { caption: 'DOUBLE FAULTS', values: () => matchStats.doubleFaults },
];

/** The match in numbers: a caption in the middle, the player's value left and the bots' right. */
function drawMatchStats(top: number): void {
  const layout = gameOverLayout;
  statRows.forEach((row, index) => {
    const y = top + index * layout.statsStep;
    const [own, other] = row.values();
    drawText(row.caption, middleX, y, colors.textSoft, 1, Align.Center);
    drawText(String(own), middleX - layout.statsHalfWidth, y, colors.playerTeam, 1, Align.Left);
    drawText(
      String(other),
      middleX + layout.statsHalfWidth,
      y,
      teamColor(Team.Second),
      1,
      Align.Right,
    );
  });
  drawText(
    `LONGEST RALLY: ${matchStats.longestRally}`,
    middleX,
    top + statRows.length * layout.statsStep,
    colors.white,
    1,
    Align.Center,
  );
}

function playerName(player: Player): string {
  if (player.humanNumber > 0) {
    return 'YOU';
  }
  if (player.team === Team.First) {
    return 'MATE';
  }
  return matchState.mode === GameMode.Singles ? 'BOT' : `BOT ${player.indexInTeam + 1}`;
}

/** A row of the abilities' table: its used, won and lost columns. */
function drawAbilityColumns(values: (string | number)[], y: number, color: string): void {
  const { usedX, wonX, lostX } = gameOverLayout;
  [usedX, wonX, lostX].forEach((x, index) => {
    drawText(String(values[index]), middleX + x, y, color, 1, Align.Right);
  });
}

/**
 * Each of the humans' abilities: the points it was used in, won and lost; then the best and the
 * worst of everyone's, `shift` lower for the rows added.
 */
function drawAbilityStats(panelY: number, rows: OwnAbility[], shift: number): void {
  const layout = gameOverLayout;
  const headerY = panelY + layout.abilitiesOffset;
  drawText('SKILLS', middleX + layout.playerX, headerY, colors.textSoft);
  drawAbilityColumns(['USED', 'WON', 'LOST'], headerY, colors.textSoft);
  rows.forEach(({ player, ability }, index) => {
    const y = headerY + (index + 1) * layout.statsStep;
    const { won, lost } = matchStats.abilityTallies.get(player)?.get(ability) ?? {
      won: 0,
      lost: 0,
    };
    drawText(playerName(player), middleX + layout.playerX, y, teamColor(player.team));
    drawText(abilityNames[ability], middleX + layout.abilityX, y, colors.white);
    drawAbilityColumns([won + lost, won, lost], y, colors.white);
  });
  const highlights = abilityHighlights();
  if (!highlights) {
    return;
  }
  const lines = [
    { caption: 'BEST', own: highlights.best, color: colors.accent },
    { caption: 'WORST', own: highlights.worst, color: colors.textSoft },
  ];
  lines.forEach(({ caption, own, color }, index) => {
    drawText(
      `${caption}: ${abilityNames[own.ability]} (${playerName(own.player)})`,
      middleX,
      panelY + layout.highlightsOffset + shift + index * layout.statsStep,
      color,
      1,
      Align.Center,
    );
  });
}

export function drawGameOver(): void {
  if (matchState.phase !== Phase.GameOver) {
    return;
  }
  // The ceremony is watched first.
  if (matchState.gameOverElapsed < ceremony.panelAt) {
    if (matchState.gameOverElapsed > timing.gameOverInputDelay) {
      drawText('SPACE - SKIP', middleX, hintY, colors.textSoft, 1, Align.Center);
    }
    return;
  }
  lockToPalette(drawingContext, rampShade.gameOver);
  const layout = gameOverLayout;
  const y = layout.y;
  const abilityRows = matchState.players
    .filter(({ humanNumber }) => humanNumber > 0)
    .flatMap((player) => player.abilities.map(({ ability }) => ({ player, ability })));
  const shift = (abilityRows.length - abilityKinds.length) * layout.statsStep;
  drawAccentPanel(middleX - layout.width / 2, y, layout.width, layout.height + shift);
  const isVictory = matchState.winner === Team.First;
  drawText(
    isVictory ? 'VICTORY!' : 'DEFEAT',
    middleX,
    y + layout.titleOffset,
    isVictory ? colors.accent : teamColor(Team.Second),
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
  drawMatchStats(y + layout.statsOffset);
  drawAbilityStats(y, abilityRows, shift);
  if (matchState.gameOverElapsed > timing.gameOverInputDelay) {
    drawText(
      'SPACE - MENU',
      middleX,
      y + layout.hintOffset + shift,
      colors.textSoft,
      1,
      Align.Center,
    );
  }
}

/**
 * Two bars open from the middle of the screen on a new match, a new set and a new training attempt;
 * they close on the attempt once its ball has settled.
 */
export function drawCurtain(): void {
  const opening = `${matchState.startTime}:${matchState.setScores.length}:${trainingState.attemptsOver}`;
  const duration = isTraining() ? trainingCurtainTime : motion.curtainTime;
  const barHeight = Math.max(
    curtainBarHeight(elapsedSinceChange('curtain', opening, matchState.time), duration),
    closingCurtainHeight(),
  );
  if (barHeight === 0) {
    return;
  }
  drawRectangle(frame.left, frame.top, frame.width, barHeight, colors.outline);
  drawRectangle(frame.left, frame.bottom - barHeight, frame.width, barHeight, colors.outline);
}

/** The bars closing over the last moments of a training attempt's landing. */
function closingCurtainHeight(): number {
  const remaining = matchState.pointPauseRemaining;
  const isClosing =
    matchState.phase === Phase.TrainingPause &&
    matchState.pendingResult?.kind === 'landing' &&
    remaining < trainingCurtainTime;
  return isClosing ? curtainBarHeight(remaining, trainingCurtainTime) : 0;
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
  const { left, top, right, bottom, width } = frame;
  drawRectangle(left, top, width, layout.barHeight, colors.replayBars);
  drawRectangle(left, bottom - layout.barHeight, width, layout.barHeight, colors.replayBars);
  if (blinkFrame(matchState.time, layout.blinkFps) === 0) {
    fillCircle(left + layout.dotX, top + layout.dotY, layout.dotRadius, colors.replayDot);
  }
  drawText('REPLAY', left + layout.labelX, top + layout.labelY, colors.white, 1, Align.Left, false);
  drawText(
    'SPACE/ENTER - SKIP',
    right - layout.hintMargin,
    bottom - layout.hintY,
    colors.textDim,
    1,
    Align.Right,
    false,
  );
}
