// Palettes of the players and the umpire: a base color with its light and shaded tones.

import { palette } from './palette.js';

export type CharacterPalette = {
  hair: string;
  hairLight: string;
  skin: string;
  skinShade: string;
  shirt: string;
  shirtLight: string;
  shirtShade: string;
  shorts: string;
  shortsShade: string;
  shoes: string;
  shoesShade: string;
  socks: string;
  /** Headband color; null — no headband. */
  headband: string | null;
  racketStrings: string;
};

const nearTeam = {
  shorts: palette.blue[1],
  shortsShade: palette.blue[0],
  shoes: palette.gray[9],
  shoesShade: palette.gray[7],
  socks: palette.gray[9],
  racketStrings: palette.orange[5],
};
const farTeam = {
  shorts: palette.gray[3],
  shortsShade: palette.gray[2],
  shoes: palette.gray[3],
  shoesShade: palette.gray[1],
  socks: palette.gray[9],
  racketStrings: palette.green[4],
};

/** Ready palettes: [team][index in pair]. */
export const playerPalettes: CharacterPalette[][] = [
  [
    {
      ...nearTeam,
      hair: palette.orange[0],
      hairLight: palette.brown[1],
      skin: palette.orange[5],
      skinShade: palette.brown[3],
      shirt: palette.blue[3],
      shirtLight: palette.blue[4],
      shirtShade: palette.blue[2],
      headband: null,
    },
    {
      ...nearTeam,
      hair: palette.orange[5],
      hairLight: palette.brown[5],
      skin: palette.brown[3],
      skinShade: palette.brown[2],
      shirt: palette.blue[3],
      shirtLight: palette.blue[4],
      shirtShade: palette.blue[2],
      headband: palette.orange[5],
    },
  ],
  [
    {
      ...farTeam,
      hair: palette.gray[2],
      hairLight: palette.gray[4],
      skin: palette.brown[4],
      skinShade: palette.orange[3],
      shirt: palette.red[4],
      shirtLight: palette.red[5],
      shirtShade: palette.red[3],
      headband: palette.gray[9],
    },
    {
      ...farTeam,
      hair: palette.orange[2],
      hairLight: palette.red[4],
      skin: palette.brown[5],
      skinShade: palette.brown[3],
      shirt: palette.red[5],
      shirtLight: palette.brown[4],
      shirtShade: palette.red[3],
      headband: null,
    },
  ],
];

/**
 * A player's own looks, drawn anew each match: the chances of what they wear, how stocky they
 * are (times the usual), and the light and shaded tones of their skin and hair, mixed this much
 * with white or black.
 */
export const playerLooks = {
  cap: 0.25,
  headband: 0.35,
  beard: 0.25,
  glasses: 0.2,
  girth: { min: 0.9, max: 1.15 },
  tones: { light: 0.3, shade: 0.2 },
};

/** The umpire: a navy shirt, dark trousers. */
export const umpirePalette: CharacterPalette = {
  hair: palette.brown[0],
  hairLight: palette.gray[4],
  skin: palette.orange[5],
  skinShade: palette.brown[3],
  shirt: palette.blue[1],
  shirtLight: palette.blue[2],
  shirtShade: palette.blue[0],
  shorts: palette.gray[3],
  shortsShade: palette.gray[2],
  shoes: palette.gray[3],
  shoesShade: palette.gray[1],
  socks: palette.gray[3],
  headband: null,
  racketStrings: palette.gray[9],
};

/** How much of the outline's color is in a sprite's outline, on the side of the light and on the other. */
export const outlineShare = { lit: 0.55, shaded: 0.78 };
/** The edge of a body facing the light: this much warm light on it. */
export const rim = { light: palette.gray[9], share: 0.28 };

/** The bots' shirts and shorts, one per kit (`kitCount`); no blue, which is the players' team. */
export const kitColors = [
  palette.red[4],
  palette.red[5],
  palette.orange[5],
  palette.green[4],
  palette.green[3],
  palette.blue[4],
  palette.purple[4],
  palette.purple[4],
  palette.purple[5],
  palette.gray[9],
  palette.gray[6],
  palette.brown[2],
];

/** How far the kit's tones go to white and black; `panel` is the scoreboard's background. */
export const kitTones = { light: 0.3, shade: 0.3, panel: 0.45 };
