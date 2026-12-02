// Where the world is drawn from this frame: the camera leans toward the ball, shakes on hits,
// and frames the ball during a replay.
import { cameraPan, cameraShake, replay } from '../config/camera.js';
import { screenHeight, screenWidth } from '../config/render.js';
import { projectToScreen } from '../gfx/projection.js';
import { ball, matchState, rallyState } from '../game/state.js';
import type { Phase } from '../game/types.js';

/** Longest frame step the camera smoothing accepts, s: no jumps after a pause in the game time. */
const maxStep = 0.1;

const pan = { x: 0, y: 0 };
const shake = { amplitude: 0, remaining: 0 };
const focus = { x: 0, y: 0 };
let lastTime = 0;
let lastHitTime = 0;
let lastPhase: Phase = 'serve';

/** World offset for this frame, whole pixels: draw the world shifted by (-x, -y). */
export type CameraView = { x: number; y: number };

function startShake(amplitude: number, duration: number): void {
  if (amplitude >= shake.amplitude || shake.remaining <= 0) {
    shake.amplitude = amplitude;
    shake.remaining = duration;
  }
}

function approach(current: number, target: number, rate: number, step: number): number {
  return current + (target - current) * Math.min(1, step * rate);
}

/** Advances the camera by the game time passed since the last frame. */
export function updateCamera(): CameraView {
  const step = Math.min(maxStep, Math.max(0, matchState.time - lastTime));
  lastTime = matchState.time;

  if (rallyState.lastHitTime !== lastHitTime) {
    lastHitTime = rallyState.lastHitTime;
    startShake(cameraShake.hit.amplitude, cameraShake.hit.duration);
  }
  if (lastPhase === 'rally' && matchState.phase === 'pointOver') {
    startShake(cameraShake.point.amplitude, cameraShake.point.duration);
  }
  const [ballX, ballY] = projectToScreen(ball.x, ball.y, ball.z);
  if (matchState.phase === 'replay' && lastPhase !== 'replay') {
    focus.x = ballX;
    focus.y = ballY - replay.focusLift;
  }
  lastPhase = matchState.phase;

  const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));
  const targetX = clamp((ballX - screenWidth / 2) * cameraPan.followX, cameraPan.marginX);
  const targetY = clamp((ballY - screenHeight / 2) * cameraPan.followY, cameraPan.marginY);
  pan.x = approach(pan.x, targetX, cameraPan.rate, step);
  pan.y = approach(pan.y, targetY, cameraPan.rate, step);
  focus.x = approach(focus.x, ballX, replay.focusRate, step);
  focus.y = approach(focus.y, ballY - replay.focusLift, replay.focusRate, step);

  shake.remaining -= step;
  let x = Math.round(pan.x);
  let y = Math.round(pan.y);
  if (shake.remaining > 0) {
    x += shakeOffset();
    y += shakeOffset();
  } else {
    shake.amplitude = 0;
  }
  return { x, y };
}

function shakeOffset(): number {
  return Math.floor(Math.random() * (2 * shake.amplitude + 1)) - shake.amplitude;
}

/** The part of the scene (in scene pixels) shown zoomed in during a replay. */
export function replayCrop(view: CameraView): { x: number; y: number } {
  const width = screenWidth / replay.zoom;
  const height = screenHeight / replay.zoom;
  return {
    x: Math.max(0, Math.min(screenWidth - width, Math.round(focus.x - view.x - width / 2))),
    y: Math.max(0, Math.min(screenHeight - height, Math.round(focus.y - view.y - height / 2))),
  };
}
