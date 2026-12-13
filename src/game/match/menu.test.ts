import { beforeEach, describe, expect, it, vi } from 'vitest';
import { backKeys, menuKeys } from '../../input/controls.js';
import { tapped } from '../../input/keyboard.js';
import { firstLoadout } from '../abilities/loadout.js';
import { matchState, menuState, trainingState } from '../state.js';
import { Ability, GameMode } from '../types.js';
import { menuItems, openMenu, updateMenu } from './menu.js';

vi.mock('../../input/keyboard.js', () => ({ tapped: vi.fn(() => false), held: () => 0 }));

function press(...presses: (readonly string[])[]): void {
  for (const keys of presses) {
    vi.mocked(tapped).mockImplementation((codes) => codes === keys);
    updateMenu();
  }
  vi.mocked(tapped).mockReturnValue(false);
}

function choose(mode: GameMode): void {
  menuState.selectedIndex = menuItems.findIndex(
    (item) => item.kind === 'mode' && item.mode === mode,
  );
  press(menuKeys.confirm);
}

function abilitiesOf(humanNumber: number): Ability[] | undefined {
  return matchState.players
    .find((player) => player.controls && player.humanNumber === humanNumber)
    ?.abilities.map(({ ability }) => ability);
}

beforeEach(() => {
  menuState.loadout = firstLoadout();
  menuState.loadoutPick = null;
  openMenu();
});

describe('choosing the abilities', () => {
  it('comes before the match, which is played with them', () => {
    choose(GameMode.Singles);
    expect(menuState.isOpen).toBe(true);
    press(menuKeys.right, menuKeys.down, menuKeys.left, menuKeys.confirm);
    expect(menuState.isOpen).toBe(false);
    expect(abilitiesOf(1)).toEqual([Ability.CurveShot, Ability.SecondWind, Ability.Stomp]);
  });

  it('goes back to the menu', () => {
    choose(GameMode.Singles);
    press(backKeys);
    expect(menuState.loadoutPick).toBeNull();
    expect(matchState.isDemo).toBe(true);
  });

  it('replaces the anthem kept from doubles in singles', () => {
    menuState.loadout.control = Ability.Anthem;
    choose(GameMode.Singles);
    press(menuKeys.confirm);
    expect(abilitiesOf(1)?.[2]).toBe(Ability.Stomp);
  });

  it('is skipped for the training, which starts in the chapter chosen', () => {
    trainingState.chapterIndex = 0;
    menuState.selectedIndex = menuItems.findIndex((item) => item.kind === 'training');
    press(menuKeys.right, menuKeys.confirm);
    expect(menuState.isOpen).toBe(false);
    expect(matchState.mode).toBe(GameMode.Training);
    expect(trainingState.chapterIndex).toBe(1);
    expect(abilitiesOf(1)).toEqual([]);
  });
});
