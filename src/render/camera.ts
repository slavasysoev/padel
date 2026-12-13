// Where the world is drawn from this frame: the camera leans toward the ball, shakes on hits and
// while the court quakes after a stomp, and frames the ball during a replay.
import { cameraPan, cameraShake, replay } from '../config/camera.js';
import { screenHeight, screenWidth } from '../config/render.js';
import { groundFarY } from '../config/venue.js';
import { frame } from '../gfx/frame.js';
import { isBehindGround, projectToScreen } from '../gfx/projection.js';
import { ball, matchState, menuState, rallyState } from '../game/state.js';
import { Ability, Phase } from '../game/types.js';
import { clamp } from '../utils/math.js';
import type { Position } from '../utils/geometry.js';

const pan = { x: 0, y: 0 };
const shake = { amplitude: 0, remaining: 0 };
const focus = { x: 0, y: 0 };
let lastHitTime = 0;
let lastPhase: Phase = Phase.Serve;

/** World offset for this frame, whole pixels: draw the world shifted by (-x, -y). */
export type CameraView = Position;

function startShake(amplitude: number, duration: number): void {
  if (amplitude >= shake.amplitude || shake.remaining <= 0) {
    shake.amplitude = amplitude;
    shake.remaining = duration;
  }
}

function approach(current: number, target: number, rate: number, step: number): number {
  return current + (target - current) * Math.min(1, step * rate);
}

/** Advances the camera by `step` of game time. */
export function updateCamera(step: number): CameraView {
  if (rallyState.lastHitTime !== lastHitTime) {
    lastHitTime = rallyState.lastHitTime;
    const hitShake =
      rallyState.lastShotAbility === Ability.PowerShot ? cameraShake.powerShot : cameraShake.hit;
    startShake(hitShake.amplitude, hitShake.duration);
  }
  if (matchState.players.some((player) => player.effects.shakenRemaining > 0)) {
    startShake(cameraShake.quake.amplitude, cameraShake.quake.duration);
  }
  if (lastPhase === Phase.Rally && matchState.phase === Phase.PointOver) {
    startShake(cameraShake.point.amplitude, cameraShake.point.duration);
  }
  // A ball fallen behind the far edge of the ground is followed no lower than the edge.
  const followed = isBehindGround(ball) ? { x: ball.x, y: groundFarY, z: 0 } : ball;
  const [ballX, ballY] = projectToScreen(followed.x, followed.y, followed.z);
  if (matchState.phase === Phase.Replay && lastPhase !== Phase.Replay) {
    focus.x = ballX;
    focus.y = ballY - replay.focusLift;
  }
  lastPhase = matchState.phase;

  const { marginX, marginY } = cameraPan;
  const targetX = clamp((ballX - screenWidth / 2) * cameraPan.followX, -marginX, marginX);
  const targetY = clamp((ballY - screenHeight / 2) * cameraPan.followY, -marginY, marginY);
  pan.x = approach(pan.x, targetX, cameraPan.rate, step);
  pan.y = approach(pan.y, targetY, cameraPan.rate, step);
  focus.x = approach(focus.x, ballX, replay.focusRate, step);
  focus.y = approach(focus.y, ballY - replay.focusLift, replay.focusRate, step);

  shake.remaining -= step;
  let x = Math.round(pan.x);
  let y = Math.round(pan.y);
  // The menu and the pause hold the picture still. A pause also keeps the shake time for later;
  // behind the menu the demo goes on, and the shake runs out unseen.
  const isStill = menuState.isOpen || matchState.isPaused;
  if (shake.remaining > 0) {
    if (!isStill) {
      x += shakeOffset();
      y += shakeOffset();
    }
  } else {
    shake.amplitude = 0;
  }
  return { x, y };
}

function shakeOffset(): number {
  return Math.floor(Math.random() * (2 * shake.amplitude + 1)) - shake.amplitude;
}

/** The part of the scene (in scene pixels) shown zoomed in during a replay. */
export function replayCrop(view: CameraView): Position {
  const width = frame.width / replay.zoom;
  const height = frame.height / replay.zoom;
  const x = Math.round(focus.x - view.x - frame.left - width / 2);
  const y = Math.round(focus.y - view.y - frame.top - height / 2);
  return { x: clamp(x, 0, frame.width - width), y: clamp(y, 0, frame.height - height) };
}
