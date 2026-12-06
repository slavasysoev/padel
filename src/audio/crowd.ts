// Crowd noise on WebAudio: continuous murmur, applause and "ooh" reactions.
// Everything is synthesized from noise, no audio files.
import { crowd } from '../config/crowd.js';
import { linearInterpolation } from '../utils/math.js';
import { getAudioContext, isGameSoundMuted } from './context.js';
import { bandpass, loop, pinkNoise, silentGain, whiteNoise } from './synthesis.js';

type CrowdNodes = {
  audioContext: AudioContext;
  pink: AudioBuffer;
  white: AudioBuffer;
  level: GainNode;
  voices: BiquadFilterNode;
};

let nodes: CrowdNodes | null = null;
let lastGain = -1;
let lastFrequency = -1;
/** Temporary swell of the murmur after a strong rally; decays on its own. */
let cheer = 0;

/** Builds the crowd graph: two noise layers → "breathing" (a slow oscillator) → master volume. */
function createCrowdGraph(audioContext: AudioContext): CrowdNodes {
  const pink = pinkNoise(audioContext, crowd.bufferSeconds);
  const white = whiteNoise(audioContext, crowd.whiteNoiseSeconds);

  const level = audioContext.createGain();
  level.gain.value = 0;
  level.connect(audioContext.destination);

  const breath = audioContext.createGain();
  breath.gain.value = 1;
  breath.connect(level);
  const breathOscillator = audioContext.createOscillator();
  breathOscillator.frequency.value = crowd.breath.frequency;
  const breathDepth = audioContext.createGain();
  breathDepth.gain.value = crowd.breath.depth;
  breathOscillator.connect(breathDepth).connect(breath.gain);
  breathOscillator.start();

  const murmurGain = audioContext.createGain();
  murmurGain.gain.value = crowd.murmur.share;
  loop(audioContext, pink, 0)
    .connect(bandpass(audioContext, crowd.murmur.frequency, crowd.murmur.resonance))
    .connect(murmurGain)
    .connect(breath);

  const voices = bandpass(audioContext, crowd.voices.frequencyMin, crowd.voices.resonance);
  // Different offset into the buffer so the layers don't sound in unison.
  loop(audioContext, pink, crowd.bufferSeconds / 2)
    .connect(voices)
    .connect(breath);

  return { audioContext, pink, white, level, voices };
}

function getCrowdGraph(): CrowdNodes | null {
  const audioContext = getAudioContext();
  if (!audioContext) {
    return null;
  }
  nodes ??= createCrowdGraph(audioContext);
  return nodes;
}

/**
 * Called every frame. mood — target murmur level 0..1
 * (silence on serve, rising with rally length, etc.).
 */
export function updateCrowd(mood: number, deltaTime: number): void {
  cheer = Math.max(0, cheer - crowd.cheer.decay * deltaTime);
  const graph = getCrowdGraph();
  if (!graph) {
    return;
  }
  const level = mood + cheer;
  const gain = crowd.volume * level;
  const frequency = linearInterpolation(
    crowd.voices.frequencyMin,
    crowd.voices.frequencyMax,
    Math.min(1, level),
  );
  const time = graph.audioContext.currentTime;
  if (Math.abs(gain - lastGain) > crowd.gainEpsilon) {
    graph.level.gain.setTargetAtTime(gain, time, crowd.smooth);
    lastGain = gain;
  }
  if (Math.abs(frequency - lastFrequency) > crowd.frequencyEpsilon) {
    graph.voices.frequency.setTargetAtTime(frequency, time, crowd.smooth);
    lastFrequency = frequency;
  }
}

/** Reaction to a won point: applause, plus a roar after a long rally. */
export function crowdReactToPoint(rallyHits: number): void {
  if (isGameSoundMuted()) {
    return;
  }
  const graph = getCrowdGraph();
  if (!graph) {
    return;
  }
  const applause = crowd.applause;
  const roar = crowd.cheer;
  const hits = Math.min(rallyHits, applause.maxHits);
  if (hits >= roar.minHits) {
    cheer = Math.max(
      cheer,
      Math.min(roar.max, (hits - roar.minHits + 1) * roar.perHit + roar.base),
    );
  }

  const audioContext = graph.audioContext;
  const duration = applause.baseDuration + applause.durationPerHit * hits;
  const count = Math.round(duration * (applause.baseRate + applause.ratePerHit * hits));
  const now = audioContext.currentTime;
  for (let clap = 0; clap < count; clap++) {
    // More claps at the start; applause thins out towards the end.
    const startAt = now + duration * Math.pow(Math.random(), applause.timeCurve);
    const source = audioContext.createBufferSource();
    source.buffer = graph.white;
    const gain = audioContext.createGain();
    gain.gain.setValueAtTime(
      applause.volume * (applause.volumeMin + applause.volumeRange * Math.random()),
      startAt,
    );
    gain.gain.exponentialRampToValueAtTime(silentGain, startAt + applause.clapLength);
    source
      .connect(
        bandpass(
          audioContext,
          linearInterpolation(applause.frequencyMin, applause.frequencyMax, Math.random()),
          applause.resonance,
        ),
      )
      .connect(gain)
      .connect(audioContext.destination);
    source.start(
      startAt,
      Math.random() * applause.maxBufferOffset,
      applause.clapLength + applause.endMargin,
    );
  }
}

/** Crowd "ooh": the ball clipped the net, a dangerous moment. strength — 0..1. */
export function crowdReactToNet(strength = 1): void {
  if (isGameSoundMuted()) {
    return;
  }
  const graph = getCrowdGraph();
  if (!graph) {
    return;
  }
  const ooh = crowd.ooh;
  const audioContext = graph.audioContext;
  const now = audioContext.currentTime;
  const source = audioContext.createBufferSource();
  source.buffer = graph.pink;
  const filter = bandpass(audioContext, ooh.frequencyFrom, ooh.resonance);
  filter.frequency.setValueAtTime(ooh.frequencyFrom, now);
  filter.frequency.exponentialRampToValueAtTime(ooh.frequencyTo, now + ooh.duration);
  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(silentGain, now);
  gain.gain.linearRampToValueAtTime(ooh.volume * strength, now + ooh.attack);
  gain.gain.exponentialRampToValueAtTime(silentGain, now + ooh.duration);
  source.connect(filter).connect(gain).connect(audioContext.destination);
  source.start(
    now,
    Math.random() * (crowd.bufferSeconds - ooh.duration - ooh.tailMargin),
    ooh.duration + ooh.endMargin,
  );
}
