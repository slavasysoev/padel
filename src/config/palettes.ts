// Player sprite palettes. Keys match the letters in gfx/sprites.ts:
// h — hair, s — skin, k — eyes, t/d — shirt/shorts, w — sneakers,
// b — socks, o — racket frame, y — strings, g — grip.

/** Per-team palettes: [team][index in pair]. */
const teamPalettes = [
  [
    { h: '#3a2414', s: '#f0c090', t: '#3d7be0', d: '#24509c', w: '#f2f2f2' },
    { h: '#e8c050', s: '#c88a58', t: '#58a0f0', d: '#2f64b4', w: '#f2f2f2' },
  ],
  [
    { h: '#1a1a1a', s: '#e8b080', t: '#e0483d', d: '#9c2a24', w: '#2a2a2a' },
    { h: '#8a3a1a', s: '#f4c8a0', t: '#f07040', d: '#b04020', w: '#2a2a2a' },
  ],
];
const racketStrings = ['#f2c230', '#40d0a0'];
const commonPalette = { k: '#1a1a1a', b: '#f8f8f8', o: '#202020', g: '#d8d8d8' };

/** Ready palettes: [team][index in pair]. */
export const playerPalettes: Record<string, string>[][] = teamPalettes.map((pair, team) =>
  pair.map((palette) => ({ ...palette, ...commonPalette, y: racketStrings[team] })),
);
