// The teams' colors and each player's looks: your team keeps its kit, the bots wear the match's.

import { characters } from '../../config/characters.js';
import { type CharacterPalette, kitColors, playerPalettes } from '../../config/palettes.js';
import { colors } from '../../config/render.js';
import { matchState } from '../../game/state.js';
import { type Player, Team } from '../../game/types.js';
import type { DrawnLook } from '../../gfx/character/drawnSprite.js';
import { type Appearance, HatStyle, playerAppearance } from '../../gfx/character/types.js';
import { randomPick } from '../../utils/random.js';

export function teamColor(team: Team): string {
  return team === Team.First ? colors.playerTeam : kitColors[matchState.opponents.shirt].color;
}

export function teamDarkColor(team: Team): string {
  if (team === Team.First) {
    return colors.playerTeamDark;
  }
  return kitColors[matchState.opponents.shirt].panel;
}

/** How a player looks this match: drawn from the sheets, and drawn by the code while falling. */
export type PlayerLook = { palette: CharacterPalette; appearance: Appearance; drawn: DrawnLook };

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

/** The team's kit on a character of the player's own: no two players of a match are the same. */
function makeLook(player: Player): PlayerLook {
  const taken = new Set(matchState.players.map((other) => looks.get(other)?.drawn.character));
  const character = randomPick(characters.filter(({ id }) => !taken.has(id)));
  const base = playerPalettes[player.team][player.indexInTeam];
  const palette = {
    ...(player.team === Team.First ? base : inKit(base)),
    skin: character.skin.color,
    skinShade: character.skin.shade,
    skinLight: character.skin.light,
    hair: character.hair.color,
    hairLight: character.hair.light,
    headband: character.headband,
  };
  const appearance = {
    ...playerAppearance,
    hairStyle: character.hairStyle,
    hat: character.cap ? { style: HatStyle.Cap, color: character.cap } : null,
    hasBeard: character.hasBeard,
    hasGlasses: character.hasGlasses,
  };
  return { palette, appearance, drawn: { character: character.id, palette, hat: character.cap } };
}

function inKit(palette: CharacterPalette): CharacterPalette {
  const shirt = kitColors[matchState.opponents.shirt];
  const shorts = kitColors[matchState.opponents.shorts];
  return {
    ...palette,
    shirt: shirt.color,
    shirtLight: shirt.light,
    shirtShade: shirt.shade,
    shorts: shorts.color,
    shortsShade: shorts.shade,
  };
}
