import { arenaChoices } from '../../config/arenas.js';
import { difficulties } from '../../config/bots.js';
import { setLengths } from '../../config/rules.js';
import { SoundName } from '../../config/sounds.js';
import { playUiSound } from '../../audio/effects.js';
import { backKeys, menuKeys } from '../../input/controls.js';
import { tapped } from '../../input/keyboard.js';
import { abilityChoices, abilityKinds, allowedLoadout } from '../abilities/loadout.js';
import { startDemo, startMatch } from './match.js';
import { matchState, menuState } from '../state.js';
import { GameMode, Phase } from '../types.js';

export type MenuItem =
  | { kind: 'continue'; label: string }
  | { kind: 'mode'; label: string; mode: GameMode }
  | { kind: 'setLength' }
  | { kind: 'difficulty' }
  | { kind: 'arena' };

export const menuItems: MenuItem[] = [
  { kind: 'mode', label: '1 VS 1', mode: GameMode.Singles },
  { kind: 'mode', label: '2 VS 2: YOU + BOT', mode: GameMode.DoublesWithBot },
  { kind: 'mode', label: '2 VS 2: TWO PLAYERS', mode: GameMode.DoublesTwoHumans },
  { kind: 'mode', label: 'TRAINING', mode: GameMode.Training },
  { kind: 'setLength' },
  { kind: 'difficulty' },
  { kind: 'arena' },
];

const continueItem: MenuItem = { kind: 'continue', label: 'CONTINUE' };

/** A match is running and not over: the menu offers to go back to it. */
export function canContinue(): boolean {
  return !matchState.isDemo && matchState.phase !== Phase.GameOver;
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
  playUiSound(SoundName.Menu);
  return cycle(index, count, step);
}

function continueMatch(): void {
  playUiSound(SoundName.Menu);
  menuState.isOpen = false;
  matchState.isPaused = false;
}

/** Everyone has a partner in doubles; what the abilities cost and which there are depends on it. */
export function isDoubles(mode: GameMode): boolean {
  return mode === GameMode.DoublesWithBot || mode === GameMode.DoublesTwoHumans;
}

/** A match begins with choosing the abilities; the training has none. */
function chooseMode(mode: GameMode): void {
  if (mode === GameMode.Training) {
    play(mode);
    return;
  }
  menuState.loadouts = [
    allowedLoadout(menuState.loadouts[0], isDoubles(mode)),
    allowedLoadout(menuState.loadouts[1], isDoubles(mode)),
  ];
  menuState.loadoutPick = { mode, humanIndex: 0, kindIndex: 0 };
}

function play(mode: GameMode): void {
  menuState.loadoutPick = null;
  menuState.isOpen = false;
  startMatch(mode, false);
}

export type LoadoutPick = NonNullable<typeof menuState.loadoutPick>;

/** Up and down go over the kinds, left and right over the abilities of the kind; two humans choose in turn. */
function updateLoadoutPick(pick: LoadoutPick): void {
  const { mode, humanIndex } = pick;
  if (tapped(backKeys)) {
    playUiSound(SoundName.Menu);
    menuState.loadoutPick = humanIndex > 0 ? { mode, humanIndex: 0, kindIndex: 0 } : null;
    return;
  }
  if (tapped(menuKeys.confirm)) {
    playUiSound(SoundName.Menu);
    if (mode === GameMode.DoublesTwoHumans && humanIndex === 0) {
      menuState.loadoutPick = { mode, humanIndex: 1, kindIndex: 0 };
    } else {
      play(mode);
    }
    return;
  }
  if (tapped(menuKeys.up)) {
    pick.kindIndex = cycleWithSound(pick.kindIndex, abilityKinds.length, -1);
  }
  if (tapped(menuKeys.down)) {
    pick.kindIndex = cycleWithSound(pick.kindIndex, abilityKinds.length, 1);
  }
  const goesLeft = tapped(menuKeys.left);
  if (goesLeft || tapped(menuKeys.right)) {
    const kind = abilityKinds[pick.kindIndex];
    const choices = abilityChoices(kind, isDoubles(mode));
    const loadout = menuState.loadouts[humanIndex];
    const index = choices.indexOf(loadout[kind]);
    loadout[kind] = choices[cycleWithSound(index, choices.length, goesLeft ? -1 : 1)];
  }
}

export function updateMenu(): void {
  if (menuState.loadoutPick) {
    updateLoadoutPick(menuState.loadoutPick);
    return;
  }
  const items = activeMenuItems();
  if (tapped(backKeys) && canContinue()) {
    continueMatch();
    return;
  }
  if (tapped(menuKeys.up)) {
    menuState.selectedIndex = cycleWithSound(menuState.selectedIndex, items.length, -1);
  }
  if (tapped(menuKeys.down)) {
    menuState.selectedIndex = cycleWithSound(menuState.selectedIndex, items.length, 1);
  }

  const goesLeft = tapped(menuKeys.left);
  const changesValue = goesLeft || tapped(menuKeys.right) || tapped(menuKeys.confirm);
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
  } else if (item.kind === 'continue') {
    if (tapped(menuKeys.confirm)) {
      continueMatch();
    }
  } else if (tapped(menuKeys.confirm)) {
    playUiSound(SoundName.Menu);
    chooseMode(item.mode);
  }
}
