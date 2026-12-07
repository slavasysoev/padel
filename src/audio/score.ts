// Turns a theme into the list of sounds to synthesize. Pure: no WebAudio here.
import {
  accompaniment,
  arrangement,
  drumKit,
  musicTempo,
  SectionStyle,
  type Theme,
  type Timbre,
  timbres,
  type Voice,
} from '../config/music.js';

const secondsPerMinute = 60;
const beatsPerBar = 4;
const sixteenthsPerBeat = 4;
const eighthsPerHalfBar = 4;
const sixteenthsPerHalfBar = 8;
const semitonesPerOctave = 12;

export const beatSeconds = secondsPerMinute / musicTempo;
export const barSeconds = beatSeconds * beatsPerBar;
const sixteenthSeconds = beatSeconds / sixteenthsPerBeat;
const eighthSeconds = beatSeconds / 2;
const halfBarSeconds = barSeconds / 2;

export const barCount = arrangement.reduce((sum, section) => sum + section.bars, 0);

/** The note names in order of their semitones above C. */
const noteNames = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const minorThird = 3;
const majorThird = 4;
const fifth = 7;
/** Chords are voiced with the root at or above this note, F2; the bass below, at or above A1. */
const lowestChordRoot = 41;
const lowestBassNote = 33;

/** How much of its written length a note sounds. */
const gate = {
  pluck: 0.8,
  lead: 0.88,
  leadAbove: 0.85,
  soft: 0.95,
  bass: 0.8,
  arpeggio: 0.7,
};

export const Bus = { Lead: 'lead', Ducked: 'ducked', Drums: 'drums', Snare: 'snare' } as const;
export type Bus = (typeof Bus)[keyof typeof Bus];

export type ToneSound = {
  kind: 'tone';
  bus: Bus;
  time: number;
  length: number;
  pitch: number;
  timbre: Timbre;
};
export type NoiseSound = {
  kind: 'noise';
  bus: Bus;
  time: number;
  length: number;
  volume: number;
  filter: BiquadFilterType;
  frequency: number;
};
/** A sine falling in pitch: the body of a drum. */
export type DropSound = {
  kind: 'drop';
  time: number;
  length: number;
  volume: number;
  from: number;
  to: number;
};
export type DuckSound = { kind: 'duck'; time: number };
export type Sound = ToneSound | NoiseSound | DropSound | DuckSound;

export type MelodyNote = { pitch: number | null; sixteenths: number };

function pitchClass(name: string): number {
  const value = noteNames.indexOf(name);
  if (value < 0) {
    throw new Error(`unknown note ${name}`);
  }
  return value;
}

/** `Bb4:2` is a note of two sixteenths, `-:1` a rest; C4 is MIDI note 60. */
export function parseMelody(lines: string[]): MelodyNote[] {
  return lines
    .flatMap((line) => line.split(' '))
    .map((token) => {
      const [name, length] = token.split(':');
      const sixteenths = Number(length);
      if (name === '-') {
        return { pitch: null, sixteenths };
      }
      const octave = Number(name.slice(-1));
      const pitch = (octave + 1) * semitonesPerOctave + pitchClass(name.slice(0, -1));
      return { pitch, sixteenths };
    });
}

/** The lowest note of the same pitch class as `note` that is not below `lowest`. */
function atOrAbove(lowest: number, note: number): number {
  const above = (note - lowest) % semitonesPerOctave;
  return lowest + ((above + semitonesPerOctave) % semitonesPerOctave);
}

/** `Bb` is a major triad, `Gm` a minor one: root, third and fifth as MIDI notes. */
export function parseChord(name: string): number[] {
  const isMinor = name.endsWith('m');
  const root = atOrAbove(lowestChordRoot, pitchClass(isMinor ? name.slice(0, -1) : name));
  return [root, root + (isMinor ? minorThird : majorThird), root + fifth];
}

function tone(bus: Bus, pitch: number, time: number, length: number, timbre: Timbre): ToneSound {
  return { kind: 'tone', bus, pitch, time, length, timbre };
}

