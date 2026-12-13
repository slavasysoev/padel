import { humanPlay } from '../config/players.js';
import { type AppInput, type FrameInput, type HumanInput, StrokeKind } from '../game/types.js';
import { held, heldRecently, released, tapped } from './keyboard.js';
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
function aimAxes(controls: Controls): Position {
  return {
    x: held(controls.right) - held(controls.left),
    y: held(controls.up) - held(controls.down),
  };
}

/** Up (1) or down (−1) held for the stroke, counting a key just let go (see `humanPlay.keyGrace`). */
function arcKeys(controls: Controls): number {
  return (
    heldRecently(controls.up, humanPlay.keyGrace) - heldRecently(controls.down, humanPlay.keyGrace)
  );
}

/** The keys that charge the player's stroke: the one pressed to start it. */
function chargeKeys(controls: Controls, stroke: StrokeKind): string[] {
  return {
    [StrokeKind.Drive]: controls.hit,
    [StrokeKind.Slice]: controls.slice,
    [StrokeKind.Lob]: controls.lob,
  }[stroke];
}

/** The stroke key just pressed: with several at once a drive wins over a slice, a slice over a lob. */
function tappedStroke(controls: Controls): StrokeKind | null {
  return strokeKinds.find((stroke) => tapped(chargeKeys(controls, stroke))) ?? null;
}

const strokeKinds = [StrokeKind.Drive, StrokeKind.Slice, StrokeKind.Lob];

function readHumanInput(controls: Controls): HumanInput {
  return {
    move: aimAxes(controls),
    arc: arcKeys(controls),
    tappedStroke: tappedStroke(controls),
    heldStrokes: strokeKinds.filter((stroke) => {
      const keys = chargeKeys(controls, stroke);
      return held(keys) === 1 && !released(keys);
    }),
    tappedAbilities: controls.abilities.flatMap((keys, index) => (tapped(keys) ? [index] : [])),
    isCallTapped: tapped(controls.call),
  };
}

function readAppInput(): AppInput {
  return {
    up: tapped(menuKeys.up),
    down: tapped(menuKeys.down),
    left: tapped(menuKeys.left),
    right: tapped(menuKeys.right),
    confirm: tapped(menuKeys.confirm),
    back: tapped(backKeys),
    pause: tapped(pauseKeys),
    nextLesson: tapped(lessonKeys.next),
    previousLesson: tapped(lessonKeys.previous),
  };
}

/** What the keys ask for this frame, read once for the game to play by. */
export function readFrameInput(): FrameInput {
  return { app: readAppInput(), humans: new Map([[humanControls, readHumanInput(humanControls)]]) };
}
