// Synthesizes a theme into a seamless loop on offline WebAudio contexts.
import { musicMix, type Theme } from '../config/music.js';
import {
  barCount,
  barSeconds,
  beatSeconds,
  Bus,
  composeTheme,
  type DropSound,
  type NoiseSound,
  type Sound,
  type ToneSound,
} from './score.js';
import { silentGain, whiteNoise } from './synthesis.js';

const channels = 2;
const concertPitch = 440;
const concertNote = 69;
const semitonesPerOctave = 12;
const releaseSeconds = 0.03;
const stopTail = 0.05;
const vibratoFrequency = 5.5;
/** The vibrato sets in after this share of a note. */
const vibratoDelayShare = 0.3;
/** A drum's pitch falls within this share of its length. */
const dropShare = 0.35;
const noiseSeconds = 2;
/** A noise sound starts this far into the buffer at most: the longest one still fits. */
const noiseOffsetRange = 0.4;

type Buffers = { noise: AudioBuffer; impulse: AudioBuffer };
type Mixer = Buffers & {
  context: OfflineAudioContext;
  buses: Record<Bus, AudioNode>;
  ducked: GainNode;
};

function gainNode(context: BaseAudioContext, value: number, ...outputs: AudioNode[]): GainNode {
  const node = context.createGain();
  node.gain.value = value;
  for (const output of outputs) {
    node.connect(output);
  }
  return node;
}

/** Fading noise on both channels: the echo of a hall. */
function reverbImpulse(context: BaseAudioContext): AudioBuffer {
  const { seconds, decay } = musicMix.reverb;
  const length = Math.round(seconds * context.sampleRate);
  const buffer = context.createBuffer(channels, length, context.sampleRate);
  for (let channel = 0; channel < channels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < length; index++) {
      samples[index] = (Math.random() * 2 - 1) * (1 - index / length) ** decay;
    }
  }
  return buffer;
}

/** Everything goes to a compressor; the bass, pads and arpeggio duck under the kick. */
function createMixer(context: OfflineAudioContext, buffers: Buffers): Mixer {
  const master = context.createDynamicsCompressor();
  const { threshold, ratio, attack, release } = musicMix.compressor;
  master.threshold.value = threshold;
  master.ratio.value = ratio;
  master.attack.value = attack;
  master.release.value = release;
  master.connect(context.destination);

  const reverb = context.createConvolver();
  reverb.buffer = buffers.impulse;
  reverb.connect(gainNode(context, musicMix.reverb.volume, master));

  const echo = context.createDelay();
  echo.delayTime.value = (beatSeconds / 2) * musicMix.echo.eighths;
  echo.connect(gainNode(context, musicMix.echo.feedback, echo));
  echo.connect(gainNode(context, musicMix.echo.volume, master, reverb));

  const ducked = gainNode(context, 1, master);
  const drums = gainNode(context, musicMix.drumVolume, master);
  const snareReverb = gainNode(context, musicMix.snareReverb, reverb);
  const leadEcho = gainNode(context, musicMix.leadEcho, echo);
  const leadReverb = gainNode(context, musicMix.leadReverb, reverb);
  const buses = {
    [Bus.Ducked]: ducked,
    [Bus.Drums]: drums,
    [Bus.Snare]: gainNode(context, 1, drums, snareReverb),
    [Bus.Lead]: gainNode(context, 1, master, leadEcho, leadReverb),
  };
  return { ...buffers, context, buses, ducked };
}

function playTone(mixer: Mixer, sound: ToneSound, time: number): void {
  const { context } = mixer;
  const { timbre, length, pitch } = sound;
  const end = time + length;
  const envelope = gainNode(context, 0, mixer.buses[sound.bus]);
  envelope.gain.setValueAtTime(0, time);
  envelope.gain.linearRampToValueAtTime(timbre.volume, time + timbre.attack);
  envelope.gain.setValueAtTime(timbre.volume, Math.max(time + timbre.attack, end - releaseSeconds));
  envelope.gain.linearRampToValueAtTime(0, end + releaseSeconds);
  const filter = context.createBiquadFilter();
  filter.Q.value = timbre.resonance;
  filter.frequency.setValueAtTime(timbre.bright, time);
  filter.frequency.exponentialRampToValueAtTime(timbre.dark, end);
  filter.connect(envelope);

  const frequency = concertPitch * 2 ** ((pitch - concertNote) / semitonesPerOctave);
  for (let index = 0; index < timbre.oscillators; index++) {
    const oscillator = context.createOscillator();
    oscillator.type = timbre.type;
    oscillator.frequency.value = frequency;
    // The oscillators are spread evenly from -detune to +detune.
    const spread = timbre.oscillators > 1 ? (index / (timbre.oscillators - 1)) * 2 - 1 : 0;
    oscillator.detune.value = spread * timbre.detune;
    if (timbre.vibrato > 0) {
      const wobble = context.createOscillator();
      wobble.frequency.value = vibratoFrequency;
      const depth = gainNode(context, 0);
      depth.gain.setValueAtTime(0, time + length * vibratoDelayShare);
      depth.gain.linearRampToValueAtTime(timbre.vibrato, end);
      wobble.connect(depth).connect(oscillator.detune);
      wobble.start(time);
      wobble.stop(end + stopTail);
    }
    oscillator.connect(filter);
    oscillator.start(time);
    oscillator.stop(end + stopTail);
  }
}

