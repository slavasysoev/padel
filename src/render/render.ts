import { cameraPan, replay } from '../config/camera.js';
import { netY } from '../config/court.js';
import { screenHeight, screenWidth } from '../config/render.js';
import { crowdView } from '../config/venue.js';
import { contextOf, createCanvas, drawingContext, drawInto } from '../gfx/canvas.js';
import { clamp, linearInterpolation } from '../utils/math.js';
import { randomPick } from '../utils/random.js';
import { ball, displayState, matchState, menuState, rallyState } from '../game/state.js';
import { teams } from '../game/geometry.js';
import { Phase } from '../game/types.js';
import { buildBackground, crowdFrames, crowdModes } from './background.js';
import { replayCrop, updateCamera, type CameraView } from './camera.js';
import {
  drawFlash,
  drawParticles,
  drawShockwaves,
  drawStarbursts,
  drawTrail,
  updateEffects,
} from './effects.js';
import { drawGlass, drawNearGlassCracks } from './glass.js';
import {
  drawBanner,
  drawGameOver,
  drawHud,
  drawPause,
  drawPointMessage,
  drawReplayOverlay,
  drawServeHint,
} from './hud.js';
import { drawLighting, updateLight } from './lighting.js';
import { drawMenu } from './menu.js';
import {
  drawBall,
  drawForeground,
  drawGroundLayer,
  drawNet,
  drawPlayer,
  figureOf,
} from './scene.js';
import {
  drawAfterimages,
  drawReachRings,
  drawShield,
  drawTimeSlowTint,
  recordAfterimages,
  shieldY,
} from './abilityEffects.js';
import { CrowdMode } from './spectators.js';
import { drawMesh, updateSway } from './sway.js';
import { cityTheme } from './themes/city.js';
import { clubTheme } from './themes/club.js';
import { stationTheme } from './themes/station.js';
import type { Theme } from './themes/theme.js';

/**
 * Each match is played at one of these venues, picked at random; `?theme=<name>` in the page's
 * URL plays every match at that one.
 */
const themes: Readonly<Record<string, Theme>> = {
  club: clubTheme,
  station: stationTheme,
  city: cityTheme,
};
const chosenThemeName = new URLSearchParams(location.search).get('theme');
if (chosenThemeName !== null && !(chosenThemeName in themes)) {
  throw new Error(`unknown theme ${chosenThemeName}: ${Object.keys(themes).join(', ')}`);
}
let theme = clubTheme;
/** The start time of the match the theme was picked for. */
let themeMatchStartTime = NaN;

/** Baked background frames by theme and stand mood; built on first request. */
const backgrounds = new Map<Theme, Map<string, HTMLCanvasElement>>();
/**
 * The stands' latest change of mood: from which, to which, and when it began, s of match time;
 * at first they have long been calm.
 */
const crowdChange = {
  from: CrowdMode.Calm as CrowdMode,
  to: CrowdMode.Calm as CrowdMode,
  startTime: -Infinity,
};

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

/** A new match picks its venue. */
function updateTheme(): void {
  if (matchState.startTime !== themeMatchStartTime) {
    themeMatchStartTime = matchState.startTime;
    theme = chosenThemeName === null ? randomPick(Object.values(themes)) : themes[chosenThemeName];
  }
}

/** A background frame of the stands in the mood `to` at `step` of the way from `from`; 0 — arrived. */
function backgroundKey(from: CrowdMode, to: CrowdMode, step: number, frameIndex: number): string {
  return step === 0 ? `${to}${frameIndex}` : `${from}>${to}${step}:${frameIndex}`;
}

