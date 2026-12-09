import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { human } from '../config/players.js';
import { arcKeys, humanControls } from './controls.js';
import { heldRecently, initKeyboard } from './keyboard.js';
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

afterEach(() => {
  // Nothing stays held for the next test.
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

describe('arcKeys', () => {
  it('reads down let go a moment ago, not long ago', () => {
    const graceMs = human.keyGrace * millisecondsPerSecond;
    // Long after the keys let go in the other tests.
    now = graceMs * 10;
    key('keydown', 'ArrowDown');
    key('keyup', 'ArrowDown');
    now += graceMs * 0.5;
    expect(arcKeys(humanControls)).toBe(-1);
    now += graceMs * 2;
    expect(arcKeys(humanControls)).toBe(0);
  });
});
