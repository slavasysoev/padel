import { held } from './keyboard.js';
import type { Position } from '../utils/geometry.js';

export type Controls = {
  up: string[];
  down: string[];
  left: string[];
  right: string[];
  hit: string[];
  lob: string[];
  /** Held at the hit: backspin; a smash becomes a bandeja. */
  slice: string[];
  /** The keys of each of the player's super abilities. */
  abilities: string[][];
  /** Takes the ball flying to the bot partner, or leaves them one's own. */
  call: string[];
  /** Both hit keys at once: starts and releases a serve. */
  hitOrLob: string[];
  /** Name of the hit key for hints. */
  hitLabel: string;
  /** The keys that pick the kind of serve, for hints. */
  serveKindsLabel: string;
  /** Names of the abilities' keys. */
  abilityLabels: string[];
};

/** Arrows move; the second key of each pair is its twin on the right-hand side of the keyboard. */
export const humanControls: Controls = {
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  hit: ['Space', 'Enter', 'NumpadEnter'],
  lob: ['ShiftLeft', 'ShiftRight'],
  slice: ['KeyQ', 'ControlRight'],
  abilities: [
    ['Digit1', 'Digit8'],
    ['Digit2', 'Digit9'],
    ['Digit3', 'Digit0'],
  ],
  call: ['KeyF', 'Period'],
  hitOrLob: ['Space', 'Enter', 'NumpadEnter', 'ShiftLeft', 'ShiftRight'],
  hitLabel: 'SPACE',
  serveKindsLabel: 'Q - SLICE, UP - KICK',
  abilityLabels: ['1', '2', '3'],
};

export const menuKeys = {
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  confirm: ['Enter', 'Space', 'NumpadEnter'],
};
export const pauseKeys = ['KeyP'];
export const lessonKeys = { next: ['KeyN'], previous: ['KeyB'] };
export const backKeys = ['Escape'];
export const musicKeys = ['KeyM'];

/** Direction along the axes: x right, y "forward" (toward the net). Values −1, 0, 1. */
export function aimAxes(controls: Controls): Position {
  return {
    x: held(controls.right) - held(controls.left),
    y: held(controls.up) - held(controls.down),
  };
}
