// How the abilities are shown on the skill bar, in the menu and in the results.
import abilitiesUrl from '../../../assets/abilities.ase?url';
import { colors } from '../../config/render.js';
import {
  alphaByte,
  contextOf,
  createCanvas,
  drawingContext,
  pixelBytes,
  pixelsOf,
  putPixels,
} from '../../gfx/canvas.js';
import { aseLayers } from '../../gfx/pictures.js';
import { drawPanel } from '../../gfx/primitives.js';
import { Ability } from '../../game/types.js';
import { brightnessOf, channelsOf, hexOf } from '../../utils/color.js';
import { skillSlot } from './layout.js';

export const abilityNames: Record<Ability, string> = {
  [Ability.PowerShot]: 'POWER SHOT',
  [Ability.Stomp]: 'STOMP',
  [Ability.CurveShot]: 'CURVE SHOT',
  [Ability.HeavyShot]: 'HEAVY SHOT',
  [Ability.FireBall]: 'FIRE BALL',
  [Ability.Decoy]: 'DECOY',
  [Ability.Freeze]: 'FREEZE',
  [Ability.ManaDrain]: 'MANA DRAIN',
  [Ability.TimeSlow]: 'TIME SLOW',
  [Ability.Dash]: 'DASH',
  [Ability.Shield]: 'SHIELD',
  [Ability.LongArms]: 'LONG ARMS',
  [Ability.Anthem]: 'ANTHEM',
  [Ability.Berserk]: 'BERSERK',
  [Ability.Bubble]: 'BUBBLE',
  [Ability.SecondWind]: 'SECOND WIND',
  [Ability.Silence]: 'SILENCE',
  [Ability.Gust]: 'GUST',
};

export const abilityDescriptions: Record<Ability, string> = {
  [Ability.PowerShot]: 'NEXT HIT: MUCH FASTER AND HARD TO RETURN',
  [Ability.Stomp]: 'STUNS THE OPPONENTS, BREAKS THEIR SHIELD',
  [Ability.CurveShot]: 'NEXT HIT: KICKS ASIDE OFF THE BOUNCE',
  [Ability.HeavyShot]: 'NEXT HIT: DROPS SHORT AND HARDLY BOUNCES',
  [Ability.FireBall]: 'NEXT HIT: WHOEVER RETURNS IT GOES WILD',
  [Ability.Decoy]: 'NEXT HIT: A FAKE BALL FLIES ALONG',
  [Ability.Freeze]: 'SLOWS THE OPPONENTS DOWN',
  [Ability.ManaDrain]: "TAKES THE OPPONENTS' MANA",
  [Ability.TimeSlow]: 'SLOWS EVERYTHING DOWN BUT YOU',
  [Ability.Dash]: 'SHOOTS YOU TOWARD THE BALL',
  [Ability.Shield]: 'SAVES A BALL YOU WOULD MISS',
  [Ability.LongArms]: 'LETS YOU REACH MUCH FARTHER',
  [Ability.Anthem]: "REFILLS YOUR PARTNER'S MANA AND SKILLS",
  [Ability.Berserk]: 'EVERY HIT IS FAST, MORE AND MORE SO',
  [Ability.Bubble]: 'THE BALL SLOWS DOWN UNTIL IT IS HIT',
  [Ability.SecondWind]: 'FRESH LEGS: YOU RUN FASTER FOR A WHILE',
  [Ability.Silence]: "HOLDS BACK ALL THE OPPONENTS' SKILLS",
  [Ability.Gust]: 'BLOWS THE OPPONENTS AWAY FROM THE BALL',
};

