// Low-level WebAudio building blocks: noise buffers, filters, loops.

export const silentGain = 0.001;

const pinkDecayFirst = 0.99765;
const pinkDecaySecond = 0.963;
const pinkDecayThird = 0.57;
const pinkGainFirst = 0.099046;
const pinkGainSecond = 0.2965164;
const pinkGainThird = 1.0526913;
const pinkGainWhite = 0.1848;

/** Pink noise (Paul Kellet's filter), normalized to peak 1 — sounds warmer than white noise. */
export function pinkNoise(audioContext: AudioContext, seconds: number): AudioBuffer {
  const buffer = audioContext.createBuffer(
    1,
    Math.floor(audioContext.sampleRate * seconds),
    audioContext.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  let first = 0;
  let second = 0;
  let third = 0;
  let peak = 0;
  for (let index = 0; index < samples.length; index++) {
    const white = Math.random() * 2 - 1;
    first = pinkDecayFirst * first + white * pinkGainFirst;
    second = pinkDecaySecond * second + white * pinkGainSecond;
    third = pinkDecayThird * third + white * pinkGainThird;
    samples[index] = first + second + third + white * pinkGainWhite;
    peak = Math.max(peak, Math.abs(samples[index]));
  }
  for (let index = 0; index < samples.length; index++) {
    samples[index] /= peak;
  }
  return buffer;
}

export function whiteNoise(audioContext: BaseAudioContext, seconds: number): AudioBuffer {
  const buffer = audioContext.createBuffer(
    1,
    Math.floor(audioContext.sampleRate * seconds),
    audioContext.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index++) {
    samples[index] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function bandpass(
  audioContext: AudioContext,
  frequency: number,
  resonance: number,
): BiquadFilterNode {
  const filter = audioContext.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = resonance;
  return filter;
}

export function loop(
  audioContext: AudioContext,
  buffer: AudioBuffer,
  offset: number,
): AudioBufferSourceNode {
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start(0, offset);
  return source;
}
