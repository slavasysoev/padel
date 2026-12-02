// Player sprite palettes: a base color with its light and shaded tones.

export type PlayerPalette = {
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
  shorts: '#1f3a74',
  shortsShade: '#142856',
  shoes: '#f4f4f6',
  shoesShade: '#b6bfcc',
  socks: '#ffffff',
  racketStrings: '#f2c230',
};
const farTeam = {
  shorts: '#2a2a32',
  shortsShade: '#18181e',
  shoes: '#2a2a32',
  shoesShade: '#141418',
  socks: '#ffffff',
  racketStrings: '#40d0a0',
};

/** Ready palettes: [team][index in pair]. */
export const playerPalettes: PlayerPalette[][] = [
  [
    {
      ...nearTeam,
      hair: '#3a2414',
      hairLight: '#6a4428',
      skin: '#f0c090',
      skinShade: '#c8946a',
      shirt: '#3d7be0',
      shirtLight: '#78acf4',
      shirtShade: '#2a56a8',
      headband: null,
    },
    {
      ...nearTeam,
      hair: '#e8c050',
      hairLight: '#fae6a0',
      skin: '#c88a58',
      skinShade: '#9c6640',
      shirt: '#4aa0f0',
      shirtLight: '#8ccaf8',
      shirtShade: '#2f6cb4',
      headband: '#f2c230',
    },
  ],
  [
    {
      ...farTeam,
      hair: '#1a1a1a',
      hairLight: '#4a4a52',
      skin: '#e8b080',
      skinShade: '#bc8458',
      shirt: '#e0483d',
      shirtLight: '#f4806e',
      shirtShade: '#9c2a24',
      headband: '#ffffff',
    },
    {
      ...farTeam,
      hair: '#8a3a1a',
      hairLight: '#c0623a',
      skin: '#f4c8a0',
      skinShade: '#c89a74',
      shirt: '#f07a3a',
      shirtLight: '#f8a878',
      shirtShade: '#b04a1e',
      headband: null,
    },
  ],
];
