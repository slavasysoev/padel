import { cueUiSound } from '../sounds.js';
import { arenaChoices } from '../../config/arenas.js';
import { difficulties } from '../../config/bots.js';
import { setLengths } from '../../config/rules.js';
import { SoundName } from '../../config/sounds.js';
import { trainingChapters } from '../../config/training.js';
import { abilityChoices, abilityKinds, allowedLoadout } from '../abilities/loadout.js';
import { startDemo, startMatch } from './match.js';
import { type LoadoutPick, matchState, menuState, trainingState } from '../state.js';
import { isTrainingComplete } from './training.js';
import { GameMode, Phase, type AppInput } from '../types.js';

export type MenuItem =
  | { kind: 'continue'; label: string }
  | { kind: 'mode'; label: string; mode: GameMode }
  | { kind: 'training' }
  | { kind: 'setLength' }
  | { kind: 'difficulty' }
  | { kind: 'arena' };

export const menuItems: MenuItem[] = [
  { kind: 'mode', label: '1 VS 1', mode: GameMode.Singles },
  { kind: 'mode', label: '2 VS 2: YOU + BOT', mode: GameMode.DoublesWithBot },
  { kind: 'training' },
  { kind: 'setLength' },
  { kind: 'difficulty' },
  { kind: 'arena' },
];

const continueItem: MenuItem = { kind: 'continue', label: 'CONTINUE' };

/** A match is running and not over: the menu offers to go back to it. */
export function canContinue(): boolean {
  return !matchState.isDemo && matchState.phase !== Phase.GameOver && !isTrainingComplete();
}

export function activeMenuItems(): MenuItem[] {
  return canContinue() ? [continueItem, ...menuItems] : menuItems;
}

export function openMenu(): void {
  menuState.isOpen = true;
  startDemo();
}

/** Esc in a match: the match freezes under the menu instead of being replaced. */
export function pauseToMenu(): void {
  menuState.isOpen = true;
  menuState.selectedIndex = 0;
  matchState.isPaused = true;
}

function cycle(index: number, count: number, step: number): number {
  return (index + step + count) % count;
}

function cycleWithSound(index: number, count: number, step: number): number {
  cueUiSound(SoundName.Menu);
  return cycle(index, count, step);
}

function continueMatch(): void {
  cueUiSound(SoundName.Menu);
  menuState.isOpen = false;
  matchState.isPaused = false;
}

/** Everyone has a partner in doubles; what the abilities cost and which there are depends on it. */
export function isDoubles(mode: GameMode): boolean {
  return mode === GameMode.DoublesWithBot;
}

/** A match begins with choosing the abilities; the training gives them by the lesson instead. */
function chooseMode(mode: GameMode): void {
  menuState.loadout = allowedLoadout(menuState.loadout, isDoubles(mode));
  menuState.loadoutPick = { mode, kindIndex: 0 };
}

function play(mode: GameMode): void {
  menuState.loadoutPick = null;
  menuState.isOpen = false;
  startMatch(mode, false);
}

/** Up and down go over the kinds, left and right over the abilities of the kind. */
function updateLoadoutPick(pick: LoadoutPick, keys: AppInput): void {
  const { mode } = pick;
  if (keys.back) {
    cueUiSound(SoundName.Menu);
    menuState.loadoutPick = null;
    return;
  }
  if (keys.confirm) {
    cueUiSound(SoundName.Menu);
    play(mode);
    return;
  }
  if (keys.up) {
    pick.kindIndex = cycleWithSound(pick.kindIndex, abilityKinds.length, -1);
  }
  if (keys.down) {
    pick.kindIndex = cycleWithSound(pick.kindIndex, abilityKinds.length, 1);
  }
  const goesLeft = keys.left;
  if (goesLeft || keys.right) {
    const kind = abilityKinds[pick.kindIndex];
    const choices = abilityChoices(kind, isDoubles(mode));
    const loadout = menuState.loadout;
    const index = choices.indexOf(loadout[kind]);
    loadout[kind] = choices[cycleWithSound(index, choices.length, goesLeft ? -1 : 1)];
  }
}

export function updateMenu(keys: AppInput): void {
  if (menuState.loadoutPick) {
    updateLoadoutPick(menuState.loadoutPick, keys);
    return;
  }
  const items = activeMenuItems();
  if (keys.back && canContinue()) {
    continueMatch();
    return;
  }
  if (keys.up) {
    menuState.selectedIndex = cycleWithSound(menuState.selectedIndex, items.length, -1);
  }
  if (keys.down) {
    menuState.selectedIndex = cycleWithSound(menuState.selectedIndex, items.length, 1);
  }

  const goesLeft = keys.left;
  const changesValue = goesLeft || keys.right || keys.confirm;
  const step = goesLeft ? -1 : 1;
  const item = items[menuState.selectedIndex];
  if (item.kind === 'setLength') {
    if (changesValue) {
      menuState.setLengthIndex = cycleWithSound(menuState.setLengthIndex, setLengths.length, step);
    }
  } else if (item.kind === 'difficulty') {
    if (changesValue) {
      menuState.difficultyIndex = cycleWithSound(
        menuState.difficultyIndex,
        difficulties.length,
        step,
      );
    }
  } else if (item.kind === 'arena') {
    if (changesValue) {
      menuState.arenaIndex = cycleWithSound(menuState.arenaIndex, arenaChoices.length, step);
    }
  } else if (item.kind === 'training') {
    if (keys.confirm) {
      cueUiSound(SoundName.Menu);
      play(GameMode.Training);
    } else if (changesValue) {
      trainingState.chapterIndex = cycleWithSound(
        trainingState.chapterIndex,
        trainingChapters.length,
        step,
      );
    }
  } else if (item.kind === 'continue') {
    if (keys.confirm) {
      continueMatch();
    }
  } else if (keys.confirm) {
    cueUiSound(SoundName.Menu);
    chooseMode(item.mode);
  }
}
