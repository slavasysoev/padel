export type Tone = {
  frequency: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  endFrequency?: number;
  delay?: number;
};

export const SoundName = {
  Hit: 'hit',
  Smash: 'smash',
  Bounce: 'bounce',
  Wall: 'wall',
  Mesh: 'mesh',
  Net: 'net',
  Win: 'win',
  Lose: 'lose',
  Menu: 'menu',
  AbilityUse: 'abilityUse',
  PowerShot: 'powerShot',
  Stomp: 'stomp',
  GlassCrack: 'glassCrack',
  GlassBreak: 'glassBreak',
  AbilityShot: 'abilityShot',
  Freeze: 'freeze',
  ManaDrain: 'manaDrain',
  TimeSlow: 'timeSlow',
  Dash: 'dash',
  Shield: 'shield',
  ShieldSave: 'shieldSave',
  Anthem: 'anthem',
  DecoyPop: 'decoyPop',
  Bubble: 'bubble',
  Silence: 'silence',
  Gust: 'gust',
  Bump: 'bump',
  Ouch: 'ouch',
  HighFive: 'highFive',
} as const;
export type SoundName = (typeof SoundName)[keyof typeof SoundName];

export const defaultVolume = 0.05;

export const sounds: Record<SoundName, Tone[]> = {
  hit: [{ frequency: 620, duration: 0.06, endFrequency: 300 }],
  smash: [{ frequency: 900, duration: 0.09, type: 'sawtooth', endFrequency: 200 }],
  bounce: [{ frequency: 200, duration: 0.04, type: 'triangle', volume: 0.08 }],
  wall: [{ frequency: 140, duration: 0.07, volume: 0.04, endFrequency: 90 }],
  /** A dull thud, and the chain-link rattling as it settles. */
  mesh: [
    { frequency: 120, duration: 0.06, volume: 0.04, endFrequency: 80 },
    { frequency: 1900, duration: 0.03, type: 'sawtooth', volume: 0.025, endFrequency: 1500 },
    { frequency: 1600, duration: 0.03, type: 'sawtooth', volume: 0.02, delay: 0.05 },
    { frequency: 2100, duration: 0.03, type: 'sawtooth', volume: 0.015, delay: 0.1 },
    { frequency: 1700, duration: 0.03, type: 'sawtooth', volume: 0.01, delay: 0.16 },
  ],
  net: [{ frequency: 110, duration: 0.12, type: 'sawtooth', endFrequency: 70 }],
  win: [
    { frequency: 523, duration: 0.08 },
    { frequency: 659, duration: 0.08, delay: 0.08 },
    { frequency: 784, duration: 0.14, delay: 0.16 },
  ],
  lose: [
    { frequency: 392, duration: 0.1 },
    { frequency: 311, duration: 0.18, delay: 0.1 },
  ],
  menu: [{ frequency: 880, duration: 0.04, volume: 0.04 }],
  abilityUse: [
    { frequency: 440, duration: 0.05 },
    { frequency: 660, duration: 0.05, delay: 0.05 },
    { frequency: 990, duration: 0.08, delay: 0.1 },
  ],
  powerShot: [
    { frequency: 1400, duration: 0.05, endFrequency: 2400 },
    { frequency: 1200, duration: 0.22, type: 'sawtooth', endFrequency: 120, delay: 0.03 },
  ],
  stomp: [
    { frequency: 120, duration: 0.45, type: 'sawtooth', volume: 0.09, endFrequency: 35 },
    { frequency: 70, duration: 0.6, type: 'triangle', volume: 0.12, endFrequency: 30 },
  ],
  glassCrack: [
    { frequency: 140, duration: 0.07, volume: 0.05, endFrequency: 90 },
    { frequency: 3200, duration: 0.04, type: 'triangle', volume: 0.04, endFrequency: 1800 },
  ],
  /** A crash, then shards tinkling down. */
  glassBreak: [
    { frequency: 2600, duration: 0.18, type: 'sawtooth', volume: 0.06, endFrequency: 400 },
    { frequency: 3500, duration: 0.05, type: 'triangle', volume: 0.05, delay: 0.08 },
    { frequency: 2900, duration: 0.05, type: 'triangle', volume: 0.04, delay: 0.17 },
    { frequency: 4100, duration: 0.04, type: 'triangle', volume: 0.04, delay: 0.25 },
    { frequency: 3300, duration: 0.05, type: 'triangle', volume: 0.03, delay: 0.36 },
    { frequency: 3800, duration: 0.04, type: 'triangle', volume: 0.02, delay: 0.5 },
  ],
  /** A hit with a shot ability: a hit and a rising shimmer. */
  abilityShot: [
    { frequency: 620, duration: 0.06, endFrequency: 300 },
    { frequency: 700, duration: 0.18, type: 'triangle', volume: 0.04, endFrequency: 1800 },
  ],
  /** Ice crackling. */
  freeze: [
    { frequency: 2400, duration: 0.05, type: 'triangle', volume: 0.04 },
    { frequency: 3100, duration: 0.05, type: 'triangle', volume: 0.04, delay: 0.06 },
    { frequency: 1900, duration: 0.3, type: 'sine', volume: 0.05, endFrequency: 1200, delay: 0.1 },
  ],
  /** A wobbling suck. */
  manaDrain: [
    { frequency: 900, duration: 0.35, type: 'sawtooth', volume: 0.03, endFrequency: 150 },
    { frequency: 300, duration: 0.35, type: 'sine', volume: 0.06, endFrequency: 600 },
  ],
  /** Everything winds down. */
  timeSlow: [
    { frequency: 500, duration: 0.6, type: 'sawtooth', volume: 0.04, endFrequency: 60 },
    { frequency: 250, duration: 0.6, type: 'sine', volume: 0.06, endFrequency: 40 },
  ],
  dash: [{ frequency: 300, duration: 0.12, type: 'sawtooth', volume: 0.03, endFrequency: 1400 }],
  /** The shield hums up, and rings as it saves the ball. */
  shield: [{ frequency: 220, duration: 0.3, type: 'triangle', volume: 0.06, endFrequency: 440 }],
  shieldSave: [
    { frequency: 880, duration: 0.25, type: 'triangle', volume: 0.07 },
    { frequency: 1320, duration: 0.3, type: 'sine', volume: 0.05, delay: 0.04 },
  ],
  /** A fanfare. */
  anthem: [
    { frequency: 523, duration: 0.12, type: 'square', volume: 0.03 },
    { frequency: 659, duration: 0.12, type: 'square', volume: 0.03, delay: 0.12 },
    { frequency: 784, duration: 0.12, type: 'square', volume: 0.03, delay: 0.24 },
    { frequency: 1047, duration: 0.3, type: 'square', volume: 0.03, delay: 0.36 },
  ],
  decoyPop: [{ frequency: 1200, duration: 0.06, type: 'sine', volume: 0.04, endFrequency: 300 }],
  bubble: [
    { frequency: 300, duration: 0.12, type: 'sine', volume: 0.06, endFrequency: 700 },
    { frequency: 450, duration: 0.14, type: 'sine', volume: 0.05, endFrequency: 1000, delay: 0.1 },
  ],
  /** Everything goes quiet. */
  silence: [
    { frequency: 660, duration: 0.15, type: 'triangle', volume: 0.05, endFrequency: 440 },
    { frequency: 330, duration: 0.35, type: 'sine', volume: 0.05, endFrequency: 80, delay: 0.12 },
  ],
  /** A howl that rises and dies down. */
  gust: [
    { frequency: 180, duration: 0.2, type: 'sawtooth', volume: 0.03, endFrequency: 700 },
    {
      frequency: 700,
      duration: 0.35,
      type: 'sawtooth',
      volume: 0.02,
      endFrequency: 120,
      delay: 0.2,
    },
  ],
  /** Rackets clacking together, and a body thud. */
  bump: [
    { frequency: 1500, duration: 0.03, type: 'triangle', volume: 0.06, endFrequency: 900 },
    { frequency: 180, duration: 0.08, volume: 0.05, endFrequency: 70, delay: 0.01 },
  ],
  /** Palms slapping together. */
  highFive: [
    { frequency: 1100, duration: 0.04, type: 'triangle', volume: 0.07, endFrequency: 500 },
    { frequency: 320, duration: 0.05, type: 'sawtooth', volume: 0.03, endFrequency: 160 },
  ],
  /** A spectator struck by the ball yelps, and the yelp breaks down into a wail. */
  ouch: [
    { frequency: 700, duration: 0.1, type: 'sawtooth', volume: 0.05, endFrequency: 1100 },
    {
      frequency: 1000,
      duration: 0.35,
      type: 'sawtooth',
      volume: 0.05,
      endFrequency: 350,
      delay: 0.1,
    },
  ],
};
