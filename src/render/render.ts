import { cameraPan, replay } from '../config/camera.js';
import { netY } from '../config/court.js';
import { crowdView } from '../config/venue.js';
import {
  contextOf,
  createCanvas,
  drawFrameLayer,
  drawingContext,
  drawInto,
  keepFrameSize,
  setFrameTransform,
  setSceneShade,
} from '../gfx/canvas.js';
import { frame, onFrameResize } from '../gfx/frame.js';
import { clamp, modulo } from '../utils/math.js';
import type { Arena } from '../config/arenas.js';
import {
  ball,
  displayState,
  isTraining,
  matchState,
  menuState,
  rallyState,
} from '../game/state.js';
import { isBesideCourt, teams } from '../game/geometry.js';
import { Phase, type Player } from '../game/types.js';
import { partnerOf } from '../game/players/players.js';
import { currentLesson } from '../game/match/training.js';
import { drawFarWall, landscapeIn, redrawBackground } from './court/background.js';
import { crowdFrames, standShareOf } from './crowd/crowdFrames.js';
import { arrivalFrame, updateCrowdArrival } from './crowd/crowdArrival.js';
import { updateCrowdLook } from './crowd/crowdLook.js';
import { replayCrop, updateCamera, type CameraView } from './camera.js';
import {
  drawEffectsAboveLight,
  drawFlash,
  drawShockwaves,
  drawTrail,
  updateEffects,
} from './effects/effects.js';
import { updateBallSquash } from './court/ballLook.js';
import { drawGlass, drawNearGlassCracks } from './court/glass.js';
import {
  drawBanner,
  drawCurtain,
  drawGameOver,
  drawHud,
  drawPause,
  drawPointMessage,
  drawReplayOverlay,
  drawServeHint,
} from './ui/hud.js';
import { drawLamps, light, updateLight } from './court/lighting.js';
import { drawMenu } from './ui/menu.js';
import { drawSkillBars } from './ui/skillBar.js';
import { drawBall } from './court/ballScene.js';
import { drawForeground, drawNet } from './court/net.js';
import { drawGroundLayer, drawPlayer } from './court/scene.js';
import { figureOf, type Figure } from './players/figure.js';
import { isBallAway, serveBallOf, type ServeBall } from './players/serveBall.js';
import { drawAbilityFloor } from './effects/abilityBlasts.js';
import { drawLitParticles } from './effects/particles.js';
import {
  drawAfterimages,
  drawReachRings,
  drawShield,
  drawTimeSlowTint,
  recordAfterimages,
  shieldY,
} from './effects/abilityEffects.js';
import { CrowdMode } from './crowd/spectators.js';
import { renewCrowd, umpireShownOf } from './crowd/stands.js';
import {
  clearStruckSpectator,
  drawStruckShout,
  drawStruckSpectator,
  updateStruckSpectator,
} from './crowd/struckSpectator.js';
import { drawMesh, updateSway } from './court/sway.js';
import { drawTrainingHud } from './ui/trainingHud.js';
import { clubTheme } from './themes/club.js';
import { stationTheme } from './themes/station.js';
import type { Theme } from './themes/theme.js';

/** The venue of each arena. */
const themes: Readonly<Record<Arena, Theme>> = {
  club: clubTheme,
  station: stationTheme,
};
/** What the background was last drawn as, to redraw it only when the crowd changes. */
let drawnBackground: { theme: Theme; key: string; canvas: HTMLCanvasElement } | null = null;
onFrameResize(() => {
  drawnBackground = null;
});
/**
 * The stands' latest change of mood: from which, to which, and when it began, s of match time;
 * at first they have long been calm.
 */
const crowdChange: { from: CrowdMode; to: CrowdMode; startTime: number } = {
  from: CrowdMode.Calm,
  to: CrowdMode.Calm,
  startTime: -Infinity,
};

/** Longest frame step the camera and the effects accept, s: no jumps after a pause in the game time. */
const maxStep = 0.1;
let lastTime = 0;