/** A gain that starts at the volume and dies away over the length. */
function decayingGain(
  context: BaseAudioContext,
  output: AudioNode,
  time: number,
  sound: { length: number; volume: number },
): GainNode {
  const envelope = gainNode(context, 0, output);
  envelope.gain.setValueAtTime(sound.volume, time);
  envelope.gain.exponentialRampToValueAtTime(silentGain, time + sound.length);
  return envelope;
}

function playNoise(mixer: Mixer, sound: NoiseSound, time: number): void {
  const { context } = mixer;
  const source = context.createBufferSource();
  source.buffer = mixer.noise;
  const filter = context.createBiquadFilter();
  filter.type = sound.filter;
  filter.frequency.value = sound.frequency;
  source.connect(filter).connect(decayingGain(context, mixer.buses[sound.bus], time, sound));
  source.start(time, Math.random() * noiseOffsetRange);
  source.stop(time + sound.length);
}

function playDrop(mixer: Mixer, sound: DropSound, time: number): void {
  const { context } = mixer;
  const oscillator = context.createOscillator();
  oscillator.frequency.setValueAtTime(sound.from, time);
  oscillator.frequency.exponentialRampToValueAtTime(sound.to, time + sound.length * dropShare);
  oscillator.connect(decayingGain(context, mixer.buses[Bus.Drums], time, sound));
  oscillator.start(time);
  oscillator.stop(time + sound.length);
}

function play(mixer: Mixer, sound: Sound, time: number): void {
  if (sound.kind === 'tone') {
    playTone(mixer, sound, time);
  } else if (sound.kind === 'noise') {
    playNoise(mixer, sound, time);
  } else if (sound.kind === 'drop') {
    playDrop(mixer, sound, time);
  } else {
    const { share, recoverBeats } = musicMix.duck;
    mixer.ducked.gain.setValueAtTime(share, time);
    mixer.ducked.gain.linearRampToValueAtTime(1, time + beatSeconds * recoverBeats);
  }
}

/**
 * Renders the theme a few bars at a time and adds the pieces up. What rings past the end of the
 * theme is added at its start, so the loop has no seam.
 */
export async function renderTheme(theme: Theme): Promise<AudioBuffer> {
  const { sampleRate, chunkBars, tailSeconds } = musicMix;
  const sounds = composeTheme(theme);
  const length = Math.round(barCount * barSeconds * sampleRate);
  const loop = new AudioBuffer({ numberOfChannels: channels, length, sampleRate });
  const chunkSeconds = chunkBars * barSeconds;
  const pieceLength = Math.ceil((chunkSeconds + tailSeconds) * sampleRate);
  let buffers: Buffers | null = null;

  for (let chunk = 0; chunk * chunkBars < barCount; chunk++) {
    const context = new OfflineAudioContext(channels, pieceLength, sampleRate);
    buffers ??= { noise: whiteNoise(context, noiseSeconds), impulse: reverbImpulse(context) };
    const mixer = createMixer(context, buffers);
    const start = chunk * chunkSeconds;
    for (const sound of sounds) {
      // The leeway keeps a sound on a bar line out of the piece before it.
      if (Math.floor((sound.time + releaseSeconds) / chunkSeconds) === chunk) {
        play(mixer, sound, Math.max(0, sound.time - start));
      }
    }
    const piece = await context.startRendering();
    const offset = Math.round(start * sampleRate);
    for (let channel = 0; channel < channels; channel++) {
      const source = piece.getChannelData(channel);
      const target = loop.getChannelData(channel);
      for (let index = 0; index < source.length; index++) {
        target[(offset + index) % length] += source[index];
      }
    }
  }
  normalize(loop);
  return loop;
}

/** Brings the loudest sample to the peak level. */
function normalize(buffer: AudioBuffer): void {
  const data = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  let loudest = 0;
  for (const samples of data) {
    for (const sample of samples) {
      loudest = Math.max(loudest, Math.abs(sample));
    }
  }
  for (const samples of data) {
    for (let index = 0; index < samples.length; index++) {
      samples[index] *= musicMix.peak / loudest;
    }
  }
}
