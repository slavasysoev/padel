import { arenaChoices } from '../../config/arenas.js';
import { difficulties } from '../../config/bots.js';
import { colors, rampShade } from '../../config/render.js';
import { setLengths } from '../../config/rules.js';
import { trainingChapters } from '../../config/training.js';
import { drawingContext } from '../../gfx/canvas.js';
import { Align, drawText, textWidth } from '../../gfx/font.js';
import { drawPanel } from '../../gfx/primitives.js';
import { lockToPalette } from '../../gfx/paletteLock.js';
import { activeMenuItems, type MenuItem } from '../../game/match/menu.js';
import { matchState, menuState, trainingState } from '../../game/state.js';
import { blinkFrame } from '../../utils/math.js';
import { menuLayout, middleX } from './layout.js';
import { drawLoadoutMenu } from './loadoutMenu.js';

const cursorBlinkFps = 3;

const help = [
  'ARROWS - MOVE',
  'Z - DRIVE, X - SLICE, C - LOB',
  'LEFT/RIGHT WHEN HITTING - DIRECTION',
  'Z: UP - HIGHER ARC, DOWN - FLATTER',
  'C: DOWN - OFF OWN GLASS, UP - SLICED',
  'HIGH BALL: Z - SMASH, X - BANDEJA',
  'HIGH: Z+UP - RULO, X+DOWN - VIBORA',
  'HIGH AT THE NET: Z+DOWN - POR 4',
  'X+DOWN - CHIQUITA, NEAR NET DEJADA',
  'HOLD KEY - POWER, GREEN - IN',
  'SERVE: Z - FLAT, X - SLICE, C - KICK',
  '123 - SKILLS, F - MIA/TUYA',
  'P - PAUSE, M - MUSIC, ESC - MENU',
];

function menuLabel(item: MenuItem): string {
  if (item.kind === 'mode' || item.kind === 'continue') {
    return item.label;
  }
  if (item.kind === 'training') {
    return `TRAINING: ${trainingChapters[trainingState.chapterIndex].title}`;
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
  lockToPalette(drawingContext, rampShade.menu);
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
    const hasChoice = isSetting || item.kind === 'training';
    const y =
      menuLayout.itemsY +
      index * menuLayout.itemStep +
      (settingsStarted ? menuLayout.settingsGap : 0);
    const isSelected = index === menuState.selectedIndex;
    let label = menuLabel(item);
    if (isSelected && hasChoice) {
      label = '< ' + label + ' >';
    }
    drawText(label, middleX, y, isSelected ? colors.accent : colors.text, 1, Align.Center);
    if (isSelected && !hasChoice) {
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
    const y = menuLayout.helpY + index * menuLayout.helpStep;
    drawText(line, middleX, y, colors.textDim, 1, Align.Center);
  });
}
