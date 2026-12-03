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
  Net: 'net',
  Win: 'win',
  Lose: 'lose',
  Menu: 'menu',
} as const;
export type SoundName = (typeof SoundName)[keyof typeof SoundName];

export const defaultVolume = 0.05;

export const sounds: Record<SoundName, Tone[]> = {
  hit: [{ frequency: 620, duration: 0.06, endFrequency: 300 }],
  smash: [{ frequency: 900, duration: 0.09, type: 'sawtooth', endFrequency: 200 }],
  bounce: [{ frequency: 200, duration: 0.04, type: 'triangle', volume: 0.08 }],
  wall: [{ frequency: 140, duration: 0.07, volume: 0.04, endFrequency: 90 }],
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
};