/** The ball is slightly "closer" than a player at the same depth — drawn on top. */
const ballDepthBias = 0.01;
/** One lying on the partner is drawn just in front of them, m. */
const pileDepthBias = 0.005;

/** The world is drawn here first, so a replay can show a zoomed-in part of it. */
const sceneCanvas = createCanvas(1, 1);
const sceneContext = keepFrameSize(contextOf(sceneCanvas));

function currentCrowdMode(): CrowdMode {
  if (displayState.cheerRemaining > 0) {
    return CrowdMode.Cheer;
  }
  if (displayState.groanRemaining > 0) {
    return CrowdMode.Groan;
  }
  if (matchState.phase === Phase.Rally && rallyState.hits >= crowdView.tenseHits) {
    return CrowdMode.Tense;
  }
  return CrowdMode.Calm;
}

function currentBackground(): HTMLCanvasElement {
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
  const frameIndex = modulo(tick, crowdFrames);
  const { from } = crowdChange;
  const look = updateCrowdLook();
  const theme = themes[matchState.arena];
  const { hit, y, stage, ballY, waveY } = look;
  const umpire = umpireShownOf(look);
  const arrival = arrivalFrame();
  const key = [
    from,
    mode,
    step,
    frameIndex,
    hit,
    y,
    stage,
    ballY,
    waveY,
    umpire,
    arrival,
    light.steps,
    light.poolSteps,
  ].join('|');
  if (drawnBackground?.theme !== theme || drawnBackground.key !== key) {
    const canvas = redrawBackground(
      theme,
      mode,
      frameIndex,
      standShareOf({ from, to: mode, step, frameIndex }),
      look,
    );
    drawnBackground = { theme, key, canvas };
  }
  return drawnBackground.canvas;
}

/** Something drawn in depth order, `y` deep; the net, the players, the balls and the shields. */
type DepthLayer = { y: number; isBehindWalls: boolean; draw: () => void };

/** The ball in the server's hand, if it is there. */
function heldBallOf(figures: readonly Figure[]): ServeBall | null {
  for (const [index, player] of matchState.players.entries()) {
    const { footX, footY, freeHand } = figures[index];
    if (freeHand) {
      return serveBallOf(player, { footX, footY, freeHand });
    }
  }
  return null;
}

/** One diving over the partner on the floor, or lying on them, is drawn over them. */
function playerDepthOf(player: Player): number {
  const partner = partnerOf(player);
  const isOver = player.diveRemaining > 0 || (player.lieRemaining > 0 && player.isOnPartner);
  if (!partner || partner.lieRemaining <= 0 || !isOver) {
    return player.y;
  }
  return Math.max(player.y, partner.y + pileDepthBias);
}

function depthLayers(figures: readonly Figure[], held: ServeBall | null): DepthLayer[] {
  const layers: DepthLayer[] = [{ y: netY, isBehindWalls: false, draw: drawNet }];
  matchState.players.forEach((player, index) => {
    layers.push({
      y: playerDepthOf(player),
      isBehindWalls: isBesideCourt(player.x),
      draw: () => {
        drawPlayer(player, figures[index]);
      },
    });
  });
  layers.push({
    y: held?.depth?.y ?? ball.y + ballDepthBias,
    isBehindWalls: isBesideCourt(held?.depth?.x ?? ball.x) || ball.y < 0,
    draw: () => {
      drawTrail();
      // The server takes the ball out after the intro and the high five.
      if (!isBallAway()) {
        drawBall(ball, held);
      }
    },
  });
  const decoy = rallyState.decoy;
  if (decoy) {
    layers.push({
      y: decoy.y + ballDepthBias,
      isBehindWalls: isBesideCourt(decoy.x),
      draw: () => {
        drawBall(decoy);
      },
    });
  }
  for (const team of teams) {
    layers.push({
      y: shieldY(team),
      isBehindWalls: false,
      draw: () => {
        drawShield(team);
      },
    });
  }
  return layers;
}

