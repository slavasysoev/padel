import { Ability, type Player, GameMode } from '../../game/types.js';
import { drawRectangle, drawBitmap, drawCross } from '../../gfx/primitives.js';
import { colors, effects } from '../../config/render.js';
import { manaSpec } from '../../config/abilities.js';
import { isTired } from '../../game/players/stamina.js';
import { abilityCostOf, isAbilityReady, abilityCharge } from '../../game/abilities/abilities.js';
import { blinkFrame, fullTurn } from '../../utils/math.js';
import { matchState } from '../../game/state.js';
import { textWidth, glyphHeight, drawText, Align } from '../../gfx/font.js';
import { chargeFraction } from '../../game/shots/charge.js';
import { chargeHintRange } from '../../game/shots/chargeHint.js';
import { chargeHint } from '../../config/shots.js';
import { markerSprite } from '../../gfx/sprites.js';

const markerBobFps = 4;
/** Gaps above the head: the human marker, the player number, the charge bar, the shout bubble. */
export const markerGap = 7;
export const playerNumberGap = 10;
const shoutBubble = { gap: 3, padding: 2 };
const chargeBarGap = 6;
const chargeBarWidth = 16;
const chargeBarFrameHeight = 4;
/**
 * The mana bar right above the head, as wide as the charge bar: the space it takes, the rest is
 * drawn that much higher; how fast the ability's icon blinks when ready.
 */
export const abilityBarSpace = 6;
/** The frame around the mana bar and the strength bar under it. */
const abilityFrameHeight = 5;
const abilityBlinkFps = 4;
/** The ability's icon left of the mana bar, a pixel a character, from the top row down. */
const abilityIcons: Record<Ability, readonly string[]> = {
  [Ability.PowerShot]: ['...##', '..##.', '.####', '.##..', '##...'],
  [Ability.Stomp]: ['.##..', '.##..', '.##..', '.####', '#...#'],
  [Ability.CurveShot]: ['..##.', '.#..#', '.#...', '.#...', '..##.'],
  [Ability.HeavyShot]: ['.###.', '.#.#.', '#####', '#####', '#####'],
  [Ability.FireBall]: ['..#..', '.##..', '.###.', '#####', '.###.'],
  [Ability.Decoy]: ['##...', '##...', '.....', '...##', '...##'],
  [Ability.Freeze]: ['#.#.#', '.###.', '##.##', '.###.', '#.#.#'],
  [Ability.ManaDrain]: ['#...#', '##.##', '.###.', '..#..', '..#..'],
  [Ability.TimeSlow]: ['#####', '.###.', '..#..', '.#.#.', '#####'],
  [Ability.Dash]: ['#.#..', '.#.#.', '..#.#', '.#.#.', '#.#..'],
  [Ability.Shield]: ['#####', '#####', '#####', '.###.', '..#..'],
  [Ability.LongArms]: ['.....', '.#.#.', '#####', '.#.#.', '.....'],
  [Ability.Anthem]: ['..###', '..#.#', '..#.#', '###.#', '###..'],
  [Ability.Berserk]: ['#.#.#', '#####', '#####', '#####', '.###.'],
};
const abilityIconSize = 5;

/** The mana bar with a tick at what the ability costs, the stamina under it, the ability's icon left. */
export function drawAbilityBar(player: Player, footX: number, top: number): void {
  const x = Math.round(footX - chargeBarWidth / 2);
  const y = top - abilityBarSpace + 1;
  drawRectangle(x - 1, y - 1, chargeBarWidth + 2, abilityFrameHeight, colors.outline);
  const manaWidth = Math.round((chargeBarWidth * player.mana) / manaSpec.max);
  drawRectangle(x, y, manaWidth, 2, colors.manaBar);
  const staminaColor = isTired(player) ? colors.warning : colors.staminaBar;
  drawRectangle(x, y + 2, Math.round(chargeBarWidth * player.stamina), 1, staminaColor);
  const costX = x + Math.round((chargeBarWidth * abilityCostOf(player)) / manaSpec.max);
  drawRectangle(costX, y, 1, 2, colors.manaCost);
  // Outlined, bottom-aligned with the bar's frame, a pixel apart.
  const iconBottom = y - 1 + abilityFrameHeight;
  drawAbilityIcon(player, x - 2 - 1 - abilityIconSize, iconBottom - 1 - abilityIconSize);
}

