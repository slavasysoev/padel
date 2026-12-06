import { cameraPan, replay } from '../config/camera.js';
import { netY } from '../config/court.js';
import { screenHeight, screenWidth } from '../config/render.js';
import { crowdView } from '../config/venue.js';
import { contextOf, createCanvas, drawingContext, drawInto } from '../gfx/canvas.js';
import { clamp } from '../utils/math.js';
import { randomPick } from '../utils/random.js';
import { ball, displayState, matchState, menuState, rallyState } from '../game/state.js';
import { isBesideCourt, teams } from '../game/geometry.js';
import { Phase } from '../game/types.js';
import { buildBackground } from './background.js';
import {
  allBackgroundFrames,
  crowdFrames,
  standShareOf,
  type BackgroundFrame,
} from './crowdFrames.js';
import { replayCrop, updateCamera, type CameraView } from './camera.js';
import {
  drawFlash,
  drawParticles,
  drawShockwaves,
  drawStarbursts,
  drawTrail,
  updateEffects,
} from './effects.js';
import { updateBallSquash } from './ballLook.js';
import { drawGlass, drawNearGlassCracks } from './glass.js';
import {
  drawBanner,
  drawCurtain,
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
  type Figure,
} from './scene.js';
import { drawAbilityFloor, drawAbilityStars } from './abilityBlasts.js';
import {
  drawAfterimages,
  drawReachRings,
  drawShield,
  drawTimeSlowTint,
  recordAfterimages,
  shieldY,
} from './abilityEffects.js';
import { CrowdMode } from './spectators.js';
import { drawStruckShout, drawStruckSpectator, updateStruckSpectator } from './struckSpectator.js';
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

/** Baked background frames by theme and their key, and the frames still to bake. */
const backgrounds = new Map<
  Theme,
  { frames: Map<string, HTMLCanvasElement>; unbaked: BackgroundFrame[] }
>();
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

function backgroundKey(from: CrowdMode, to: CrowdMode, step: number, frameIndex: number): string {
  return step === 0 ? `${to}${frameIndex}` : `${from}>${to}${step}:${frameIndex}`;
}

function bakeBackground(
  frames: Map<string, HTMLCanvasElement>,
  frame: BackgroundFrame,
): HTMLCanvasElement {
  const canvas = buildBackground(theme, frame.to, frame.frameIndex, standShareOf(frame));
  frames.set(backgroundKey(frame.from, frame.to, frame.step, frame.frameIndex), canvas);
  return canvas;
}

function currentBackground(): HTMLCanvasElement {
  let baked = backgrounds.get(theme);
  if (!baked) {
    // The moods' own frames up front; the ways between them one a frame later, to load faster.
    const all = allBackgroundFrames();
    const frames = new Map<string, HTMLCanvasElement>();
    all.filter((frame) => frame.step === 0).forEach((frame) => bakeBackground(frames, frame));
    baked = { frames, unbaked: all.filter((frame) => frame.step > 0) };
    backgrounds.set(theme, baked);
  } else {
    const next = baked.unbaked.pop();
    if (next && !baked.frames.has(backgroundKey(next.from, next.to, next.step, next.frameIndex))) {
      bakeBackground(baked.frames, next);
    }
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
  const { from } = crowdChange;
  // A way between moods needed before its turn is baked at once.
  return (
    baked.frames.get(backgroundKey(from, mode, step, frameIndex)) ??
    bakeBackground(baked.frames, { from, to: mode, step, frameIndex })
  );
}

/** Something drawn in depth order, `y` deep; the net, the players, the balls and the shields. */
type DepthLayer = { y: number; isBesideCourt: boolean; draw: () => void };

function depthLayers(figures: readonly Figure[]): DepthLayer[] {
  const layers: DepthLayer[] = [{ y: netY, isBesideCourt: false, draw: drawNet }];
  matchState.players.forEach((player, index) => {
    layers.push({
      y: player.y,
      isBesideCourt: isBesideCourt(player.x),
      draw: () => {
        drawPlayer(player, figures[index]);
      },
    });
  });
  layers.push({
    y: ball.y + ballDepthBias,
    isBesideCourt: isBesideCourt(ball.x),
    draw: () => {
      drawTrail();
      drawBall();
    },
  });
  const decoy = rallyState.decoy;
  if (decoy) {
    layers.push({
      y: decoy.y + ballDepthBias,
      isBesideCourt: isBesideCourt(decoy.x),
      draw: () => {
        drawBall(decoy);
      },
    });
  }
  for (const team of teams) {
    layers.push({
      y: shieldY(team),
      isBesideCourt: false,
      draw: () => {
        drawShield(team);
      },
    });
  }
  return layers;
}

/** The layers beside the court, or those in it: far ones first. */
function drawLayers(layers: DepthLayer[], areBesideCourt: boolean): void {
  layers.sort((first, second) => first.y - second.y);
  for (const layer of layers) {
    if (layer.isBesideCourt === areBesideCourt) {
      layer.draw();
    }
  }
}

function drawWorld(view: CameraView): void {
  drawingContext.setTransform(1, 0, 0, 1, 0, 0);
  drawingContext.clearRect(0, 0, screenWidth, screenHeight);
  drawingContext.setTransform(1, 0, 0, 1, -view.x, -view.y);
  drawingContext.drawImage(currentBackground(), -cameraPan.marginX, -cameraPan.marginY);
  drawStruckSpectator();
  const figures = matchState.players.map(figureOf);
  drawGroundLayer(figures);
  const layers = depthLayers(figures);
  // Beside the court the side walls stand in front: what is there is drawn before them.
  drawLayers(layers, true);
  drawMesh(theme);
  drawGlass();
  drawReachRings();
  drawShockwaves();
  drawAbilityFloor();
  recordAfterimages(figures);
  drawAfterimages();
  drawLayers(layers, false);
  drawParticles();
  drawStruckShout();

  drawForeground(theme);
  drawNearGlassCracks();
  drawLighting(view);
  // The power shot's burst is not dimmed by the light: it blazes even at night.
  drawingContext.setTransform(1, 0, 0, 1, -view.x, -view.y);
  drawStarbursts();
  drawAbilityStars();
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
  updateBallSquash(displayState.impacts, matchState.time);
  updateSway(step);
  updateStruckSpectator(step);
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
  drawCurtain();
  drawPause();
}
