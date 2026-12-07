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
  /** Uses the player's super ability. */
  ability: string[];
  /** Takes the ball flying to the bot partner, or leaves them one's own. */
  call: string[];
  /** Both hit keys at once: starts and releases a serve. */
  hitOrLob: string[];
  /** Name of the hit key for hints. */
  hitLabel: string;
  /** The keys that pick the kind of serve, for hints. */
  serveKindsLabel: string;
};

export const controlsPlayerOne: Controls = {
  up: ['KeyW'],
  down: ['KeyS'],
  left: ['KeyA'],
  right: ['KeyD'],
  hit: ['Space'],
  lob: ['ShiftLeft'],
  slice: ['KeyQ'],
  ability: ['KeyE'],
  call: ['KeyF'],
  hitOrLob: ['Space', 'ShiftLeft'],
  hitLabel: 'SPACE',
  serveKindsLabel: 'Q - SLICE, W - KICK',
};

export const controlsPlayerTwo: Controls = {
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  hit: ['Enter', 'NumpadEnter'],
  lob: ['ShiftRight'],
  slice: ['ControlRight'],
  ability: ['Slash'],
  call: ['Period'],
  hitOrLob: ['Enter', 'NumpadEnter', 'ShiftRight'],
  hitLabel: 'ENTER',
  serveKindsLabel: 'RCTRL - SLICE, UP - KICK',
};

/** A single player can use both control schemes. */
export const controlsSolo: Controls = {
  up: [...controlsPlayerOne.up, ...controlsPlayerTwo.up],
  down: [...controlsPlayerOne.down, ...controlsPlayerTwo.down],
  left: [...controlsPlayerOne.left, ...controlsPlayerTwo.left],
  right: [...controlsPlayerOne.right, ...controlsPlayerTwo.right],
  hit: [...controlsPlayerOne.hit, ...controlsPlayerTwo.hit],
  lob: [...controlsPlayerOne.lob, ...controlsPlayerTwo.lob],
  slice: [...controlsPlayerOne.slice, ...controlsPlayerTwo.slice],
  ability: [...controlsPlayerOne.ability, ...controlsPlayerTwo.ability],
  call: [...controlsPlayerOne.call, ...controlsPlayerTwo.call],
  hitOrLob: [...controlsPlayerOne.hitOrLob, ...controlsPlayerTwo.hitOrLob],
  hitLabel: controlsPlayerOne.hitLabel,
  serveKindsLabel: controlsPlayerOne.serveKindsLabel,
};

export const menuKeys = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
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