/** The sounds of one melody note in each voice. */
const voices: Record<Voice, (pitch: number, time: number, length: number) => Sound[]> = {
  pluck: (pitch, time, length) => {
    const short = Math.min(length, eighthSeconds) * gate.pluck;
    return [tone(Bus.Lead, pitch, time, short, timbres.pluck)];
  },
  main: (pitch, time, length) => {
    const vibrato = length > beatSeconds ? accompaniment.leadVibrato : 0;
    const below = pitch - semitonesPerOctave;
    return [
      tone(Bus.Lead, pitch, time, length * gate.lead, { ...timbres.lead, vibrato }),
      tone(Bus.Lead, below, time, length * gate.lead, timbres.leadBelow),
    ];
  },
  top: (pitch, time, length) => {
    const above = pitch + semitonesPerOctave;
    return [
      ...voices.main(pitch, time, length),
      tone(Bus.Lead, above, time, length * gate.leadAbove, timbres.leadAbove),
    ];
  },
  soft: (pitch, time, length) => [tone(Bus.Lead, pitch, time, length * gate.soft, timbres.soft)],
};

function playMelody(lines: string[], voice: Voice, start: number): Sound[] {
  const sounds: Sound[] = [];
  let time = start;
  for (const note of parseMelody(lines)) {
    const length = note.sixteenths * sixteenthSeconds;
    if (note.pitch !== null) {
      sounds.push(...voices[voice](note.pitch, time, length));
    }
    time += length;
  }
  return sounds;
}

function melodyOf(theme: Theme, style: SectionStyle, start: number): Sound[] {
  if (style === SectionStyle.Quiet) {
    return playMelody(theme.melody, 'pluck', start);
  }
  if (style === SectionStyle.Full) {
    return playMelody(theme.melody, 'main', start);
  }
  if (style === SectionStyle.Break) {
    return playMelody(theme.breakMelody, 'soft', start);
  }
  if (style === SectionStyle.Finale) {
    const melody = playMelody(theme.melody, theme.finaleVoice, start);
    if (theme.descant.length === 0) {
      return melody;
    }
    return [...melody, ...playMelody(theme.descant, 'soft', start)];
  }
  return [];
}

function chordsOf(theme: Theme, style: SectionStyle): string {
  if (style === SectionStyle.Intro) {
    return theme.introChords;
  }
  if (style === SectionStyle.Break) {
    return theme.breakChords;
  }
  return theme.themeChords;
}

function pad(chord: number[], time: number, style: SectionStyle, sectionBar: number): Sound[] {
  if (style === SectionStyle.Quiet) {
    return [];
  }
  let timbre = timbres.pad;
  if (style === SectionStyle.Intro) {
    const { bright, step } = accompaniment.introPad;
    timbre = { ...timbre, bright: bright + sectionBar * step };
  } else if (style === SectionStyle.Break) {
    timbre = { ...timbre, volume: accompaniment.breakPadVolume };
  }
  return chord.map((pitch) => {
    return tone(Bus.Ducked, pitch + semitonesPerOctave, time, halfBarSeconds, timbre);
  });
}

/** Eighths, jumping an octave off the beat in the loud sections; in the break a held note. */
function bass(chord: number[], time: number, style: SectionStyle): Sound[] {
  const root = atOrAbove(lowestBassNote, chord[0]);
  if (style === SectionStyle.Break) {
    return [tone(Bus.Ducked, root, time, halfBarSeconds, timbres.held)];
  }
  let timbre = timbres.bass;
  if (style === SectionStyle.Intro || style === SectionStyle.Quiet) {
    const volume = accompaniment.bassVolume[style];
    timbre = { ...timbre, volume, bright: accompaniment.quietBassBright };
  }
  const isLoud = style === SectionStyle.Full || style === SectionStyle.Finale;
  return Array.from({ length: eighthsPerHalfBar }, (_, step) => {
    const pitch = root + (isLoud && step % 2 === 1 ? semitonesPerOctave : 0);
    const at = time + step * eighthSeconds;
    return tone(Bus.Ducked, pitch, at, eighthSeconds * gate.bass, timbre);
  });
}

function arpeggio(chord: number[], time: number, style: SectionStyle, sectionBar: number): Sound[] {
  if (style === SectionStyle.Quiet || style === SectionStyle.Full) {
    return [];
  }
  let timbre = timbres.arpeggio;
  if (style === SectionStyle.Intro) {
    const { bright, step } = accompaniment.introArpeggio;
    timbre = { ...timbre, bright: bright + sectionBar * step };
  } else if (style === SectionStyle.Finale) {
    timbre = { ...timbre, volume: accompaniment.finaleArpeggioVolume };
  }
  const notes = [...chord, chord[0] + semitonesPerOctave];
  return Array.from({ length: sixteenthsPerHalfBar }, (_, step) => {
    const pitch = notes[step % notes.length] + semitonesPerOctave * 2;
    const at = time + step * sixteenthSeconds;
    return tone(Bus.Ducked, pitch, at, sixteenthSeconds * gate.arpeggio, timbre);
  });
}

