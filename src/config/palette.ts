// The game's palette: assets/palettes/apollo.gpl, which the artist draws with in LibreSprite. Every
// color the game draws comes from it. Its colors are named after their ramp and their step on it,
// dark to light: `green0`…`green5`.

import source from '../../assets/palettes/apollo.gpl?raw';
import { parseGimpPalette } from '../utils/color.js';

export const ramps = ['blue', 'green', 'brown', 'orange', 'red', 'purple', 'gray'] as const;
export type Ramp = (typeof ramps)[number];

/** Each ramp's colors, dark to light, as '#rrggbb': `palette.green[3]`. */
export const palette = parseGimpPalette(source) as Record<Ramp, string[]>;
