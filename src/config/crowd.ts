/** Crowd noise. Volumes are gains applied before the bandpass filter (noise is normalized to peak 1). */
export const crowd = {
  /** Master murmur volume at level 1. */
  volume: 0.3,
  /** Volume smoothing speed, s (time constant). */
  smooth: 0.35,
  bufferSeconds: 3,

  /** Low crowd "murmur". */
  murmur: { frequency: 320, resonance: 0.8, share: 0.6 },
  /** Voices: the frequency band widens with excitement. */
  voices: { frequencyMin: 650, frequencyMax: 1500, resonance: 1.2 },
  /** Slow "breathing" of the murmur. */
  breath: { frequency: 0.35, depth: 0.12 },

  /** Number of hits in a rally needed for maximum murmur. */
  peakHits: 16,
  /** Murmur levels in different game phases, 0..1. */
  mood: { demo: 0.12, paused: 0.05, serve: 0.07, rallyBase: 0.2, pointOver: 0.25 },

  /** Ovation: temporary murmur swell after a point, decays at "decay" per second. */
  cheer: { minHits: 5, perHit: 0.05, max: 0.8, decay: 0.45, base: 0.2 },

  /** Applause: claps per second and duration grow with rally length. */
  applause: {
    volume: 0.25,
    baseRate: 35,
    ratePerHit: 6,
    baseDuration: 0.9,
    durationPerHit: 0.13,
    maxHits: 20,
    clapLength: 0.035,
    frequencyMin: 900,
    frequencyMax: 2600,
    /** Exponent of the start-time distribution: more claps at the start. */
    timeCurve: 1.7,
    volumeMin: 0.4,
    volumeRange: 0.6,
    resonance: 1.2,
    /** Maximum random offset into the white-noise buffer, s. */
    maxBufferOffset: 0.9,
    endMargin: 0.01,
  },

  /** "Ooh": a falling noise band. */
  ooh: {
    volume: 0.8,
    frequencyFrom: 700,
    frequencyTo: 380,
    resonance: 4,
    attack: 0.08,
    duration: 0.8,
    tailMargin: 0.1,
    endMargin: 0.05,
  },

  /** Changes smaller than these thresholds are not forwarded to the audio graph. */
  gainEpsilon: 0.002,
  frequencyEpsilon: 5,
  /** Length of the white-noise buffer the claps are cut from, s. */
  whiteNoiseSeconds: 1,
  /** Strength of the "ooh" on a first-serve fault. */
  faultOoh: 0.4,
};
