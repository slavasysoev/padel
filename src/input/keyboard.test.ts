import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { humanPlay } from '../config/players.js';
import { type HumanInput, StrokeKind } from '../game/types.js';
import { humanControls, readFrameInput } from './controls.js';
import { endFrame, heldRecently, initKeyboard } from './keyboard.js';
import { millisecondsPerSecond } from '../utils/math.js';

const grace = 0.15;
let now = 0;
let listening: AbortController;

function key(type: 'keydown' | 'keyup', code: string): void {
  window.dispatchEvent(Object.assign(new Event(type), { code, repeat: false }));
}

beforeEach(() => {
  vi.stubGlobal('window', new EventTarget());
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  listening = new AbortController();
  initKeyboard(vi.fn(), listening.signal);
  now = 0;
});

/** What the human at `humanControls` asks for now. */
function humanInput(): HumanInput {
  const input = readFrameInput().humans.get(humanControls);
  if (!input) {
    throw new Error('no input of the human');
  }
  return input;
}

afterEach(() => {
  // Nothing stays pressed or held for the next test.
  endFrame();
  window.dispatchEvent(new Event('blur'));
  listening.abort();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('heldRecently', () => {
  it('counts a key held now', () => {
    key('keydown', 'ArrowUp');
    expect(heldRecently(['ArrowUp'], grace)).toBe(1);
  });

  it('counts a key let go a moment ago, not one let go earlier', () => {
    key('keydown', 'ArrowUp');
    key('keyup', 'ArrowUp');
    now = grace * millisecondsPerSecond * 0.5;
    expect(heldRecently(['ArrowUp'], grace)).toBe(1);
    now = grace * millisecondsPerSecond * 2;
    expect(heldRecently(['ArrowUp'], grace)).toBe(0);
  });

  it('does not count a key never pressed', () => {
    expect(heldRecently(['KeyQ'], grace)).toBe(0);
  });
});

describe('the arc of a stroke', () => {
  it('reads down let go a moment ago, not long ago', () => {
    const graceMs = humanPlay.keyGrace * millisecondsPerSecond;
    // Long after the keys let go in the other tests.
    now = graceMs * 10;
    key('keydown', 'ArrowDown');
    key('keyup', 'ArrowDown');
    now += graceMs * 0.5;
    expect(humanInput().arc).toBe(-1);
    now += graceMs * 2;
    expect(humanInput().arc).toBe(0);
  });
});

describe('the stroke keys', () => {
  it.each([
    ['KeyZ', StrokeKind.Drive],
    ['KeyX', StrokeKind.Slice],
    ['KeyC', StrokeKind.Lob],
  ])('%s pressed picks its stroke and holds it until let go', (code, stroke) => {
    key('keydown', code);
    expect(humanInput()).toMatchObject({ tappedStroke: stroke, heldStrokes: [stroke] });
    endFrame();
    expect(humanInput()).toMatchObject({ tappedStroke: null, heldStrokes: [stroke] });
    key('keyup', code);
    expect(humanInput().heldStrokes).toEqual([]);
  });

  it('a drive wins over a slice pressed with it', () => {
    key('keydown', 'KeyX');
    key('keydown', 'KeyZ');
    expect(humanInput().tappedStroke).toBe(StrokeKind.Drive);
  });
});
