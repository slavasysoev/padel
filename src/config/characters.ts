// The players one can be: one body, ten heads, drawn in assets/players/<size>/heads.ase.
import { HairStyle } from '../gfx/character/types.js';
import { palette } from './palette.js';
import { colors } from './render.js';

const [fair, light, tanned, dark] = colors.crowdSkin;
const [brown, auburn, blond, black, gray, ginger] = colors.crowdHair;

export type Character = {
  id: string;
  hairStyle: HairStyle;
  /** The cap's color; null — none. */
  cap: string | null;
  /** The headband's color; null — none. */
  headband: string | null;
  hasBeard: boolean;
  hasGlasses: boolean;
  skin: { color: string; shade: string; light: string };
  hair: { color: string; light: string };
};

const look = {
  cap: null,
  headband: null,
  hasBeard: false,
  hasGlasses: false,
};

export const characters: readonly Character[] = [
  { ...look, id: 'pablo', hairStyle: HairStyle.Short, skin: tanned, hair: black },
  {
    ...look,
    id: 'lucia',
    hairStyle: HairStyle.Long,
    headband: palette.orange[5],
    skin: fair,
    hair: blond,
  },
  {
    ...look,
    id: 'marta',
    hairStyle: HairStyle.Ponytail,
    cap: palette.gray[9],
    skin: light,
    hair: auburn,
  },
  { ...look, id: 'diego', hairStyle: HairStyle.Bald, hasBeard: true, skin: dark, hair: black },
  {
    ...look,
    id: 'carlos',
    hairStyle: HairStyle.Short,
    hasBeard: true,
    hasGlasses: true,
    skin: light,
    hair: gray,
  },
  {
    ...look,
    id: 'sofia',
    hairStyle: HairStyle.Ponytail,
    headband: palette.red[4],
    skin: tanned,
    hair: brown,
  },
  { ...look, id: 'elena', hairStyle: HairStyle.Long, hasGlasses: true, skin: dark, hair: black },
  {
    ...look,
    id: 'javi',
    hairStyle: HairStyle.Short,
    cap: palette.blue[3],
    skin: fair,
    hair: ginger,
  },
  { ...look, id: 'tomas', hairStyle: HairStyle.Bald, hasGlasses: true, skin: fair, hair: gray },
  {
    ...look,
    id: 'ines',
    hairStyle: HairStyle.Short,
    headband: palette.gray[9],
    skin: light,
    hair: brown,
  },
];