/** On cooldown it fills up from the bottom; ready, it blinks; a shot armed blazes. */
function drawAbilityIcon(player: Player, x: number, y: number): void {
  drawRectangle(x - 1, y - 1, abilityIconSize + 2, abilityIconSize + 2, colors.outline);
  const blink = blinkFrame(matchState.time, abilityBlinkFps);
  let color = colors.manaBar;
  if (player.armedShot) {
    color = colors.abilityArmed[blink];
  } else if (isAbilityReady(player)) {
    color = colors.abilityReady[blink];
  }
  const chargedRows = Math.round(abilityIconSize * abilityCharge(player));
  abilityIcons[player.ability].forEach((row, rowIndex) => {
    const rowColor = rowIndex < abilityIconSize - chargedRows ? colors.abilityIconDim : color;
    for (let column = 0; column < row.length; column++) {
      if (row[column] === '#') {
        drawRectangle(x + column, y + rowIndex, 1, 1, rowColor);
      }
    }
  });
}

const trophyRows = [
  '###########',
  '#.#######.#',
  '#.#######.#',
  '.##.###.##.',
  '....###....',
  '.....#.....',
  '....###....',
  '..#######..',
];
/** The trophy's foot is this high above the feet of who lifts it, sprite units. */
export const trophyHeight = 37;
/** The glint on the cup, from its top left corner. */
const trophyGlint = { x: 3, y: 1, width: 1, height: 2 };

/** The cup, outlined, standing on (x, bottom). */
export function drawTrophy(x: number, bottom: number): void {
  const left = x - Math.floor(trophyRows[0].length / 2);
  const top = bottom - trophyRows.length;
  for (const [offsetX, offsetY] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ]) {
    drawBitmap(trophyRows, colors.outline, left + offsetX, top + offsetY);
  }
  drawBitmap(trophyRows, colors.trophy, left, top);
  const { x: glintX, y: glintY, width, height } = trophyGlint;
  drawRectangle(left + glintX, top + glintY, width, height, colors.trophyGlint);
}

/** Stars circling over the head. */
export function drawStunStars(footX: number, top: number): void {
  const { count, turnsPerSecond, radiusX, radiusY } = effects.stunStars;
  for (let star = 0; star < count; star++) {
    const angle = fullTurn * (matchState.time * turnsPerSecond + star / count);
    const x = Math.round(footX + Math.cos(angle) * radiusX);
    const y = Math.round(top + Math.sin(angle) * radiusY);
    drawCross(x, y, colors.stunStar);
    drawRectangle(x, y, 1, 1, colors.stunStarGlint);
  }
}

/** A speech bubble, outlined, with a 1 pixel wide tail down to (tailX, bottom). */
export function drawShoutBubble(text: string, tailX: number, bottom: number): void {
  const { gap, padding } = shoutBubble;
  const width = textWidth(text) + 2 * padding;
  const height = glyphHeight + 2 * padding;
  const x = Math.round(tailX - width / 2);
  const y = bottom - gap - height;
  drawRectangle(x - 1, y - 1, width + 2, height + 2, colors.outline);
  drawRectangle(x, y, width, height, colors.white);
  drawRectangle(tailX - 1, y + height, 1 + 2, gap - 1, colors.outline);
  drawRectangle(tailX, y + height, 1, gap - 2, colors.white);
  drawText(text, tailX, y + padding, colors.outline, 1, Align.Center, false);
}

export function drawChargeBar(player: Player, footX: number, top: number): void {
  const fraction = chargeFraction(player);
  const x = Math.round(footX - chargeBarWidth / 2);
  const y = top - markerGap - chargeBarGap;
  drawRectangle(x - 1, y - 1, chargeBarWidth + 2, chargeBarFrameHeight, colors.outline);
  // Under the bar: the power that lands the ball in the court.
  const hint = chargeHintOf(player);
  if (hint) {
    const hintStart = Math.round(chargeBarWidth * hint.min);
    const hintEnd = Math.round(chargeBarWidth * hint.max);
    drawRectangle(x + hintStart, y + 2, Math.max(1, hintEnd - hintStart), 1, colors.chargeHint);
  }
  drawRectangle(
    x,
    y,
    Math.round(chargeBarWidth * fraction),
    2,
    fraction >= 1 ? colors.warning : colors.accent,
  );
}

type PowerRange = ReturnType<typeof chargeHintRange>;
/** The last charge hint of each human and the game time it was computed at. */
const chargeHints = new WeakMap<Player, { time: number; range: PowerRange }>();

function chargeHintOf(player: Player): PowerRange {
  const cached = chargeHints.get(player);
  if (cached && matchState.time - cached.time < chargeHint.refreshInterval) {
    return cached.range;
  }
  const range = chargeHintRange(player);
  chargeHints.set(player, { time: matchState.time, range });
  return range;
}

export function drawHumanMarker(player: Player, footX: number, top: number): void {
  const color = colors.humanMarker[player.humanNumber - 1];
  const bob = blinkFrame(matchState.time, markerBobFps);
  drawBitmap(markerSprite, color, footX - 2, top - markerGap + bob);
  if (matchState.mode === GameMode.DoublesTwoHumans) {
    drawText(
      String(player.humanNumber),
      footX,
      top - markerGap - playerNumberGap + bob,
      color,
      1,
      Align.Center,
    );
  }
}
