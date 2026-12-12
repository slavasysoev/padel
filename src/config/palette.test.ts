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

/** The sources but the one making see-through paints, which mixes a color with what is under it. */
const seenThroughElsewhere = Object.entries(sources).filter(
  ([file]) => !file.endsWith('/gfx/dither.ts'),
);

describe('the code', () => {
  it('takes its colors from the palette, not from literals', () => {
    const literal = /'#[0-9a-f]{3,8}'|'rgba?\(|`rgba?\(\$/i;
    // The light's tints darken the scene by their brightness, white leaving it as is: they are no
    // colors drawn. The glass is tinted blue past the palette, its colors marked so.
    const tint = /\btint: '#|const white = '#ffffff'|\/\/ glass$/;
    const withLiterals = seenThroughElsewhere.flatMap(([file, source]) =>
      source
        .split('\n')
        .filter((line) => literal.test(line) && !tint.test(line))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(withLiterals).toEqual([]);
  });

  it('mixes colors only by seeing them through', () => {
    // A pixel seen through another, or added to it, or filtered, is a color the palette has not:
    // only a see-through paint may make one.
    const mixing =
      /globalAlpha|withAlpha\(|mixColors\(|colorRamp\(|\.filter =|globalCompositeOperation = '(?!source-over'|source-in'|source-atop'|destination-in'|destination-out'|destination-over')/;
    const withMixing = seenThroughElsewhere.flatMap(([file, source]) =>
      source
        .split('\n')
        .filter((line) => mixing.test(line))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(withMixing).toEqual([]);
  });
});
