// The two menu themes, both after Antonio Vivaldi, and how they are synthesized. Melodies are written
// as `pitch:length`, the length in sixteenths and `-` for a rest; chords go two a bar.

/** In the order they take turns. */
export const MusicName = { Rv96: 'rv96', LaNotte: 'laNotte' } as const;
export type MusicName = (typeof MusicName)[keyof typeof MusicName];

/** Written by `npm run music`: run it after changing a theme or how it sounds. */
export function musicFile(name: MusicName): string {
  return `assets/music/${name}.aac`;
}

export type Voice = 'pluck' | 'main' | 'top' | 'soft';

export type Theme = {
  introChords: string;
  themeChords: string;
  breakChords: string;
  /** Eight bars: played quietly, then with the full beat, then in the finale. */
  melody: string[];
  /** Four bars. */
  breakMelody: string[];
  finaleVoice: Voice;
  /** A second line over the finale, eight bars; empty for none. */
  descant: string[];
};

export const themes: Record<MusicName, Theme> = {
  /** The chamber concerto in D minor, RV 96: the opening riff and the flute's answer. */
  rv96: {
    introChords: 'Dm Dm Dm Dm Bb Bb A A',
    themeChords: 'Dm A Dm A Bb F C Dm Dm A Dm Dm Gm Dm Gm A',
    breakChords: 'Bb Bb F F Gm Gm A A',
    melody: [
      'D5:1 -:1 D5:3 E5:1 F5:1 G5:1 A5:1 -:1 A4:4 A4:1 -:1',
      'D5:1 -:1 D5:3 E5:1 F5:1 G5:1 A5:1 -:1 A4:4 A4:1 -:1',
      'Bb4:1 -:1 Bb4:3 G5:1 F5:1 G5:1 A4:1 -:1 A4:3 F5:1 E5:1 F5:1',
      'G4:1 -:1 G4:3 E5:1 D5:1 E5:1 F4:2 E4:1 D4:1 F4:2 A5:1 G5:1',
      'F5:1 -:1 F5:1 -:1 F5:2 E5:1 D5:1 A5:1 -:1 A5:4 A5:1 G5:1',
      'F5:1 -:1 F5:1 -:1 F5:2 E5:1 D5:1 A5:1 -:1 A5:4 D5:1 C5:1',
      'Bb4:1 -:1 Bb4:1 -:1 Bb4:2 A4:1 G4:1 D5:1 -:1 D5:1 -:1 D5:2 D5:1 C5:1',
      'Bb4:1 -:1 Bb4:1 -:1 Bb4:2 A4:1 G4:1 E5:1 -:1 E5:4 -:2',
    ],
    breakMelody: ['Bb4:4 D5:4 F5:8', 'A5:4 G5:4 F5:8', 'G5:4 F5:4 D5:8', 'E5:4 C#5:4 E5:8'],
    finaleVoice: 'top',
    descant: [],
  },
  /** La notte, RV 439: the finale, an octave down. The descant is not Vivaldi's. */
  laNotte: {
    introChords: 'Dm Dm Dm Dm Bb Bb A A',
    themeChords: 'D D Gm Gm C C F F Bb Bb Eb Eb A A Dm Dm',
    breakChords: 'Gm Gm Eb Eb Gm Gm A A',
    melody: [
      'A4:1 Bb4:1 C5:1 Bb4:1 A4:1 Bb4:1 C5:1 Bb4:1 A4:1 Bb4:1 C5:1 Bb4:1 A4:1 Bb4:1 C5:1 A4:1',
      'Bb4:2 Bb4:2 Bb4:2 Bb4:2 Bb4:2 Bb4:2 Bb4:2 Bb4:2',
      'G4:1 A4:1 Bb4:1 A4:1 G4:1 A4:1 Bb4:1 A4:1 G4:1 A4:1 Bb4:1 A4:1 G4:1 A4:1 Bb4:1 G4:1',
      'A4:2 A4:2 A4:2 A4:2 A4:2 A4:2 A4:2 A4:2',
      'F4:1 G4:1 A4:1 G4:1 F4:1 G4:1 A4:1 G4:1 F4:1 G4:1 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1',
      'G4:2 G4:2 G4:2 G4:2 G4:2 G4:2 G4:2 G4:2',
      'E4:1 F4:1 G4:1 F4:1 E4:1 F4:1 G4:1 F4:1 E4:1 F4:1 G4:1 F4:1 E4:1 F4:1 G4:1 E4:1',
      'F4:2 A3:2 A3:2 A3:2 A3:2 A3:2 A3:2 A3:2',
    ],
    breakMelody: ['D5:4 G5:4 Bb5:8', 'Bb5:4 G5:4 Eb5:8', 'D5:4 Bb4:4 G4:8', 'C#5:4 E5:4 A5:8'],
    finaleVoice: 'main',
    descant: ['F#5:12 A5:4 G5:16', 'E5:12 G5:4 F5:16', 'D5:12 F5:4 Eb5:16', 'C#5:12 E5:4 D5:16'],
  },
};

