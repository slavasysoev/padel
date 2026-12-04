const heldCodes = new Set<string>();
const pressedThisFrame = new Set<string>();
const releasedThisFrame = new Set<string>();

/** Keys whose default browser action (scrolling, quick find, etc.) we suppress. */
const blockedCodes = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Slash'];

export function initKeyboard(onAnyKey: () => void): void {
  window.addEventListener('keydown', (event: KeyboardEvent) => {
    if (!heldCodes.has(event.code)) {
      pressedThisFrame.add(event.code);
    }
    heldCodes.add(event.code);
    if (blockedCodes.includes(event.code)) {
      event.preventDefault();
    }
    onAnyKey();
  });
  window.addEventListener('keyup', (event: KeyboardEvent) => {
    heldCodes.delete(event.code);
    releasedThisFrame.add(event.code);
  });
  window.addEventListener('blur', () => {
    heldCodes.clear();
  });
}

/** 1 if any of the keys is held, otherwise 0 — handy for axes. */
export function held(codes: readonly string[]): number {
  return codes.some((code) => heldCodes.has(code)) ? 1 : 0;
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
