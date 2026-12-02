import { cameraPan, replay } from '../config/camera.js';
import { netY } from '../config/court.js';
import { screenHeight, screenWidth } from '../config/render.js';
import { crowdView } from '../config/venue.js';
import { contextOf, createCanvas, drawingContext, drawInto } from '../gfx/canvas.js';
import { ball, displayState, matchState, menuState, rallyState } from '../game/state.js';
import { buildBackground, crowdFrames, crowdModes, type CrowdMode } from './background.js';
import { replayCrop, updateCamera, type CameraView } from './camera.js';
import {
  drawBanner,
  drawGameOver,
  drawHud,
  drawPause,
  drawPointMessage,
  drawReplayOverlay,
  drawServeHint,
} from './hud.js';
import { drawMenu } from './menu.js';
import { drawBall, drawForeground, drawGroundLayer, drawNet, drawPlayer } from './scene.js';
import { drawSky } from './sky.js';

/** Baked background frames by stand mood; built on first request. */
const backgrounds = new Map<string, HTMLCanvasElement>();

/** The ball is slightly "closer" than a player at the same depth — drawn on top. */
const ballDepthBias = 0.01;

/** The world is drawn here first, so a replay can show a zoomed-in part of it. */
const sceneCanvas = createCanvas(screenWidth, screenHeight);
const sceneContext = contextOf(sceneCanvas);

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

function drawWorld(view: CameraView): void {
  drawingContext.setTransform(1, 0, 0, 1, 0, 0);
  drawSky(matchState.time, view.x);
  drawingContext.setTransform(1, 0, 0, 1, -view.x, -view.y);
  drawingContext.drawImage(currentBackground(), -cameraPan.marginX, -cameraPan.marginY);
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

  drawForeground();
  drawingContext.setTransform(1, 0, 0, 1, 0, 0);
}

export function render(): void {
  const view = updateCamera();
  drawInto(sceneContext, () => {
    drawWorld(view);
  });

  if (matchState.phase === 'replay') {
    const crop = replayCrop(view);
    const width = screenWidth / replay.zoom;
    const height = screenHeight / replay.zoom;
    drawingContext.drawImage(
      sceneCanvas,
      crop.x,
      crop.y,
      width,
      height,
      0,
      0,
      screenWidth,
      screenHeight,
    );
    drawReplayOverlay();
    drawPause();
    return;
  }
  drawingContext.drawImage(sceneCanvas, 0, 0);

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
