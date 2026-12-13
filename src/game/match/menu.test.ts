import { beforeEach, describe, expect, it } from 'vitest';
import { firstLoadout } from '../abilities/loadout.js';
import { matchState, menuState, trainingState } from '../state.js';
import { Ability, type AppInput, GameMode, isHuman, noInput } from '../types.js';
import { menuItems, openMenu, updateMenu } from './menu.js';

function press(...presses: (keyof AppInput)[]): void {
  for (const key of presses) {
    updateMenu({ ...noInput.app, [key]: true });
  }
}

function choose(mode: GameMode): void {
  menuState.selectedIndex = menuItems.findIndex(
    (item) => item.kind === 'mode' && item.mode === mode,
  );
  press('confirm');
}

function abilitiesOf(markerNumber: number): Ability[] | undefined {
  return matchState.players
    .find((player) => isHuman(player) && player.markerNumber === markerNumber)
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
    press('right', 'down', 'left', 'confirm');
    expect(menuState.isOpen).toBe(false);
    expect(abilitiesOf(1)).toEqual([Ability.CurveShot, Ability.SecondWind, Ability.Stomp]);
  });

  it('goes back to the menu', () => {
    choose(GameMode.Singles);
    press('back');
    expect(menuState.loadoutPick).toBeNull();
    expect(matchState.isDemo).toBe(true);
  });

  it('replaces the anthem kept from doubles in singles', () => {
    menuState.loadout.control = Ability.Anthem;
    choose(GameMode.Singles);
    press('confirm');
    expect(abilitiesOf(1)?.[2]).toBe(Ability.Stomp);
  });

  it('is skipped for the training, which starts in the chapter chosen', () => {
    trainingState.chapterIndex = 0;
    menuState.selectedIndex = menuItems.findIndex((item) => item.kind === 'training');
    press('right', 'confirm');
    expect(menuState.isOpen).toBe(false);
    expect(matchState.mode).toBe(GameMode.Training);
    expect(trainingState.chapterIndex).toBe(1);
    expect(abilitiesOf(1)).toEqual([]);
  });
});
