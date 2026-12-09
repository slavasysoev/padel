import { millisecondsPerSecond } from '../utils/math.js';

const heldCodes = new Set<string>();
const pressedThisFrame = new Set<string>();
const releasedThisFrame = new Set<string>();
/** When each key was last let go, ms (performance.now). */
const releaseTimes = new Map<string, number>();

/** Keys whose default browser action (scrolling, quick find, etc.) we suppress. */
const blockedCodes = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'];

/** `signal` removes the listeners: a hot update sets the keyboard up anew. */
export function initKeyboard(onAnyKey: () => void, signal: AbortSignal): void {
  window.addEventListener(
    'keydown',
    (event: KeyboardEvent) => {
      if (!heldCodes.has(event.code)) {
        pressedThisFrame.add(event.code);
      }
      heldCodes.add(event.code);
      if (blockedCodes.includes(event.code)) {
        event.preventDefault();
      }
      onAnyKey();
    },
    { signal },
  );
  window.addEventListener(
    'keyup',
    (event: KeyboardEvent) => {
      heldCodes.delete(event.code);
      releaseTimes.set(event.code, performance.now());
      releasedThisFrame.add(event.code);
    },
    { signal },
  );
  window.addEventListener(
    'blur',
    () => {
      heldCodes.clear();
    },
    { signal },
  );
}

/** 1 if any of the keys is held, otherwise 0 — handy for axes. */
export function held(codes: readonly string[]): number {
  return codes.some((code) => heldCodes.has(code)) ? 1 : 0;
}

/** 1 if any of the keys is held or was let go less than `seconds` ago, otherwise 0. */
export function heldRecently(codes: readonly string[], seconds: number): number {
  const since = performance.now() - seconds * millisecondsPerSecond;
  return (
    held(codes) || (codes.some((code) => (releaseTimes.get(code) ?? -Infinity) > since) ? 1 : 0)
  );
}

/** Whether any of the keys was pressed this frame. */
export function tapped(codes: readonly string[]): boolean {
  return codes.some((code) => pressedThisFrame.has(code));
}

/** Whether any of the keys was released this frame. */
export function released(codes: readonly string[]): boolean {
  return codes.some((code) => releasedThisFrame.has(code));
}

export function endFrame(): void {
  pressedThisFrame.clear();
  releasedThisFrame.clear();
}
