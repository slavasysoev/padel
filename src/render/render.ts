import { netY } from '../config/court.js';
import { crowdView } from '../config/venue.js';
import { drawingContext } from '../gfx/canvas.js';
import { ball, displayState, matchState, menuState, rallyState } from '../game/state.js';
import { buildBackground, crowdFrames, crowdModes, type CrowdMode } from './background.js';
import {
  drawBanner,
  drawGameOver,
  drawHud,
  drawPause,
  drawPointMessage,
  drawServeHint,
} from './hud.js';
import { drawMenu } from './menu.js';
import { drawBall, drawGroundLayer, drawNearWall, drawNet, drawPlayer } from './scene.js';

/** Baked background frames by stand mood; built on first request. */
const backgrounds = new Map<string, HTMLCanvasElement>();

/** The ball is slightly "closer" than a player at the same depth — drawn on top. */
const ballDepthBias = 0.01;

function currentCrowdMode(): CrowdMode {
  if (displayState.cheerRemaining > 0) {
    return 'cheer';
  }
  if (matchState.phase === 'rally' && rallyState.hits >= crowdView.tenseHits) {
    return 'tense';
  }
  return 'calm';
}

function currentBackground(): HTMLCanvasElement {
  // Build all frames up front so there's no stutter at the first cheer.
  if (backgrounds.size === 0) {
    for (const mode of crowdModes) {
      for (let frameIndex = 0; frameIndex < crowdFrames; frameIndex++) {
        backgrounds.set(`${mode}${frameIndex}`, buildBackground(mode, frameIndex));
      }
    }
  }
  const mode = currentCrowdMode();
  const tick = Math.floor(matchState.time * crowdView.fps[mode]);
  const frameIndex = ((tick % crowdFrames) + crowdFrames) % crowdFrames;
  const frameCanvas = backgrounds.get(`${mode}${frameIndex}`);
  if (!frameCanvas) {
    throw new Error(`no background for ${mode}${frameIndex}`);
  }
  return frameCanvas;
}

export function render(): void {
  drawingContext.imageSmoothingEnabled = false;
  drawingContext.drawImage(currentBackground(), 0, 0);

  drawGroundLayer();

  // Depth sorting: far objects first, the net between the halves.
  const layers: { y: number; draw: () => void }[] = [{ y: netY, draw: drawNet }];
  for (const player of matchState.players) {
    layers.push({
      y: player.y,
      draw: () => {
        drawPlayer(player);
      },
    });
  }
  layers.push({ y: ball.y + ballDepthBias, draw: drawBall });
  layers.sort((first, second) => first.y - second.y);
  for (const layer of layers) {
    layer.draw();
  }

  drawNearWall();

  if (menuState.isOpen) {
    drawMenu();
    return;
  }
  drawHud();
  drawServeHint();
  drawBanner();
  drawPointMessage();
  drawGameOver();
  drawPause();
}
