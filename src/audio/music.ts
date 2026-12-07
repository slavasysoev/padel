// The menu music: loads the themes, written to files by `npm run music`, and plays them in turn.
import { MusicName, musicFile, musicMix, musicPlayback } from '../config/music.js';
import { getAudioContext } from './context.js';

type Playing = { source: AudioBufferSourceNode; gain: GainNode; volume: number };

const names = Object.values(MusicName);
const buffers: Partial<Record<MusicName, AudioBuffer>> = {};
let playing: Playing | null = null;
let nextIndex = 0;
let isMusicOff = false;

/** Needs no user gesture, unlike playing: an offline context decodes. */
export async function loadMusic(): Promise<void> {
  const decoder = new OfflineAudioContext(1, 1, musicMix.sampleRate);
  await Promise.all(
    names.map(async (name) => {
      const response = await fetch(musicFile(name));
      buffers[name] = await decoder.decodeAudioData(await response.arrayBuffer());
    }),
  );
}

export function toggleMusic(): void {
  isMusicOff = !isMusicOff;
}

/**
 * Called every frame; silent until the user presses a key and the theme is loaded. A theme that
 * ends, or is cut off by a match, gives way to the next one.
 */
export function updateMusic(isInMenu: boolean): void {
  const audioContext = getAudioContext();
  if (!audioContext) {
    return;
  }
  if (!isInMenu) {
    if (playing) {
      fadeOut(audioContext, playing);
      playing = null;
    }
    return;
  }
  const buffer = buffers[names[nextIndex]];
  if (!playing && buffer) {
    playing = start(audioContext, buffer);
    nextIndex = (nextIndex + 1) % names.length;
  }
  if (!playing) {
    return;
  }
  const volume = isMusicOff ? 0 : musicPlayback.volume;
  if (volume !== playing.volume) {
    playing.volume = volume;
    playing.gain.gain.setTargetAtTime(volume, audioContext.currentTime, musicPlayback.fadeTime);
  }
}

function start(audioContext: AudioContext, buffer: AudioBuffer): Playing {
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  const gain = audioContext.createGain();
  gain.gain.value = 0;
  source.connect(gain).connect(audioContext.destination);
  source.onended = () => {
    // A faded out theme ends too, after another one may have started.
    if (playing?.source === source) {
      playing = null;
    }
  };
  source.start();
  return { source, gain, volume: 0 };
}

function fadeOut(audioContext: AudioContext, old: Playing): void {
  old.gain.gain.setTargetAtTime(0, audioContext.currentTime, musicPlayback.fadeTime);
  old.source.stop(audioContext.currentTime + musicPlayback.stopDelay);
}
