import { type Player, Phase, isHuman } from '../../game/types.js';
import { type Figure, drawFigureImage, frostedOf, silhouetteOf } from '../players/figure.js';
import { frostShareOf } from '../effects/abilityBlasts.js';
import { drawingContext, drawInto, sceneShade, setSceneShade } from '../../gfx/canvas.js';
import { isTrophyHolder } from '../players/playerPose.js';
import { isCeremony, isAtTrophy } from '../players/playerActs.js';
import { matchState, isTraining, displayState, ball, courtEffects } from '../../game/state.js';
import {
  drawTrophy,
  trophyHeight,
  drawManaBar,
  drawStunStars,
  manaBarSpace,
  drawHumanMarker,
  drawChargeBar,
  markerGap,
  drawShoutBubble,
} from '../players/playerOverlay.js';
import { bodyTints, bounceMarkAlpha, colors, floorShade } from '../../config/render.js';
import { bounceMarkLifetime } from '../../config/rules.js';
import { fullTurn } from '../../utils/math.js';
import { type ServeBall, isBallAway } from '../players/serveBall.js';
import { projectToScreen } from '../../gfx/projection.js';
import { drawRectangle } from '../../gfx/primitives.js';
import {
  drawBallShadow,
  drawBallMark,
  drawServeAim,
  drawRallyAims,
  drawTrainingTarget,
} from './ballScene.js';
import { light, litFloorOf, stepsAt } from './lighting.js';
import { drawNetShadow } from './net.js';
import { drawFloorShade, drawPlayerShadow } from './shadows.js';
import { drawWallShadows } from './wallShadows.js';

const bounceMarkHalfWidth = 2;

export function drawPlayer(player: Player, figure: Figure): void {
  const { footX, footY } = figure;
  const sceneSteps = sceneShade;
  // A floodlight's pool lights the body standing in it.
  setSceneShade(stepsAt(footX, footY));
  drawingContext.save();
  drawingContext.translate(footX, footY);
  drawFigureImage(figure, figure.sprite);
  const frost = frostShareOf(player);
  if (frost > 0) {
    drawFrost(figure, frost);
  }
  const tint = bodyTintOf(player);
  if (tint) {
    drawFigureImage(figure, silhouetteOf(figure.sprite, tint));
  }
  drawingContext.restore();
  setSceneShade(sceneSteps);

  const top = footY - figure.lift - figure.height;
  // Neither the intro nor the ceremony is the time for bars and markers.
  if (isCeremony() || matchState.phase === Phase.Intro) {
    if (isAtTrophy(player) && isTrophyHolder(player)) {
      drawTrophy(footX, footY - figure.lift - Math.round(trophyHeight * figure.scale));
    }
    return;
  }
  // Bars, markers and shouts are the interface: the light does not dim them.
  drawInto(
    drawingContext,
    () => {
      // The training refills the mana for each attempt, and nobody tires.
      if (!isTraining()) {
        drawManaBar(player, footX, top);
      }
      if (player.effects.stunRemaining > 0) {
        drawStunStars(footX, top);
      }
      const aboveBar = top - manaBarSpace;
      if (isHuman(player)) {
        drawHumanMarker(player, footX, aboveBar);
      }
      if (isHuman(player) && player.isCharging) {
        drawChargeBar(player, footX, aboveBar);
      }
      if (player.shoutRemaining > 0) {
        const markerHeight = isHuman(player) ? markerGap : 0;
        drawShoutBubble(player.shout, footX, aboveBar - markerHeight);
      }
    },
    0,
  );
}

/** The ice creeps up the body from the feet to `share` of its height. */
function drawFrost(figure: Figure, share: number): void {
  const height = Math.ceil(figure.height * share);
  const { width } = figure.sprite;
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(-width, -figure.lift - height, 2 * width, height);
  drawingContext.clip();
  drawFigureImage(figure, frostedOf(figure.sprite));
  drawingContext.restore();
}

/** A frozen body is icy blue; one in a rage pulses red. */
function bodyTintOf(player: Player): { color: string; alpha: number } | null {
  if (player.effects.slowRemaining > 0) {
    return bodyTints.frozen;
  }
  if (player.effects.berserkRemaining > 0) {
    const { color, alpha, pulsesPerSecond } = bodyTints.rage;
    const pulse = (1 + Math.sin(fullTurn * pulsesPerSecond * matchState.time)) / 2;
    return { color, alpha: alpha * pulse };
  }
  return null;
}

/**
 * Shadows, bounce marks and the aims — everything lying on the floor; `landscapeIn` gives the
 * landscape under them so many steps down in the light.
 */
export function drawGroundLayer(
  figures: readonly Figure[],
  heldBall: ServeBall | null,
  landscapeIn: (steps: number) => HTMLCanvasElement,
): void {
  drawFloorShade(litFloorOf(landscapeIn, floorShade.steps), () => {
    drawWallShadows(light.shadows);
    for (const caster of light.shadows) {
      drawNetShadow(caster);
      for (const figure of figures) {
        drawPlayerShadow(figure, caster);
      }
      if (!isBallAway()) {
        drawBallShadow(caster, ball, heldBall);
      }
      if (courtEffects.decoy) {
        drawBallShadow(caster, courtEffects.decoy);
      }
    }
  });

  // Over the shadows: the darker floor put through them would cover the marks.
  for (const mark of displayState.marks) {
    const [x, y] = projectToScreen(mark.x, mark.y, 0);
    const alpha = (mark.remaining / bounceMarkLifetime) * bounceMarkAlpha;
    drawRectangle(x - bounceMarkHalfWidth, y, bounceMarkHalfWidth * 2, 1, {
      color: colors.white,
      alpha,
    });
  }
  drawBallMark();

  drawServeAim();
  drawRallyAims();
  drawTrainingTarget();
}
