import { describe, expect, it } from 'vitest';
import { MusicName, themes } from '../config/music.js';
import { barCount, barSeconds, composeTheme, parseChord, parseMelody } from './score.js';

const sixteenthsOf = (lines: string[]) =>
  parseMelody(lines).reduce((sum, note) => sum + note.sixteenths, 0);

describe('the notation', () => {
  it('reads notes and rests', () => {
    expect(parseMelody(['A4:2 -:1', 'Bb3:4'])).toEqual([
      { pitch: 69, sixteenths: 2 },
      { pitch: null, sixteenths: 1 },
      { pitch: 58, sixteenths: 4 },
    ]);
  });

  it('reads major and minor chords', () => {
    expect(parseChord('A')).toEqual([45, 49, 52]);
    expect(parseChord('Dm')).toEqual([50, 53, 57]);
    expect(parseChord('F')).toEqual([41, 45, 48]);
  });

  it('rejects an unknown note', () => {
    expect(() => parseMelody(['H4:1'])).toThrow('unknown note');
  });
});

describe.each(Object.values(MusicName))('the %s theme', (name) => {
  const theme = themes[name];

  it('has melodies that fill their sections', () => {
    expect(sixteenthsOf(theme.melody)).toBe(8 * 16);
    expect(sixteenthsOf(theme.breakMelody)).toBe(4 * 16);
    if (theme.descant.length > 0) {
      expect(sixteenthsOf(theme.descant)).toBe(8 * 16);
    }
  });

  it('has two chords for every bar of a section', () => {
    expect(theme.introChords.split(' ')).toHaveLength(8);
    expect(theme.themeChords.split(' ')).toHaveLength(16);
    expect(theme.breakChords.split(' ')).toHaveLength(8);
  });

  it('is a minute of sounds', () => {
    const times = composeTheme(theme).map((sound) => sound.time);
    expect(barCount * barSeconds).toBe(60);
    expect(Math.min(...times)).toBe(0);
    expect(Math.max(...times)).toBeLessThan(60);
  });
});