/** The layers behind the side and the far walls, or those in the court: far ones first. */
function drawLayers(layers: DepthLayer[], areBehindWalls: boolean): void {
  layers.sort((first, second) => first.y - second.y);
  for (const layer of layers) {
    if (layer.isBehindWalls === areBehindWalls) {
      layer.draw();
    }
  }
}

function drawWorld(view: CameraView): void {
  const theme = themes[matchState.arena];
  setFrameTransform();
  drawingContext.clearRect(frame.left, frame.top, frame.width, frame.height);
  setFrameTransform(view.x, view.y);
  // Up to the lamps all is drawn in the light, darker at night.
  setSceneShade(light.steps);
  drawFrameLayer(currentBackground(), cameraPan.marginX, cameraPan.marginY);
  const elapsed = matchState.time - matchState.startTime;
  theme.drawMotion?.(elapsed);
  drawStruckSpectator();
  const figures = matchState.players.map(figureOf);
  const held = heldBallOf(figures);
  drawGroundLayer(figures, held, (steps) => landscapeIn(theme, steps));
  const layers = depthLayers(figures, held);
  // The side and the far walls stand in front of what is behind them: it is drawn before them.
  drawLayers(layers, true);
  if (ball.y < 0) {
    drawFarWall(theme.walls);
  }
  drawMesh(theme);
  drawGlass();
  drawReachRings();
  drawShockwaves();
  drawAbilityFloor();
  recordAfterimages(figures);
  drawAfterimages();
  drawLayers(layers, false);
  drawLitParticles();
  drawStruckShout();

  drawForeground(theme);
  drawNearGlassCracks();
  setSceneShade(0);
  drawLamps();
  theme.drawAboveLight?.(elapsed);
  // What shines is not dimmed by the light: it blazes even at night.
  setFrameTransform(view.x, view.y);
  drawEffectsAboveLight();
  setFrameTransform();

  // The sky goes behind the world, untouched by the light: the theme colors it for the time.
  drawingContext.globalCompositeOperation = 'destination-over';
  drawFrameLayer(theme.skyImage(elapsed, view.x));
  drawingContext.globalCompositeOperation = 'source-over';
  drawTimeSlowTint();
  drawFlash();
}

/** The start time of the match the crowd came for; null — it came for the demo. */
let crowdMatchStart: number | null = null;

/** Each match started from the menu gets a new crowd, already seated; the demos keep the one there is. */
function updateCrowdOfMatch(): void {
  if (!matchState.isDemo && matchState.startTime !== crowdMatchStart) {
    crowdMatchStart = matchState.startTime;
    clearStruckSpectator();
    renewCrowd();
    drawnBackground = null;
  }
}

export function render(): void {
  updateCrowdOfMatch();
  const step = clamp(matchState.time - lastTime, 0, maxStep);
  lastTime = matchState.time;
  const view = updateCamera(step);
  updateEffects(step);
  updateBallSquash(displayState.impacts, matchState.time);
  updateSway(step);
  updateCrowdArrival(step);
  updateStruckSpectator(step);
  updateLight(themes[matchState.arena].lightCycle);
  drawInto(sceneContext, () => {
    drawWorld(view);
  });

  if (matchState.phase === Phase.Replay) {
    const crop = replayCrop(view);
    const width = frame.width / replay.zoom;
    const height = frame.height / replay.zoom;
    drawingContext.drawImage(
      sceneCanvas,
      crop.x,
      crop.y,
      width,
      height,
      frame.left,
      frame.top,
      frame.width,
      frame.height,
    );
    if (menuState.isOpen) {
      drawMenu();
      return;
    }
    drawReplayOverlay();
    drawPause();
    return;
  }
  drawFrameLayer(sceneCanvas);

  if (menuState.isOpen) {
    drawMenu();
    return;
  }
  if (isTraining()) {
    drawTrainingHud();
    if (currentLesson().ability) {
      drawSkillBars();
    }
  } else {
    drawHud();
    drawSkillBars();
  }
  drawServeHint();
  drawBanner();
  drawPointMessage();
  drawGameOver();
  drawCurtain();
  drawPause();
}