/** All the frames of every mood and of every way between two moods. */
function bakeBackgrounds(): Map<string, HTMLCanvasElement> {
  const frames = new Map<string, HTMLCanvasElement>();
  const steps = crowdView.transitionSteps;
  for (const to of crowdModes) {
    for (const from of crowdModes) {
      const lastStep = from === to ? 0 : steps;
      for (let step = 0; step <= lastStep; step++) {
        const standShare = linearInterpolation(
          crowdView.stand[from],
          crowdView.stand[to],
          1 - step / (steps + 1),
        );
        for (let frameIndex = 0; frameIndex < crowdFrames; frameIndex++) {
          frames.set(
            backgroundKey(from, to, step, frameIndex),
            buildBackground(theme, to, frameIndex, standShare),
          );
        }
      }
    }
  }
  return frames;
}

function currentBackground(): HTMLCanvasElement {
  let frames = backgrounds.get(theme);
  // Build all frames up front so there's no stutter at the first cheer.
  if (!frames) {
    frames = bakeBackgrounds();
    backgrounds.set(theme, frames);
  }
  const mode = currentCrowdMode();
  if (mode !== crowdChange.to) {
    crowdChange.from = crowdChange.to;
    crowdChange.to = mode;
    crowdChange.startTime = matchState.time;
  }
  // Counted down to the mood itself: the last step is the closest to the mood it came from.
  const steps = crowdView.transitionSteps;
  const progress = (matchState.time - crowdChange.startTime) / crowdView.transitionTime[mode];
  const step = progress < 1 ? steps - Math.floor(progress * steps) : 0;
  const tick = Math.floor(matchState.time * crowdView.fps[mode]);
  const frameIndex = ((tick % crowdFrames) + crowdFrames) % crowdFrames;
  const key = backgroundKey(crowdChange.from, mode, step, frameIndex);
  const frameCanvas = frames.get(key);
  if (!frameCanvas) {
    throw new Error(`no background for ${key}`);
  }
  return frameCanvas;
}

function drawWorld(view: CameraView): void {
  drawingContext.setTransform(1, 0, 0, 1, 0, 0);
  drawingContext.clearRect(0, 0, screenWidth, screenHeight);
  drawingContext.setTransform(1, 0, 0, 1, -view.x, -view.y);
  drawingContext.drawImage(currentBackground(), -cameraPan.marginX, -cameraPan.marginY);
  drawMesh();
  drawGlass();
  const figures = matchState.players.map(figureOf);
  drawGroundLayer(figures);
  drawReachRings();
  drawShockwaves();
  recordAfterimages(figures);
  drawAfterimages();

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
  const decoy = rallyState.decoy;
  if (decoy) {
    layers.push({
      y: decoy.y + ballDepthBias,
      draw: () => {
        drawBall(decoy);
      },
    });
  }
  for (const team of teams) {
    layers.push({
      y: shieldY(team),
      draw: () => {
        drawShield(team);
      },
    });
  }
  layers.sort((first, second) => first.y - second.y);
  for (const layer of layers) {
    layer.draw();
  }
  drawParticles();

  drawForeground(theme);
  drawNearGlassCracks();
  drawLighting(view);
  // The power shot's burst is not dimmed by the light: it blazes even at night.
  drawingContext.setTransform(1, 0, 0, 1, -view.x, -view.y);
  drawStarbursts();
  drawingContext.setTransform(1, 0, 0, 1, 0, 0);

  // The sky goes behind the world, untouched by the light: the theme colors it for the time.
  const elapsed = matchState.time - matchState.startTime;
  drawingContext.globalCompositeOperation = 'destination-over';
  drawingContext.drawImage(theme.skyImage(elapsed, view.x), 0, 0);
  drawingContext.globalCompositeOperation = 'source-over';
  drawTimeSlowTint();
  drawFlash();
}

export function render(): void {
  const step = clamp(matchState.time - lastTime, 0, maxStep);
  lastTime = matchState.time;
  updateTheme();
  const view = updateCamera(step);
  updateEffects(step);
  updateSway(step);
  updateLight(theme.lightCycle);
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
    if (menuState.isOpen) {
      drawMenu();
      return;
    }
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
