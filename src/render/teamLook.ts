// The teams' colors: the players keep theirs, the bots wear the kit of the match.

import { kitTones } from '../config/opponents.js';
import { type CharacterPalette, playerPalettes } from '../config/palettes.js';
import { colors } from '../config/render.js';
import { matchState } from '../game/state.js';
import type { Player, Team } from '../game/types.js';
import { mixColors } from '../utils/color.js';

export function teamColor(team: Team): string {
  return team === 0 ? colors.playerTeam : matchState.opponents.shirt;
}

export function teamDarkColor(team: Team): string {
  if (team === 0) {
    return colors.playerTeamDark;
  }
  return mixColors(matchState.opponents.shirt, colors.black, kitTones.panel);
}

function inKit(palette: CharacterPalette): CharacterPalette {
  const { shirt, shorts } = matchState.opponents;
  return {
    ...palette,
    shirt,
    shirtLight: mixColors(shirt, colors.white, kitTones.light),
    shirtShade: mixColors(shirt, colors.black, kitTones.shade),
    shorts,
    shortsShade: mixColors(shorts, colors.black, kitTones.shade),
  };
}

// Sprites are cached per palette object, so the kit's palettes are made once a match.
let dressed: typeof matchState.opponents | null = null;
let kitPalettes: CharacterPalette[] = [];

export function playerPalette(player: Player): CharacterPalette {
  if (player.team === 0) {
    return playerPalettes[0][player.indexInTeam];
  }
  if (dressed !== matchState.opponents) {
    dressed = matchState.opponents;
    kitPalettes = playerPalettes[1].map(inKit);
  }
  return kitPalettes[player.indexInTeam];
}
