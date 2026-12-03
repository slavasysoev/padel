let sharedContext: AudioContext | null = null;
let isGameMuted = false;

/** Browsers only allow audio after a user gesture — called on key press. */
export function initAudio(): void {
  try {
    if (!sharedContext) {
      sharedContext = new AudioContext();
    } else if (sharedContext.state === 'suspended') {
      void sharedContext.resume();
    }
  } catch {
    sharedContext = null;
  }
}

/** Shared audio context; null until the user presses a key. */
export function getAudioContext(): AudioContext | null {
  return sharedContext;
}

/** Mutes game sounds (e.g. in the demo behind the menu). UI sounds always play. */
export function setGameSoundMuted(isMuted: boolean): void {
  isGameMuted = isMuted;
}

export function isGameSoundMuted(): boolean {
  return isGameMuted;
}
