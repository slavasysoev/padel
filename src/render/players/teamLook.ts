// The teams' colors and each player's looks: your team keeps its kit, the bots wear the match's.

import {
  type CharacterPalette,
  kitColors,
  kitTones,
  playerLooks,
  playerPalettes,
} from '../../config/palettes.js';
import { colors } from '../../config/render.js';
import { partnerOf } from '../../game/players/players.js';
import { matchState } from '../../game/state.js';
import { type Player, Team } from '../../game/types.js';
import {
  type Appearance,
  HairStyle,
  HatStyle,
  playerAppearance,
} from '../../gfx/character/types.js';
import { mixColors } from '../../utils/color.js';
import { linearInterpolation } from '../../utils/math.js';
import { pickByChance, randomPick } from '../../utils/random.js';

export function teamColor(team: Team): string {
  return team === Team.First ? colors.playerTeam : kitColors[matchState.opponents.shirt];
}

export function teamDarkColor(team: Team): string {
  if (team === Team.First) {
    return colors.playerTeamDark;
  }
  return mixColors(kitColors[matchState.opponents.shirt], colors.black, kitTones.panel);
}

/** How a player looks this match. */
export type PlayerLook = { palette: CharacterPalette; appearance: Appearance };

// The players are new each match, and so are their looks.
const looks = new WeakMap<Player, PlayerLook>();

export function playerLookOf(player: Player): PlayerLook {
  let look = looks.get(player);
  if (!look) {
    look = makeLook(player);
    looks.set(player, look);
  }
  return look;
}

const Headgear = { Cap: 'cap', Headband: 'headband' } as const;

/** The team's kit on a body of the player's own; the partners never share a hairstyle. */
function makeLook(player: Player): PlayerLook {
  const partner = partnerOf(player);
  const partnerHair = partner && looks.get(partner)?.appearance.hairStyle;
  const headgear = pickByChance(
    [
      [Headgear.Cap, playerLooks.cap],
      [Headgear.Headband, playerLooks.headband],
    ],
    null,
  );
  const base = playerPalettes[player.team][player.indexInTeam];
  const skin = randomPick(colors.crowdSkin);
  const hair = randomPick(colors.crowdHair);
  const { light, shade } = playerLooks.tones;
  const palette = {
    ...(player.team === Team.First ? base : inKit(base)),
    skin,
    skinShade: mixColors(skin, colors.black, shade),
    hair,
    hairLight: mixColors(hair, colors.white, light),
    headband: headgear === Headgear.Headband ? randomPick(colors.crowdHats) : null,
  };
  const { min, max } = playerLooks.girth;
  const hat =
    headgear === Headgear.Cap ? { style: HatStyle.Cap, color: randomPick(colors.crowdHats) } : null;
  const hairStyle = randomPick(Object.values(HairStyle).filter((style) => style !== partnerHair));
  // Long hair shows under the chin: with a beard the two make one blot.
  const isBeardSeen = hairStyle === HairStyle.Short || hairStyle === HairStyle.Bald;
  const appearance = {
    ...playerAppearance,
    girth: linearInterpolation(min, max, Math.random()),
    hairStyle,
    hat,
    hasBeard: isBeardSeen && Math.random() < playerLooks.beard,
    hasGlasses: Math.random() < playerLooks.glasses,
  };
  return { palette, appearance };
}

function inKit(palette: CharacterPalette): CharacterPalette {
  const shirt = kitColors[matchState.opponents.shirt];
  const shorts = kitColors[matchState.opponents.shorts];
  return {
    ...palette,
    shirt,
    shirtLight: mixColors(shirt, colors.white, kitTones.light),
    shirtShade: mixColors(shirt, colors.black, kitTones.shade),
    shorts,
    shortsShade: mixColors(shorts, colors.black, kitTones.shade),
  };
}
