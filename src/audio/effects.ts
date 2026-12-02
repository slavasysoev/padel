import { defaultVolume, type SoundName, sounds, type Tone } from '../config/sounds.js';
import { getAudioContext, isGameSoundMuted } from './context.js';
import { silentGain } from './synthesis.js';

const stopTail = 0.02;

/** A game sound; silent while the game sounds are muted (e.g. in the demo). */
export function playSound(name: SoundName): void {
  if (!isGameSoundMuted()) {
    playNotes(sounds[name]);
  }
}

/** An interface sound; always plays. */
export function playUiSound(name: SoundName): void {
  playNotes(sounds[name]);
}

function playNotes(notes: Tone[]): void {
  const audioContext = getAudioContext();
  if (!audioContext) {
    return;
  }
  for (const note of notes) {
    const startAt = audioContext.currentTime + (note.delay ?? 0);
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = note.type ?? 'square';
    oscillator.frequency.setValueAtTime(note.frequency, startAt);
    if (note.endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(note.endFrequency, startAt + note.duration);
    }
    gain.gain.setValueAtTime(note.volume ?? defaultVolume, startAt);
    gain.gain.exponentialRampToValueAtTime(silentGain, startAt + note.duration);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + note.duration + stopTail);
  }
}
