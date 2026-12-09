import { screenHeight, screenWidth } from '../../config/render.js';

// UI element layout, pixels.

export const middleX = screenWidth / 2;
export const lineHeight = 10;

/** Scoreboard: team pills in the top corners, points in the middle. */
export const hudLayout = {
  y: 8,
  height: 22,
  sideMargin: 8,
  minPillWidth: 58,
  /** Inner padding of a pill, and the gap between the team name and its games. */
  pillPadding: 6,
  nameGap: 8,
  nameY: 4,
  /** A pip under the name for each set the match takes, filled once won. */
  setPipsY: 14,
  setPipWidth: 6,
  setPipHeight: 3,
  setPipGap: 2,
  scoreY: 4,
  scoreScale: 2,
  pointsPadding: 8,
  /** Set length and difficulty under the pills. */
  captionGap: 4,
  captionPadding: 3,
  captionHeight: 13,
  /** The serve ball beside the serving team's pill. */
  serveBallGap: 7,
  serveBallRadius: 3,
  /** "SET POINT" / "MATCH POINT" under the points. */
  stakeBlinkFps: 3,
};

/** A framed icon of an ability, its pixels `pixelSize` wide. */
export const skillSlot = { size: 26, iconPadding: 3, pixelSize: 2 };
/** Gaps between the slots, from them to the mana bar, and from its top to the screen's bottom. */
const skillGaps = { slots: 5, mana: 3, bottom: 10 };
const skillSlotStep = skillSlot.size + skillGaps.slots;
const skillManaY = screenHeight - skillGaps.bottom;
export const skillBarLayout = {
  y: skillManaY - skillSlot.size - skillGaps.mana,
  width: skillSlotStep * 2 + skillSlot.size,
  slotStep: skillSlotStep,
  manaY: skillManaY,
  manaHeight: 6,
  /** From the screen's side; two players' names are above their bars. */
  sideMargin: 10,
  nameGap: 11,
  keyPadding: 1,
  blinkFps: 4,
};

const hintGap = 12;

export const hintY = screenHeight - hintGap;

export const bannerLayout = { height: 26, y: 118, padding: 12, textOffset: 6, scale: 2 };
export const pointMessageLayout = {
  width: 220,
  y: 112,
  height: 28,
  heightWithReason: 42,
  reasonOffset: 7,
  headlineOffset: 7,
  headlineWithReasonOffset: 21,
  headlineScale: 2,
};
export const gameOverLayout = {
  width: 260,
  y: 54,
  /** With the abilities of one human; each row more makes it `statsStep` higher. */
  height: 242,
  titleOffset: 14,
  titleScale: 3,
  gamesOffset: 50,
  gamesScale: 2,
  hintOffset: 223,
  statsOffset: 72,
  statsStep: 11,
  statsHalfWidth: 100,
  /** The abilities' table, its rows `statsStep` apart; the best and the worst under it. */
  abilitiesOffset: 144,
  highlightsOffset: 193,
  /** Columns, from the middle: the player and the ability start there, the counts end there. */
  playerX: -108,
  abilityX: -62,
  usedX: 48,
  wonX: 78,
  lostX: 108,
};
export const pauseLayout = { width: 120, height: 34, y: 150, textOffset: 10, scale: 2 };
export const replayLayout = {
  barHeight: 20,
  dotX: 16,
  dotY: 10,
  dotRadius: 4,
  labelX: 26,
  labelY: 7,
  hintMargin: 10,
  hintY: 13,
  blinkFps: 2,
};

export const trainingLayout = {
  height: 59,
  padding: 8,
  titleY: 5,
  pressY: 16,
  hintY: 26,
  pipsY: 37,
  pipSize: 6,
  pipGap: 3,
  keysY: 48,
};

export const loadoutLayout = {
  titleY: 34,
  titleScale: 3,
  subtitleY: 62,
  width: 400,
  rowsY: 80,
  rowHeight: 56,
  rowStep: 64,
  padding: 10,
  kindY: 10,
  nameY: 23,
  slotsX: 180,
  slotsY: 8,
  slotStep: 34,
  descriptionY: 42,
  hintY: 282,
  hintStep: 12,
};

export const menuLayout = {
  titleY: 40,
  titleScale: 5,
  subtitleY: 84,
  panelWidth: 240,
  panelY: 98,
  /** The panel's height beyond its rows: above the first and below the last. */
  panelPadding: 14,
  itemsY: 106,
  itemStep: 11,
  /** Gap before the settings block. */
  settingsGap: 4,
  cursorGap: 10,
  helpY: 214,
  helpStep: 10,
  helpPanelWidth: 260,
  helpPadding: 5,
};
