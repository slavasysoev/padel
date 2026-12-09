// The music: loads the pieces, written to files by `npm run music`, and plays the one the game cues.
import {
  loopingMusic,
  menuThemes,
  MusicCue,
  musicFile,
  MusicName,
  musicPlayback,
} from '../config/music.js';
import { getAudioContext } from './context.js';

type Playing = {
  name: MusicName;
  source: AudioBufferSourceNode;
  gain: GainNode;
  volume: number;
  /** Context time at which the piece was at its start. */
  startTime: number;
};

const buffers: Partial<Record<MusicName, AudioBuffer>> = {};
/** Where a looping piece stopped, seconds into its file. */
const resumeOffsets: Partial<Record<MusicName, number>> = {};
let cue: MusicCue = MusicCue.Silence;
let playing: Playing | null = null;
/** The cue's one-off piece has played to its end. */
let isCuePlayed = false;
let nextMenuIndex = 0;
let isMusicOff = false;

/** Needs no user gesture, unlike playing: an offline context decodes. */
export async function loadMusic(): Promise<void> {
  const decoder = new OfflineAudioContext(1, 1, musicPlayback.sampleRate);
  await Promise.all(
    Object.values(MusicName).map(async (name) => {
      const response = await fetch(musicFile(name));
      buffers[name] = await decoder.decodeAudioData(await response.arrayBuffer());
    }),
  );
}

export function toggleMusic(): void {
  isMusicOff = !isMusicOff;
}

/**
 * Called every frame; silent until the user presses a key and the piece is loaded. A new cue fades
 * the old piece out; a menu theme that ends gives way to the next one.
 */
export function updateMusic(nextCue: MusicCue): void {
  const audioContext = getAudioContext();
  if (!audioContext) {
    return;
  }
  if (nextCue !== cue) {
    if (playing) {
      fadeOut(audioContext, playing);
      playing = null;
    }
    cue = nextCue;
    isCuePlayed = false;
  }
  if (!playing && !isCuePlayed && cue !== MusicCue.Silence) {
    const name = cue === MusicCue.Menu ? menuThemes[nextMenuIndex] : cue;
    const buffer = buffers[name];
    if (buffer) {
      playing = start(audioContext, name, buffer);
      if (cue === MusicCue.Menu) {
        nextMenuIndex = (nextMenuIndex + 1) % menuThemes.length;
      }
    }
  }
  if (!playing) {
    return;
  }
  const fullVolume = cue === MusicCue.Menu ? musicPlayback.menuVolume : musicPlayback.matchVolume;
  const volume = isMusicOff ? 0 : fullVolume;
  if (volume !== playing.volume) {
    playing.volume = volume;
    playing.gain.gain.setTargetAtTime(volume, audioContext.currentTime, musicPlayback.fadeTime);
  }
}

function start(audioContext: AudioContext, name: MusicName, buffer: AudioBuffer): Playing {
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.loop = loopingMusic.includes(name);
  const gain = audioContext.createGain();
  gain.gain.value = 0;
  source.connect(gain).connect(audioContext.destination);
  source.onended = () => {
    // A faded out piece ends too, after another one may have started.
    if (playing?.source === source) {
      playing = null;
      isCuePlayed = cue !== MusicCue.Menu;
    }
  };
  if (source.loop) {
    const margin = musicPlayback.loopMargin / buffer.sampleRate;
    source.loopStart = margin;
    source.loopEnd = buffer.duration - margin;
  }
  const offset = resumeOffsets[name] ?? source.loopStart;
  source.start(0, offset);
  return { name, source, gain, volume: 0, startTime: audioContext.currentTime - offset };
}

function fadeOut(audioContext: AudioContext, old: Playing): void {
  if (old.source.loop) {
    const { loopStart, loopEnd } = old.source;
    const played = audioContext.currentTime - old.startTime - loopStart;
    resumeOffsets[old.name] = loopStart + (played % (loopEnd - loopStart));
  }
  old.gain.gain.setTargetAtTime(0, audioContext.currentTime, musicPlayback.fadeTime);
  old.source.stop(audioContext.currentTime + musicPlayback.stopDelay);
}
