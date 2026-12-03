import { cameraPan, replay } from '../config/camera.js';
import { netY } from '../config/court.js';
import { screenHeight, screenWidth } from '../config/render.js';
import { crowdView } from '../config/venue.js';
import { contextOf, createCanvas, drawingContext, drawInto } from '../gfx/canvas.js';
import { clamp } from '../utils/math.js';
import { ball, displayState, matchState, menuState, rallyState } from '../game/state.js';
import { Phase } from '../game/types.js';
import { buildBackground, crowdFrames, crowdModes } from './background.js';
import { replayCrop, updateCamera, type CameraView } from './camera.js';
import { drawParticles, drawTrail, updateEffects } from './effects.js';
import {
  drawBanner,
  drawGameOver,
  drawHud,
  drawPause,
  drawPointMessage,
  drawReplayOverlay,
  drawServeHint,
} from './hud.js';
import { drawLighting, light, updateLight } from './lighting.js';
import { drawMenu } from './menu.js';
import {
  drawBall,
  drawForeground,
  drawGroundLayer,
  drawNet,
  drawPlayer,
  figureOf,
} from './scene.js';
import { skyImage } from './sky.js';
import { CrowdMode } from './stands.js';

/** Baked background frames by stand mood; built on first request. */
const backgrounds = new Map<string, HTMLCanvasElement>();

/** Longest frame step the camera and the effects accept, s: no jumps after a pause in the game time. */
const maxStep = 0.1;
let lastTime = 0;

/** The ball is slightly "closer" than a player at the same depth — drawn on top. */
const ballDepthBias = 0.01;

/** The world is drawn here first, so a replay can show a zoomed-in part of it. */
const sceneCanvas = createCanvas(screenWidth, screenHeight);
const sceneContext = contextOf(sceneCanvas);

function currentCrowdMode(): CrowdMode {
  if (displayState.cheerRemaining > 0) {
    return CrowdMode.Cheer;
  }
  if (matchState.phase === Phase.Rally && rallyState.hits >= crowdView.tenseHits) {
    return CrowdMode.Tense;
  }
  return CrowdMode.Calm;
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
  drawingContext.clearRect(0, 0, screenWidth, screenHeight);
  drawingContext.setTransform(1, 0, 0, 1, -view.x, -view.y);
  drawingContext.drawImage(currentBackground(), -cameraPan.marginX, -cameraPan.marginY);
  const figures = matchState.players.map(figureOf);
  drawGroundLayer(figures);

  // Depth sorting: far objects first, the net between the halves.
  const layers: { y: number; draw: () => void }[] = [{ y: netY, draw: drawNet }];
  matchState.players.forEach((player, index) => {
    layers.push({
      y: player.y,
      draw: () => {
        drawPlayer(player, figures[index]);
      },
    });
  });
  layers.push({
    y: ball.y + ballDepthBias,
    draw: () => {
      drawTrail();
      drawBall();
    },
  });
  layers.sort((first, second) => first.y - second.y);
  for (const layer of layers) {
    layer.draw();
  }
  drawParticles();

  drawForeground();
  drawLighting(view);
  drawingContext.setTransform(1, 0, 0, 1, 0, 0);

  // The sky goes behind the world, untouched by the light: it has a palette for each time of day.
  const { from, to, fraction } = light.sky;
  drawingContext.globalCompositeOperation = 'destination-over';
  drawingContext.drawImage(skyImage(from, to, fraction, matchState.time, view.x), 0, 0);
  drawingContext.globalCompositeOperation = 'source-over';
}

export function render(): void {
  const step = clamp(matchState.time - lastTime, 0, maxStep);
  lastTime = matchState.time;
  const view = updateCamera(step);
  updateEffects(step);
  updateLight();
  drawInto(sceneContext, () => {
    drawWorld(view);
  });

  if (matchState.phase === Phase.Replay) {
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
