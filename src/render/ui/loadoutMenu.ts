// Choosing the abilities before a match: a row of icons for each kind, one picked in each.
import { abilityCooldown, abilityCost } from '../../config/abilities.js';
import { colors, rampShade } from '../../config/render.js';
import { drawingContext } from '../../gfx/canvas.js';
import { Align, drawText } from '../../gfx/font.js';
import { drawPanel } from '../../gfx/primitives.js';
import { lockToPalette } from '../../gfx/paletteLock.js';
import { abilityChoices, abilityKinds } from '../../game/abilities/loadout.js';
import { isDoubles, type LoadoutPick } from '../../game/match/menu.js';
import { menuState } from '../../game/state.js';
import type { AbilityKind } from '../../game/types.js';
import { abilityDescriptions, abilityNames, drawAbilitySlot } from './abilityLook.js';
import { loadoutLayout, middleX } from './layout.js';

export function drawLoadoutMenu({ mode, kindIndex }: LoadoutPick): void {
  const layout = loadoutLayout;
  lockToPalette(drawingContext, rampShade.menu);
  drawText(
    'CHOOSE YOUR SKILLS',
    middleX,
    layout.titleY,
    colors.accent,
    layout.titleScale,
    Align.Center,
  );
  drawText('ONE OF EACH KIND', middleX, layout.subtitleY, colors.textSoft, 1, Align.Center);

  abilityKinds.forEach((kind, index) => {
    drawKindRow(kind, layout.rowsY + index * layout.rowStep, index === kindIndex);
  });

  function drawKindRow(kind: AbilityKind, y: number, isCurrent: boolean): void {
    const picked = menuState.loadout[kind];
    const x = middleX - layout.width / 2;
    const format = isDoubles(mode) ? 'doubles' : 'singles';
    const border = isCurrent ? colors.accent : colors.scoreBorder;
    drawPanel(x, y, layout.width, layout.rowHeight, colors.panelBackground, border);
    const textX = x + layout.padding;
    const kindColor = isCurrent ? colors.accent : colors.textSoft;
    drawText(kind, textX, y + layout.kindY, kindColor);
    drawText(abilityNames[picked], textX, y + layout.nameY, colors.white);
    abilityChoices(kind, isDoubles(mode)).forEach((ability, index) => {
      const isPicked = ability === picked;
      const slotX = x + layout.slotsX + index * layout.slotStep;
      const slotBorder = isPicked ? colors.accent : colors.scoreBorder;
      drawAbilitySlot(ability, slotX, y + layout.slotsY, slotBorder, !isPicked);
    });
    drawText(abilityDescriptions[picked], textX, y + layout.descriptionY, colors.text);
    drawText(
      `MANA ${abilityCost[format][picked]}, ${abilityCooldown[format][picked]} SEC`,
      x + layout.width - layout.padding,
      y + layout.descriptionY,
      colors.textSoft,
      1,
      Align.Right,
    );
  }

  drawText('ARROWS - CHOOSE', middleX, layout.hintY, colors.textSoft, 1, Align.Center);
  drawText(
    'SPACE/ENTER - READY, ESC - BACK',
    middleX,
    layout.hintY + layout.hintStep,
    colors.textSoft,
    1,
    Align.Center,
  );
}