/** The icons, drawn by the artist in assets/abilities.ase: a sheet of them, a row for each kind. */
const iconSheet = aseLayers(abilitiesUrl)('abilityIcons');
/** An icon's size and the step from one cell of the sheet to the next, pixels. */
const iconSize = 20;
const iconStep = 22;
/** Each icon's cell in the sheet. */
const iconCells: Record<Ability, { column: number; row: number }> = {
  [Ability.PowerShot]: { column: 0, row: 0 },
  [Ability.CurveShot]: { column: 1, row: 0 },
  [Ability.HeavyShot]: { column: 2, row: 0 },
  [Ability.FireBall]: { column: 3, row: 0 },
  [Ability.Decoy]: { column: 4, row: 0 },
  [Ability.Berserk]: { column: 5, row: 0 },
  [Ability.Shield]: { column: 0, row: 1 },
  [Ability.LongArms]: { column: 1, row: 1 },
  [Ability.Dash]: { column: 2, row: 1 },
  [Ability.TimeSlow]: { column: 3, row: 1 },
  [Ability.Bubble]: { column: 4, row: 1 },
  [Ability.SecondWind]: { column: 5, row: 1 },
  [Ability.Stomp]: { column: 0, row: 2 },
  [Ability.Freeze]: { column: 1, row: 2 },
  [Ability.ManaDrain]: { column: 2, row: 2 },
  [Ability.Silence]: { column: 3, row: 2 },
  [Ability.Gust]: { column: 4, row: 2 },
  [Ability.Anthem]: { column: 5, row: 2 },
};
/** Each icon cut from the sheet, and in the dim colors: made the first time it is drawn, loaded. */
const icons = new Map<Ability, { bright: HTMLCanvasElement; dim: HTMLCanvasElement }>();

function iconsOf(ability: Ability): { bright: HTMLCanvasElement; dim: HTMLCanvasElement } {
  let found = icons.get(ability);
  if (!found) {
    const { column, row } = iconCells[ability];
    const bright = createCanvas(iconSize, iconSize);
    contextOf(bright).drawImage(
      iconSheet,
      column * iconStep,
      row * iconStep,
      iconSize,
      iconSize,
      0,
      0,
      iconSize,
      iconSize,
    );
    found = { bright, dim: dimmedOf(bright) };
    icons.set(ability, found);
  }
  return found;
}

/** The dim color of the icon's color `rank` of `count`, brightest first. */
function dimColorOf(rank: number, count: number): string {
  const [lightest, middle, darkest] = colors.abilityIconDim;
  if (rank === 0) {
    return lightest;
  }
  if (rank === count - 1) {
    return darkest;
  }
  return middle;
}

/** The icon in the dim colors: its brightest color in the lightest, its darkest in the darkest. */
function dimmedOf(icon: HTMLCanvasElement): HTMLCanvasElement {
  const pixels = new ImageData(new Uint8ClampedArray(pixelsOf(icon).data), icon.width);
  const { data } = pixels;
  const colorAt = (at: number): string => hexOf([...data.subarray(at, at + alphaByte)]);
  const drawn: number[] = [];
  for (let at = 0; at < data.length; at += pixelBytes) {
    if (data[at + alphaByte] > 0) {
      drawn.push(at);
    }
  }
  const brightestFirst = [...new Set(drawn.map(colorAt))].sort(
    (first, second) => brightnessOf(second) - brightnessOf(first),
  );
  for (const at of drawn) {
    const rank = brightestFirst.indexOf(colorAt(at));
    data.set(channelsOf(dimColorOf(rank, brightestFirst.length)), at);
  }
  const dimmed = createCanvas(icon.width, icon.height);
  putPixels(dimmed, pixels);
  return dimmed;
}

/** The ability's icon in a framed slot; a dim one is gray. */
export function drawAbilitySlot(
  ability: Ability,
  x: number,
  y: number,
  border: string,
  isDim: boolean,
): void {
  drawPanel(x, y, skillSlot.size, skillSlot.size, colors.scoreBackground, border);
  const { bright, dim } = iconsOf(ability);
  drawingContext.drawImage(
    isDim ? dim : bright,
    x + skillSlot.iconPadding,
    y + skillSlot.iconPadding,
  );
}
