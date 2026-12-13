// The sounds the game asks for; they are played after the update (see audio/cues.ts).
import type { SoundName } from '../config/sounds.js';
import { displayState } from './state.js';

/** A game sound: muted in the demo behind the menu. */
export function cueSound(sound: SoundName): void {
  displayState.sounds.push({ kind: 'game', sound });
}

/** An interface sound: always heard. */
export function cueUiSound(sound: SoundName): void {
  displayState.sounds.push({ kind: 'ui', sound });
}

/** The stands applaud a won point, and roar after a long rally. */
export function cueCheer(rallyHits: number): void {
  displayState.sounds.push({ kind: 'cheer', rallyHits });
}

/** The stands gasp at a dangerous moment, `strength` 0..1. */
export function cueGasp(strength = 1): void {
  displayState.sounds.push({ kind: 'gasp', strength });
}