type NoiseShape = { length: number; frequency: number };

function noise(
  bus: Bus,
  time: number,
  filter: BiquadFilterType,
  shape: NoiseShape,
  volume: number,
): NoiseSound {
  const { length, frequency } = shape;
  return { kind: 'noise', bus, time, length, volume, filter, frequency };
}

function kick(time: number, volume: number): Sound[] {
  const { from, to, length } = drumKit.kick;
  return [
    { kind: 'drop', time, length, volume, from, to },
    noise(Bus.Drums, time, 'highpass', drumKit.click, drumKit.click.volume),
    { kind: 'duck', time },
  ];
}

function snare(time: number, volume: number): Sound[] {
  const { from, to, length, toneShare } = drumKit.snare;
  return [
    { kind: 'drop', time, length, volume: volume * toneShare, from, to },
    noise(Bus.Snare, time, 'bandpass', drumKit.rattle, volume),
  ];
}

function hat(time: number, volume: number, length: number): NoiseSound {
  const shape = { length, frequency: drumKit.hat.frequency };
  return noise(Bus.Drums, time, 'highpass', shape, volume);
}

/** A snare on every `x` of the pattern, getting louder along the bar. */
function snarePattern(
  pattern: string,
  barStart: number,
  volume: { start: number; step: number },
): Sound[] {
  return Array.from(pattern).flatMap((mark, step) => {
    if (mark !== 'x') {
      return [];
    }
    return snare(barStart + step * sixteenthSeconds, volume.start + step * volume.step);
  });
}

function beatDrums(time: number, beat: number, style: SectionStyle, isLateBar: boolean): Sound[] {
  const isLoud = style === SectionStyle.Full || style === SectionStyle.Finale;
  const isQuiet = style === SectionStyle.Quiet;
  const sounds: Sound[] = [];
  if (isLoud || isQuiet) {
    sounds.push(...kick(time, isLoud ? drumKit.kick.volume : drumKit.kick.quietVolume));
  }
  const isBackbeat = beat % 2 === 1;
  if (isBackbeat && (isLoud || (isQuiet && isLateBar))) {
    sounds.push(...snare(time, isLoud ? drumKit.snare.volume : drumKit.snare.quietVolume));
  }
  if (style !== SectionStyle.Break) {
    const volume = style === SectionStyle.Intro ? drumKit.hat.introVolume : drumKit.hat.volume;
    sounds.push(hat(time + eighthSeconds, volume, drumKit.hat.openLength));
  }
  if (isLoud) {
    const { early, late } = drumKit.ghostHat;
    sounds.push(hat(time + sixteenthSeconds, early, drumKit.hat.length));
    sounds.push(hat(time + eighthSeconds + sixteenthSeconds, late, drumKit.hat.length));
  }
  return sounds;
}

/** All the sounds of a theme, times in seconds from its start. */
export function composeTheme(theme: Theme): Sound[] {
  const sounds: Sound[] = [];
  let firstBar = 0;
  for (const { style, bars } of arrangement) {
    const sectionStart = firstBar * barSeconds;
    const chords = chordsOf(theme, style).split(' ').map(parseChord);
    sounds.push(...melodyOf(theme, style, sectionStart));
    if (style !== SectionStyle.Intro && style !== SectionStyle.Quiet) {
      sounds.push(noise(Bus.Snare, sectionStart, 'highpass', drumKit.crash, drumKit.crash.volume));
    }
    for (let sectionBar = 0; sectionBar < bars; sectionBar++) {
      const barStart = sectionStart + sectionBar * barSeconds;
      for (let half = 0; half < 2; half++) {
        // A section longer than its chords goes round them again.
        const chord = chords[(sectionBar * 2 + half) % chords.length];
        const time = barStart + half * halfBarSeconds;
        sounds.push(...pad(chord, time, style, sectionBar));
        sounds.push(...bass(chord, time, style));
        sounds.push(...arpeggio(chord, time, style, sectionBar));
      }
      for (let beat = 0; beat < beatsPerBar; beat++) {
        const time = barStart + beat * beatSeconds;
        sounds.push(...beatDrums(time, beat, style, sectionBar >= bars / 2));
      }
      if (sectionBar === bars - 1) {
        const isBreak = style === SectionStyle.Break;
        const pattern = isBreak ? drumKit.roll : drumKit.fill;
        const volume = isBreak ? drumKit.rollVolume : drumKit.fillVolume;
        sounds.push(...snarePattern(pattern, barStart, volume));
      }
    }
    firstBar += bars;
  }
  return sounds;
}
