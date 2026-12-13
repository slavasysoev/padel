// Records the end of each rally and plays it back in slow motion after a long one.
import { replay } from '../../config/camera.js';
import { type Crack, glassPanes } from '../ball/glass.js';
import { ball, displayState, matchState, rallyState, courtEffects } from '../state.js';
import {
  type Ability,
  type AbilityEffects,
  type Ball,
  type GameEvent,
  Phase,
  type PlayerMotion,
} from '../types.js';
import type { Position3D } from '../../utils/geometry.js';

type PlayerFrame = PlayerMotion & { effects: AbilityEffects };

type ReplayFrame = {
  deltaTime: number;
  ball: Position3D & { pace: number };
  /** In the order of matchState.players. */
  players: PlayerFrame[];
  /** In the order of glassPanes. */
  panes: { isBroken: boolean; crackCount: number; trembleRemaining: number }[];
  /** What the ball struck in this frame: the effects are born of it. */
  events: GameEvent[];
  /** What the effects read of the rally: the trail, the sparkles, the fake ball. */
  shot: { ability: Ability | null; rage: number; decoy: Ball | null };
};

/** The last `replay.duration` seconds of the current rally. */
const recording: ReplayFrame[] = [];
let recordedTime = 0;

const playback: { frames: ReplayFrame[]; index: number; elapsed: number } = {
  frames: [],
  index: 0,
  elapsed: 0,
};

/** The glass as the rally left it: the replay changes it, and endReplay puts it back. */
let finalShot: ReplayFrame['shot'] = { ability: null, rage: 0, decoy: null };
let finalGlass: { isBroken: boolean; cracks: Crack[]; trembleRemaining: number }[] = [];

function shotOf(): ReplayFrame['shot'] {
  const { lastShotAbility, lastRage } = rallyState;
  const { decoy } = courtEffects;
  return { ability: lastShotAbility, rage: lastRage, decoy: decoy && { ...decoy } };
}

export function clearRecording(): void {
  recording.length = 0;
  recordedTime = 0;
}

export function recordFrame(deltaTime: number): void {
  recording.push({
    deltaTime,
    ball: { x: ball.x, y: ball.y, z: ball.z, pace: ball.pace },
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
      contactZ: player.contactZ,
      bodyHitRemaining: player.bodyHitRemaining,
      netTouchRemaining: player.netTouchRemaining,
      wallTouchRemaining: player.wallTouchRemaining,
      wallTouched: player.wallTouched,
      bumpRemaining: player.bumpRemaining,
      diveRemaining: player.diveRemaining,
      lieRemaining: player.lieRemaining,
      lieElapsed: player.lieElapsed,
      fallDirectionX: player.fallDirectionX,
      fallDirectionY: player.fallDirectionY,
      isKnockedDown: player.isKnockedDown,
      isOnPartner: player.isOnPartner,
      duckRemaining: player.duckRemaining,
      isTweener: player.isTweener,
      missRemaining: player.missRemaining,
      effects: { ...player.effects },
    })),
    panes: glassPanes.map((pane) => ({
      isBroken: pane.isBroken,
      crackCount: pane.cracks.length,
      trembleRemaining: pane.trembleRemaining,
    })),
    events: displayState.events.slice(),
    shot: shotOf(),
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
  finalGlass = glassPanes.map(({ isBroken, cracks, trembleRemaining }) => ({
    isBroken,
    cracks,
    trembleRemaining,
  }));
  finalShot = shotOf();
  matchState.phase = Phase.Replay;
  for (const player of matchState.players) {
    player.isCharging = false;
  }
  applyFrame(playback.frames[0]);
  displayState.events.push(...playback.frames[0].events);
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
    displayState.events.push(...playback.frames[playback.index].events);
  }
  applyFrame(playback.frames[playback.index]);
  return playback.index >= playback.frames.length - 1;
}

/** Puts the glass and the shot back as the rally left them. */
export function endReplay(): void {
  applyShot(finalShot);
  glassPanes.forEach((pane, index) => Object.assign(pane, finalGlass[index]));
}

function applyShot({ ability, rage, decoy }: ReplayFrame['shot']): void {
  rallyState.lastShotAbility = ability;
  rallyState.lastRage = rage;
  courtEffects.decoy = decoy && { ...decoy };
}

function applyFrame(frame: ReplayFrame): void {
  applyShot(frame.shot);
  Object.assign(ball, frame.ball);
  frame.players.forEach((playerFrame, index) => {
    Object.assign(matchState.players[index], playerFrame, {
      effects: { ...playerFrame.effects },
    });
  });
  frame.panes.forEach(({ isBroken, crackCount, trembleRemaining }, index) => {
    Object.assign(glassPanes[index], {
      isBroken,
      cracks: finalGlass[index].cracks.slice(0, crackCount),
      trembleRemaining,
    });
  });
}
