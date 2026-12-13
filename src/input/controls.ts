import { human } from '../config/players.js';
import { StrokeKind } from '../game/types.js';
import { held, heldRecently, tapped } from './keyboard.js';
import type { Position } from '../utils/geometry.js';

export type Controls = {
  up: string[];
  down: string[];
  left: string[];
  right: string[];
  /** The key pressed picks the stroke: a drive (a smash overhead), a slice (a bandeja), a lob. */
  hit: string[];
  slice: string[];
  lob: string[];
  /** The keys of each of the player's super abilities. */
  abilities: string[][];
  /** Takes the ball flying to the bot partner, or leaves them one's own. */
  call: string[];
  /** Any stroke key: starts and releases a serve. */
  strokes: string[];
  /** Name of the hit key for hints. */
  hitLabel: string;
  /** The keys that pick the kind of serve, for hints. */
  serveKindsLabel: string;
  /** Names of the abilities' keys. */
  abilityLabels: string[];
};

/**
 * Arrows move, Z, X and C play the strokes as in the classic tennis games; the second key of each
 * pair is its twin on the right-hand side of the keyboard.
 */
export const humanControls: Controls = {
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  hit: ['KeyZ'],
  slice: ['KeyX'],
  lob: ['KeyC'],
  abilities: [
    ['Digit1', 'Digit8'],
    ['Digit2', 'Digit9'],
    ['Digit3', 'Digit0'],
  ],
  call: ['KeyF', 'Period'],
  strokes: ['KeyZ', 'KeyX', 'KeyC'],
  hitLabel: 'Z / X / C',
  serveKindsLabel: 'Z - FLAT, X - SLICE, C - KICK',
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

/** Up (1) or down (−1) held for the stroke, counting a key just let go (see `human.keyGrace`). */
export function arcKeys(controls: Controls): number {
  return heldRecently(controls.up, human.keyGrace) - heldRecently(controls.down, human.keyGrace);
}

/** The keys that charge the player's stroke: the one pressed to start it. */
export function chargeKeys(controls: Controls, stroke: StrokeKind): string[] {
  return {
    [StrokeKind.Drive]: controls.hit,
    [StrokeKind.Slice]: controls.slice,
    [StrokeKind.Lob]: controls.lob,
  }[stroke];
}

/** The stroke key just pressed: with several at once a drive wins over a slice, a slice over a lob. */
export function tappedStroke(controls: Controls): StrokeKind {
  if (tapped(controls.hit)) {
    return StrokeKind.Drive;
  }
  return tapped(controls.slice) ? StrokeKind.Slice : StrokeKind.Lob;
}
