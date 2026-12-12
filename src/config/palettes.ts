// Palettes of the players and the umpire: a base color with its light and shaded tones.

import { palette } from './palette.js';

export type CharacterPalette = {
  hair: string;
  hairLight: string;
  skin: string;
  skinShade: string;
  /** The skin where the light falls straight on it. */
  skinLight: string;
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
  shoes: palette.blue[4],
  shoesShade: palette.blue[2],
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
      skin: palette.brown[4],
      skinShade: palette.brown[3],
      skinLight: palette.brown[5],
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
      skinLight: palette.brown[4],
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
      skinLight: palette.brown[5],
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
      skinLight: palette.brown[5],
      shirt: palette.red[5],
      shirtLight: palette.brown[4],
      shirtShade: palette.red[3],
      headband: null,
    },
  ],
];

/**
 * A player's own looks, drawn anew each match: the chances of what they wear and how stocky they
 * are (times the usual).
 */
export const playerLooks = {
  cap: 0.25,
  headband: 0.35,
  beard: 0.25,
  glasses: 0.2,
  girth: { min: 0.9, max: 1.15 },
};

/** The umpire: a navy shirt, dark trousers. */
export const umpirePalette: CharacterPalette = {
  hair: palette.brown[0],
  hairLight: palette.gray[4],
  skin: palette.brown[4],
  skinShade: palette.brown[3],
  skinLight: palette.brown[5],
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

/**
 * A sprite's edges by the color of the body there: its edge facing the light (`rim`), and the
 * outline beside it, on the side of the light (`lit`) and on the other (`shaded`).
 */
export const spriteEdges: Readonly<Record<string, { rim: string; lit: string; shaded: string }>> = {
  [palette.blue[0]]: { rim: palette.blue[2], lit: palette.gray[2], shaded: palette.red[0] },
  [palette.blue[1]]: { rim: palette.gray[5], lit: palette.purple[0], shaded: palette.purple[0] },
  [palette.blue[2]]: { rim: palette.blue[3], lit: palette.blue[1], shaded: palette.purple[0] },
  [palette.blue[3]]: { rim: palette.blue[4], lit: palette.gray[4], shaded: palette.gray[3] },
  [palette.blue[4]]: { rim: palette.blue[5], lit: palette.gray[5], shaded: palette.blue[1] },
  [palette.blue[5]]: { rim: palette.blue[5], lit: palette.gray[5], shaded: palette.gray[4] },
  [palette.green[0]]: { rim: palette.gray[5], lit: palette.gray[2], shaded: palette.red[0] },
  [palette.green[1]]: { rim: palette.gray[5], lit: palette.green[0], shaded: palette.gray[3] },
  [palette.green[2]]: { rim: palette.green[3], lit: palette.gray[4], shaded: palette.gray[3] },
  [palette.green[3]]: { rim: palette.green[4], lit: palette.green[1], shaded: palette.green[0] },
  [palette.green[4]]: { rim: palette.green[5], lit: palette.gray[5], shaded: palette.brown[0] },
  [palette.green[5]]: { rim: palette.brown[5], lit: palette.gray[5], shaded: palette.gray[4] },
  [palette.brown[0]]: { rim: palette.gray[5], lit: palette.orange[0], shaded: palette.orange[0] },
  [palette.brown[1]]: { rim: palette.brown[2], lit: palette.brown[0], shaded: palette.orange[0] },
  [palette.brown[2]]: { rim: palette.brown[3], lit: palette.brown[1], shaded: palette.brown[0] },
  [palette.brown[3]]: { rim: palette.brown[4], lit: palette.brown[1], shaded: palette.brown[0] },
  [palette.brown[4]]: { rim: palette.brown[4], lit: palette.brown[1], shaded: palette.brown[0] },
  [palette.brown[5]]: { rim: palette.brown[5], lit: palette.gray[5], shaded: palette.gray[4] },
  [palette.orange[0]]: { rim: palette.brown[1], lit: palette.orange[0], shaded: palette.red[0] },
  [palette.orange[1]]: { rim: palette.orange[2], lit: palette.red[1], shaded: palette.orange[0] },
  [palette.orange[2]]: { rim: palette.brown[2], lit: palette.brown[0], shaded: palette.red[1] },
  [palette.orange[3]]: { rim: palette.brown[3], lit: palette.brown[1], shaded: palette.brown[0] },
  [palette.orange[4]]: { rim: palette.orange[5], lit: palette.orange[2], shaded: palette.brown[0] },
  [palette.orange[5]]: { rim: palette.brown[5], lit: palette.orange[2], shaded: palette.brown[0] },
  [palette.red[0]]: { rim: palette.brown[1], lit: palette.red[0], shaded: palette.red[0] },
  [palette.red[1]]: { rim: palette.brown[1], lit: palette.orange[0], shaded: palette.red[0] },
  [palette.red[2]]: { rim: palette.brown[1], lit: palette.red[1], shaded: palette.orange[0] },
  [palette.red[3]]: { rim: palette.red[4], lit: palette.orange[1], shaded: palette.red[1] },
  [palette.red[4]]: { rim: palette.brown[3], lit: palette.red[2], shaded: palette.brown[0] },
  [palette.red[5]]: { rim: palette.orange[4], lit: palette.brown[1], shaded: palette.brown[0] },
  [palette.purple[0]]: { rim: palette.blue[2], lit: palette.red[0], shaded: palette.red[0] },
  [palette.purple[1]]: { rim: palette.gray[5], lit: palette.red[1], shaded: palette.purple[0] },
  [palette.purple[2]]: { rim: palette.purple[4], lit: palette.purple[1], shaded: palette.red[1] },
  [palette.purple[3]]: { rim: palette.purple[4], lit: palette.purple[1], shaded: palette.red[1] },
  [palette.purple[4]]: {
    rim: palette.purple[5],
    lit: palette.purple[2],
    shaded: palette.purple[1],
  },
  [palette.purple[5]]: { rim: palette.purple[5], lit: palette.purple[2], shaded: palette.brown[0] },
  [palette.gray[0]]: { rim: palette.gray[4], lit: palette.gray[1], shaded: palette.red[0] },
  [palette.gray[1]]: { rim: palette.gray[4], lit: palette.red[0], shaded: palette.red[0] },
  [palette.gray[2]]: { rim: palette.gray[4], lit: palette.gray[2], shaded: palette.red[0] },
  [palette.gray[3]]: { rim: palette.gray[5], lit: palette.gray[3], shaded: palette.red[0] },
  [palette.gray[4]]: { rim: palette.gray[5], lit: palette.gray[3], shaded: palette.orange[0] },
  [palette.gray[5]]: { rim: palette.gray[6], lit: palette.gray[4], shaded: palette.gray[3] },
  [palette.gray[6]]: { rim: palette.gray[7], lit: palette.gray[4], shaded: palette.brown[0] },
  [palette.gray[7]]: { rim: palette.gray[8], lit: palette.gray[5], shaded: palette.gray[4] },
  [palette.gray[8]]: { rim: palette.gray[8], lit: palette.gray[5], shaded: palette.gray[4] },
  [palette.gray[9]]: { rim: palette.gray[9], lit: palette.gray[5], shaded: palette.gray[4] },
};

/**
 * The bots' shirts and shorts, one per kit (`kitCount`), with their light and shaded tones;
 * `panel` is the scoreboard's background. No blue, which is the players' team.
 */
export const kitColors = [
  {
    color: palette.red[4],
    light: palette.brown[3],
    shade: palette.orange[2],
    panel: palette.red[2],
  },
  {
    color: palette.red[5],
    light: palette.brown[4],
    shade: palette.brown[2],
    panel: palette.orange[2],
  },
  {
    color: palette.orange[5],
    light: palette.brown[5],
    shade: palette.brown[2],
    panel: palette.brown[2],
  },
  {
    color: palette.green[4],
    light: palette.green[5],
    shade: palette.green[3],
    panel: palette.green[2],
  },
  {
    color: palette.green[3],
    light: palette.green[4],
    shade: palette.green[2],
    panel: palette.green[1],
  },
  {
    color: palette.blue[4],
    light: palette.blue[5],
    shade: palette.blue[3],
    panel: palette.gray[5],
  },
  {
    color: palette.purple[4],
    light: palette.purple[5],
    shade: palette.purple[2],
    panel: palette.purple[2],
  },
  {
    color: palette.purple[4],
    light: palette.purple[5],
    shade: palette.purple[2],
    panel: palette.purple[2],
  },
  {
    color: palette.purple[5],
    light: palette.purple[5],
    shade: palette.purple[3],
    panel: palette.brown[1],
  },
  {
    color: palette.gray[9],
    light: palette.gray[9],
    shade: palette.gray[7],
    panel: palette.gray[6],
  },
  {
    color: palette.gray[6],
    light: palette.gray[7],
    shade: palette.gray[5],
    panel: palette.gray[4],
  },
  {
    color: palette.brown[2],
    light: palette.brown[3],
    shade: palette.brown[1],
    panel: palette.brown[1],
  },
];
