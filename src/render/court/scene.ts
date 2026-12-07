import { type Player, Phase } from '../../game/types.js';
import { type Figure, drawFigureImage, silhouetteOf } from '../players/figure.js';
import { drawingContext } from '../../gfx/canvas.js';
import { isCeremony, isAtTrophy, isTrophyHolder } from '../players/playerPose.js';
import { matchState, isTraining, displayState, ball, rallyState } from '../../game/state.js';
import {
  drawTrophy,
  trophyHeight,
  drawAbilityBar,
  drawStunStars,
  abilityBarSpace,
  drawHumanMarker,
  drawChargeBar,
  markerGap,
  playerNumberGap,
  drawShoutBubble,
} from '../players/playerOverlay.js';
import { bodyTints, bounceMarkLifetime, bounceMarkAlpha } from '../../config/render.js';
import { fullTurn } from '../../utils/math.js';
import { type ServeBall, isBallAway } from '../players/serveBall.js';
import { projectToScreen } from '../../gfx/projection.js';
import { drawRectangle } from '../../gfx/primitives.js';
import { drawBallShadow, drawBallMark, drawServeAim, drawRallyAims } from './ballScene.js';
import { light } from './lighting.js';
import { drawNetShadow } from './net.js';
import { drawPlayerShadow } from './shadows.js';

const bounceMarkHalfWidth = 2;

export function drawPlayer(player: Player, figure: Figure): void {
  const { footX, footY } = figure;
  drawingContext.save();
  drawingContext.translate(footX, footY);
  drawFigureImage(figure, figure.sprite);
  const tint = bodyTintOf(player);
  if (tint) {
    drawingContext.globalAlpha = tint.alpha;
    drawFigureImage(figure, silhouetteOf(figure.sprite, tint.color));
  }
  drawingContext.restore();

  const top = footY - figure.lift - figure.height;
  // Neither the intro nor the ceremony is the time for bars and markers.
  if (isCeremony() || matchState.phase === Phase.Intro) {
    if (isAtTrophy(player) && isTrophyHolder(player)) {
      drawTrophy(footX, footY - figure.lift - Math.round(trophyHeight * figure.scale));
    }
    return;
  }
  // The training has neither abilities nor fatigue.
  if (!isTraining()) {
    drawAbilityBar(player, footX, top);
  }
  if (player.stunRemaining > 0) {
    drawStunStars(footX, top);
  }
  const aboveBar = top - abilityBarSpace;
  if (player.humanNumber > 0) {
    drawHumanMarker(player, footX, aboveBar);
  }
  if (player.isCharging) {
    drawChargeBar(player, footX, aboveBar);
  }
  if (player.shoutRemaining > 0) {
    const markerHeight = player.humanNumber > 0 ? markerGap + playerNumberGap : 0;
    drawShoutBubble(player.shout, footX, aboveBar - markerHeight);
  }
}

/** A frozen body is icy blue; one in a rage pulses red. */
function bodyTintOf(player: Player): { color: string; alpha: number } | null {
  if (player.slowRemaining > 0) {
    return bodyTints.frozen;
  }
  if (player.berserkRemaining > 0) {
    const { color, alpha, pulsesPerSecond } = bodyTints.rage;
    const pulse = (1 + Math.sin(fullTurn * pulsesPerSecond * matchState.time)) / 2;
    return { color, alpha: alpha * pulse };
  }
  return null;
}

/** Shadows, bounce marks and the aims — everything lying on the floor. */
export function drawGroundLayer(figures: readonly Figure[], heldBall: ServeBall | null): void {
  for (const mark of displayState.marks) {
    const [x, y] = projectToScreen(mark.x, mark.y, 0);
    const alpha = (mark.remaining / bounceMarkLifetime) * bounceMarkAlpha;
    drawRectangle(
      x - bounceMarkHalfWidth,
      y,
      bounceMarkHalfWidth * 2,
      1,
      `rgba(255,255,255,${alpha.toFixed(2)})`,
    );
  }

  for (const caster of light.shadows) {
    drawNetShadow(caster);
    for (const figure of figures) {
      drawPlayerShadow(figure, caster);
    }
    if (!isBallAway()) {
      drawBallShadow(caster, ball, heldBall);
    }
    if (rallyState.decoy) {
      drawBallShadow(caster, rallyState.decoy);
    }
  }
  drawBallMark();

  drawServeAim();
  drawRallyAims();
}