export const musicPlayback = {
  volume: 0.35,
  /** How fast the volume follows a change, seconds. */
  fadeTime: 0.25,
  /** A faded out theme is stopped after this long, seconds. */
  stopDelay: 1.5,
};

export const musicTempo = 128;

export const SectionStyle = {
  Intro: 'intro',
  Quiet: 'quiet',
  Full: 'full',
  Break: 'break',
  Finale: 'finale',
} as const;
export type SectionStyle = (typeof SectionStyle)[keyof typeof SectionStyle];

/** The sections of a theme in order: 32 bars, a minute. */
export const arrangement: { style: SectionStyle; bars: number }[] = [
  { style: SectionStyle.Intro, bars: 4 },
  { style: SectionStyle.Quiet, bars: 8 },
  { style: SectionStyle.Full, bars: 8 },
  { style: SectionStyle.Break, bars: 4 },
  { style: SectionStyle.Finale, bars: 8 },
];

/**
 * A synth voice: detuned oscillators through a lowpass that closes from `bright` to `dark`, Hz.
 * `detune` and `vibrato` are in cents, `attack` in seconds.
 */
export type Timbre = {
  type: OscillatorType;
  volume: number;
  oscillators: number;
  detune: number;
  bright: number;
  dark: number;
  resonance: number;
  attack: number;
  vibrato: number;
};

const plain: Timbre = {
  type: 'sawtooth',
  volume: 0,
  oscillators: 1,
  detune: 0,
  bright: 0,
  dark: 0,
  resonance: 1,
  attack: 0.005,
  vibrato: 0,
};
const square: Timbre = { ...plain, type: 'square' };
const pair: Timbre = { ...plain, oscillators: 2 };

export const timbres = {
  pluck: {
    ...square,
    volume: 0.12,
    oscillators: 2,
    detune: 4,
    bright: 2600,
    dark: 600,
    resonance: 4,
  },
  lead: { ...plain, volume: 0.09, oscillators: 3, detune: 9, bright: 5200, dark: 2400 },
  leadBelow: { ...square, volume: 0.06, bright: 2600, dark: 1200 },
  leadAbove: { ...square, volume: 0.06, bright: 6000, dark: 3000 },
  soft: {
    ...pair,
    volume: 0.07,
    detune: 8,
    bright: 2800,
    dark: 1800,
    attack: 0.04,
    vibrato: 12,
  },
  pad: { ...pair, volume: 0.03, detune: 12, bright: 1800, dark: 900, attack: 0.03 },
  bass: { ...pair, volume: 0.24, detune: 5, bright: 1300, dark: 180, resonance: 3 },
  held: { ...plain, volume: 0.22, bright: 500, dark: 250 },
  arpeggio: { ...square, volume: 0.035, bright: 3000, dark: 700, resonance: 5 },
};

export const accompaniment = {
  /** Long notes of the lead tremble by this much, cents. */
  leadVibrato: 14,
  breakPadVolume: 0.05,
  finaleArpeggioVolume: 0.022,
  bassVolume: { intro: 0.1, quiet: 0.16 },
  quietBassBright: 700,
  /** The intro's filters open bar by bar, Hz. */
  introPad: { bright: 500, step: 250 },
  introArpeggio: { bright: 900, step: 600 },
};

/** Drum patterns are a bar of sixteenths. */
export const drumKit = {
  fill: '..........x.xxxx',
  roll: 'xxxxxxxxxxxxxx..',
  kick: { from: 170, to: 46, length: 0.32, volume: 0.85, quietVolume: 0.5 },
  click: { length: 0.015, volume: 0.2, frequency: 2500 },
  snare: { from: 260, to: 170, length: 0.12, toneShare: 0.7, volume: 0.45, quietVolume: 0.28 },
  rattle: { length: 0.2, frequency: 2200 },
  fillVolume: { start: 0.2, step: 0.015 },
  rollVolume: { start: 0.1, step: 0.025 },
  hat: { length: 0.04, openLength: 0.07, frequency: 8000, volume: 0.14, introVolume: 0.06 },
  ghostHat: { early: 0.05, late: 0.07 },
  crash: { length: 1.6, volume: 0.22, frequency: 5000 },
};

export const musicMix = {
  sampleRate: 44100,
  /** A theme is rendered in pieces of this many bars: too many sounds at once render very slowly. */
  chunkBars: 2,
  /** How long a piece rings on after its last bar, seconds. */
  tailSeconds: 3,
  peak: 0.89,
  compressor: { threshold: -14, ratio: 4, attack: 0.005, release: 0.15 },
  reverb: { seconds: 1.8, decay: 3, volume: 0.5 },
  /** `eighths` is the delay of a repeat. */
  echo: { eighths: 1.5, feedback: 0.35, volume: 0.5 },
  drumVolume: 0.9,
  leadEcho: 0.3,
  leadReverb: 0.2,
  snareReverb: 0.3,
  /** The bass, pads and arpeggio drop to this share on a kick and recover within a share of a beat. */
  duck: { share: 0.3, recoverBeats: 0.6 },
};
