// The humans' abilities at the bottom of the screen: an icon and a key each, over the mana left.
import { manaSpec } from '../../config/abilities.js';
import { colors, screenWidth } from '../../config/render.js';
import { Align, drawText, glyphHeight, textWidth } from '../../gfx/font.js';
import { drawPanel, drawRectangle } from '../../gfx/primitives.js';
import { cooldownShare, hasManaFor, isAbilityReady } from '../../game/abilities/abilities.js';
import { matchState } from '../../game/state.js';
import { type AbilitySlot, Phase, type Player } from '../../game/types.js';
import { blinkFrame } from '../../utils/math.js';
import { drawAbilitySlot } from './abilityLook.js';
import { skillBarLayout, skillSlot } from './layout.js';

/** In the bottom corners, clear of the court: the first human's left, the second's right. */
export function drawSkillBars(): void {
  if (matchState.phase === Phase.GameOver) {
    return;
  }
  const { width, sideMargin } = skillBarLayout;
  const humans = matchState.players.filter(({ humanNumber }) => humanNumber > 0);
  humans.forEach((player, index) => {
    const x = index === 0 ? sideMargin : screenWidth - sideMargin - width;
    drawSkillBar(player, x);
    if (humans.length > 1) {
      drawText(
        `P${player.humanNumber}`,
        x + width / 2,
        skillBarLayout.y - skillBarLayout.nameGap - glyphHeight,
        colors.white,
        1,
        Align.Center,
      );
    }
  });
}

function drawSkillBar(player: Player, x: number): void {
  const { y, width, slotStep, manaY, manaHeight } = skillBarLayout;
  player.abilities.forEach((slot, index) => {
    drawSkill(player, slot, x + index * slotStep, y);
    drawKey(player.controls?.abilityLabels[index] ?? '', x + index * slotStep, y);
  });
  drawPanel(x, manaY, width, manaHeight, colors.scoreBackground, colors.scoreBorder);
  const manaWidth = Math.round(((width - 2) * player.mana) / manaSpec.max);
  drawRectangle(x + 1, manaY + 1, manaWidth, manaHeight - 2, colors.manaBar);
}

/** Gray short of mana; on cooldown a shade drains down it under the seconds left; armed, its frame blazes. */
function drawSkill(player: Player, slot: AbilitySlot, x: number, y: number): void {
  const blink = blinkFrame(matchState.time, skillBarLayout.blinkFps);
  let border = colors.scoreBorder;
  if (player.armedShot === slot.ability) {
    border = colors.abilityArmed[blink];
  } else if (isAbilityReady(player, slot)) {
    border = colors.abilityReady;
  }
  drawAbilitySlot(slot.ability, x, y, border, !hasManaFor(player, slot.ability));
  if (slot.cooldownRemaining <= 0) {
    return;
  }
  const inner = skillSlot.size - 2;
  const shadeHeight = Math.ceil(inner * cooldownShare(player, slot));
  drawRectangle(x + 1, y + 1 + inner - shadeHeight, inner, shadeHeight, colors.cooldownShade);
  drawText(
    String(Math.ceil(slot.cooldownRemaining)),
    x + skillSlot.size / 2,
    y + Math.round((skillSlot.size - glyphHeight) / 2),
    colors.white,
    1,
    Align.Center,
  );
}

/** The key's name on the slot's top edge. */
function drawKey(label: string, x: number, y: number): void {
  const { keyPadding } = skillBarLayout;
  const width = textWidth(label) + keyPadding * 2;
  const height = glyphHeight + keyPadding * 2;
  const left = x + Math.round((skillSlot.size - width) / 2);
  const top = y - height + keyPadding;
  drawRectangle(left, top, width, height, colors.outline);
  drawText(label, left + keyPadding, top + keyPadding, colors.white, 1, Align.Left, false);
}
