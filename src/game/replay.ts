// Records the end of each rally and plays it back in slow motion after a long one.
import { replay } from '../config/camera.js';
import { abilityEffectsOf, type AbilityEffects } from './abilities.js';
import { ball, matchState, rallyState } from './state.js';
import { Phase, type Player } from './types.js';

type PlayerFrame = AbilityEffects &
  Pick<
    Player,
    | 'x'
    | 'y'
    | 'stridesRun'
    | 'isMoving'
    | 'velocityX'
    | 'velocityY'
    | 'isBraking'
    | 'sprintElapsed'
    | 'swingRemaining'
    | 'swingStyle'
    | 'isBackhand'
    | 'lungeX'
    | 'lungeY'
    | 'bumpRemaining'
  >;

type ReplayFrame = {
  deltaTime: number;
  ball: { x: number; y: number; z: number };
  /** In the order of matchState.players. */
  players: PlayerFrame[];
};

/** The last `replay.duration` seconds of the current rally. */
const recording: ReplayFrame[] = [];
let recordedTime = 0;

const playback = { frames: [] as ReplayFrame[], index: 0, elapsed: 0 };

export function clearRecording(): void {
  recording.length = 0;
  recordedTime = 0;
}

export function recordFrame(deltaTime: number): void {
  recording.push({
    deltaTime,
    ball: { x: ball.x, y: ball.y, z: ball.z },
    players: matchState.players.map((player) => ({
      x: player.x,
      y: player.y,
      stridesRun: player.stridesRun,
      isMoving: player.isMoving,
      velocityX: player.velocityX,
      velocityY: player.velocityY,
      isBraking: player.isBraking,
      sprintElapsed: player.sprintElapsed,
      swingRemaining: player.swingRemaining,
      swingStyle: player.swingStyle,
      isBackhand: player.isBackhand,
      lungeX: player.lungeX,
      lungeY: player.lungeY,
      bumpRemaining: player.bumpRemaining,
      ...abilityEffectsOf(player),
    })),
  });
  recordedTime += deltaTime;
  while (recording.length > 1 && recordedTime - recording[0].deltaTime >= replay.duration) {
    recordedTime -= recording[0].deltaTime;
    recording.shift();
  }
}

/** A point after a long rally is replayed (not in the demo behind the menu). */
export function shouldReplay(): boolean {
  return (
    !matchState.isDemo &&
    matchState.pendingResult?.kind === 'point' &&
    rallyState.hits >= replay.minHits &&
    recording.length > 0
  );
}

export function startReplay(): void {
  playback.frames = recording.slice();
  playback.index = 0;
  playback.elapsed = 0;
  clearRecording();
  matchState.phase = Phase.Replay;
  for (const player of matchState.players) {
    player.isCharging = false;
  }
  applyFrame(playback.frames[0]);
}

/** Advances the playback; returns true once the last frame is shown. */
export function updateReplay(deltaTime: number): boolean {
  playback.elapsed += deltaTime * replay.speed;
  while (
    playback.index < playback.frames.length - 1 &&
    playback.elapsed >= playback.frames[playback.index].deltaTime
  ) {
    playback.elapsed -= playback.frames[playback.index].deltaTime;
    playback.index++;
  }
  applyFrame(playback.frames[playback.index]);
  return playback.index >= playback.frames.length - 1;
}

function applyFrame(frame: ReplayFrame): void {
  Object.assign(ball, frame.ball);
  frame.players.forEach((playerFrame, index) => {
    Object.assign(matchState.players[index], playerFrame);
  });
}
