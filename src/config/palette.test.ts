import { describe, expect, it } from 'vitest';
import { palette, ramps } from './palette.js';

const sources = import.meta.glob<string>(['../**/*.ts', '!../**/*.test.ts', '!../utils/color.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('the palette file', () => {
  it('has the ramps the code names, each without a missing step', () => {
    expect(Object.keys(palette).sort()).toEqual([...ramps].sort());
    for (const ramp of ramps) {
      expect([...palette[ramp]].every((color) => /^#[0-9a-f]{6}$/.test(color))).toBe(true);
    }
  });
});

describe('the code', () => {
  it('takes its colors from the palette, not from literals', () => {
    const literal = /'#[0-9a-f]{3,8}'|'rgba?\(|`rgba?\(\$/i;
    // The light's tints darken the scene by their brightness, white leaving it as is: they are no
    // colors drawn.
    const tint = /\btint: '#|const white = '#ffffff'/;
    const withLiterals = Object.entries(sources).flatMap(([file, source]) =>
      source
        .split('\n')
        .filter((line) => literal.test(line) && !tint.test(line))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(withLiterals).toEqual([]);
  });
});
