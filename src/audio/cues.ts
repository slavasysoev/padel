// Plays what the game has asked for this frame, and keeps the stands and the music in step with it.
import { crowdMood } from '../game/match/crowdMood.js';
import { musicCue } from '../game/match/musicCue.js';
import { displayState, matchState } from '../game/state.js';
import type { SoundCue } from '../game/types.js';
import { musicKeys } from '../input/controls.js';
import { tapped } from '../input/keyboard.js';
import { setGameSoundMuted } from './context.js';
import { crowdReactToNet, crowdReactToPoint, updateCrowd } from './crowd.js';
import { playSound, playUiSound } from './effects.js';
import { toggleMusic, updateMusic } from './music.js';

export function updateAudio(deltaTime: number): void {
  if (tapped(musicKeys)) {
    toggleMusic();
  }
  setGameSoundMuted(matchState.isDemo);
  for (const cue of displayState.sounds) {
    playCue(cue);
  }
  displayState.sounds.length = 0;
  updateCrowd(crowdMood(), deltaTime);
  updateMusic(musicCue());
}

function playCue(cue: SoundCue): void {
  if (cue.kind === 'game') {
    playSound(cue.sound);
  } else if (cue.kind === 'ui') {
    playUiSound(cue.sound);
  } else if (cue.kind === 'cheer') {
    crowdReactToPoint(cue.rallyHits);
  } else {
    crowdReactToNet(cue.strength);
  }
}
