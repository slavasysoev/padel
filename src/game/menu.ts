import { difficulties } from '../config/bots.js';
import { setLengths } from '../config/rules.js';
import { SoundName } from '../config/sounds.js';
import { playUiSound } from '../audio/effects.js';
import { menuKeys } from '../input/controls.js';
import { tapped } from '../input/keyboard.js';
import { startDemo, startMatch } from './match.js';
import { menuState } from './state.js';
import { GameMode } from './types.js';

export type MenuItem =
  { kind: 'mode'; label: string; mode: GameMode } | { kind: 'setLength' } | { kind: 'difficulty' };

export const menuItems: MenuItem[] = [
  { kind: 'mode', label: '1 VS 1', mode: GameMode.Singles },
  { kind: 'mode', label: '2 VS 2: YOU + BOT', mode: GameMode.DoublesWithBot },
  { kind: 'mode', label: '2 VS 2: TWO PLAYERS', mode: GameMode.DoublesTwoHumans },
  { kind: 'setLength' },
  { kind: 'difficulty' },
];

export function openMenu(): void {
  menuState.isOpen = true;
  startDemo();
}

function cycle(index: number, count: number, step: number): number {
  return (index + step + count) % count;
}

function cycleWithSound(index: number, count: number, step: number): number {
  playUiSound(SoundName.Menu);
  return cycle(index, count, step);
}

export function updateMenu(): void {
  if (tapped(menuKeys.up)) {
    menuState.selectedIndex = cycleWithSound(menuState.selectedIndex, menuItems.length, -1);
  }
  if (tapped(menuKeys.down)) {
    menuState.selectedIndex = cycleWithSound(menuState.selectedIndex, menuItems.length, 1);
  }

  const goesLeft = tapped(menuKeys.left);
  const changesValue = goesLeft || tapped(menuKeys.right) || tapped(menuKeys.confirm);
  const step = goesLeft ? -1 : 1;
  const item = menuItems[menuState.selectedIndex];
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
  } else if (tapped(menuKeys.confirm)) {
    playUiSound(SoundName.Menu);
    menuState.isOpen = false;
    startMatch(item.mode, false);
  }
}
