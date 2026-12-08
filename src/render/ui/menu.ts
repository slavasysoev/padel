import { arenaChoices } from '../../config/arenas.js';
import { difficulties } from '../../config/bots.js';
import { colors } from '../../config/render.js';
import { setLengths } from '../../config/rules.js';
import { Align, drawText, textWidth } from '../../gfx/font.js';
import { drawPanel, fillScreen } from '../../gfx/primitives.js';
import { activeMenuItems, type MenuItem } from '../../game/match/menu.js';
import { matchState, menuState } from '../../game/state.js';
import { blinkFrame } from '../../utils/math.js';
import { menuLayout, middleX } from './layout.js';
import { drawLoadoutMenu } from './loadoutMenu.js';

const cursorBlinkFps = 3;

const help = [
  'PLAYER 1: WASD, SPACE - HIT',
  'LEFT SHIFT - LOB, Q - SLICE',
  'PLAYER 2: ARROWS, ENTER - HIT',
  'RIGHT SHIFT - LOB, RCTRL - SLICE',
  'A SINGLE PLAYER CAN USE BOTH',
  'LEFT/RIGHT WHEN HITTING - DIRECTION',
  'UP - HIGHER ARC, DOWN - FLATTER',
  'LOB+DOWN - OFF OWN GLASS, LOB+UP - DEJADA',
  'HIGH BALL: UP - RULO, SLICE - BANDEJA',
  'HIGH AT THE NET: DOWN - POR 4',
  'SLICE+DOWN - CHIQUITA, HIGH - VIBORA',
  'HOLD HIT - POWER, GREEN - IN',
  'SERVE: SLICE - CUT, UP - KICK',
  '123 / 890 - SKILLS, F / DOT - MIA/TUYA',
  'P - PAUSE, M - MUSIC, ESC - MENU',
];
/** Help line highlighted in a different color. */
const helpHighlightIndex = 4;

function menuLabel(item: MenuItem): string {
  if (item.kind === 'mode' || item.kind === 'continue') {
    return item.label;
  }
  if (item.kind === 'setLength') {
    return `SET: TO ${setLengths[menuState.setLengthIndex]} GAMES`;
  }
  if (item.kind === 'difficulty') {
    return `DIFFICULTY: ${difficulties[menuState.difficultyIndex].name}`;
  }
  return `ARENA: ${(arenaChoices[menuState.arenaIndex] ?? 'random').toUpperCase()}`;
}

export function drawMenu(): void {
  if (menuState.loadoutPick) {
    drawLoadoutMenu(menuState.loadoutPick);
    return;
  }
  fillScreen(colors.menuOverlay);
  drawText('PADEL', middleX, menuLayout.titleY, colors.accent, menuLayout.titleScale, Align.Center);
  drawText('PIXEL TOURNAMENT', middleX, menuLayout.subtitleY, colors.textSoft, 1, Align.Center);

  const items = activeMenuItems();
  drawPanel(
    middleX - menuLayout.panelWidth / 2,
    menuLayout.panelY,
    menuLayout.panelWidth,
    menuLayout.panelPadding + items.length * menuLayout.itemStep + menuLayout.settingsGap,
    colors.panelBackground,
    colors.accent,
  );
  let settingsStarted = false;
  items.forEach((item, index) => {
    const isSetting =
      item.kind === 'setLength' || item.kind === 'difficulty' || item.kind === 'arena';
    if (isSetting) {
      settingsStarted = true;
    }
    const y =
      menuLayout.itemsY +
      index * menuLayout.itemStep +
      (settingsStarted ? menuLayout.settingsGap : 0);
    const isSelected = index === menuState.selectedIndex;
    let label = menuLabel(item);
    if (isSelected && isSetting) {
      label = '< ' + label + ' >';
    }
    drawText(label, middleX, y, isSelected ? colors.accent : colors.text, 1, Align.Center);
    if (isSelected && !isSetting) {
      const blink = blinkFrame(matchState.time, cursorBlinkFps);
      drawText(
        '>',
        middleX - textWidth(label) / 2 - menuLayout.cursorGap + blink,
        y,
        colors.accent,
      );
    }
  });

  drawPanel(
    middleX - menuLayout.helpPanelWidth / 2,
    menuLayout.helpY - menuLayout.helpPadding,
    menuLayout.helpPanelWidth,
    help.length * menuLayout.helpStep + menuLayout.helpPadding,
    colors.panelBackground,
    colors.scoreBorder,
  );
  help.forEach((line, index) => {
    const color = index === helpHighlightIndex ? colors.textSoft : colors.textDim;
    drawText(line, middleX, menuLayout.helpY + index * menuLayout.helpStep, color, 1, Align.Center);
  });
}
