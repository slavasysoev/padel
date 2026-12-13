/// <reference types="vite/client" />
import { initAudio } from './audio/context.js';
import { updateCrowd } from './audio/crowd.js';
import { updateAudio } from './audio/cues.js';
import { loadMusic } from './audio/music.js';
import { Arena, arenaChoices } from './config/arenas.js';
import { physicsClock } from './config/physics.js';
import { startDemo } from './game/match/match.js';
import { canContinue } from './game/match/menu.js';
import { matchState, menuState } from './game/state.js';
import { update } from './game/match/update.js';
import { initCanvas } from './gfx/canvas.js';
import { picturesLoaded } from './gfx/pictures.js';
import { readFrameInput } from './input/controls.js';
import { endFrame, initKeyboard } from './input/keyboard.js';
import { millisecondsPerSecond } from './utils/math.js';
import { render } from './render/render.js';
import { openStands } from './render/crowd/stands.js';

/**
 * One export of each module that holds what is set up once: the match, the audio graph, the crowd.
 * A hot update re-runs the changed modules and the ones importing them, up to this one; a new copy of
 * any of these would lose the match or leave the old sounds playing, so the page reloads instead.
 */
const setUpOnce = [matchState, initAudio, loadMusic, updateCrowd, openStands];

function start(isHotUpdate: boolean): void {
  const listeners = new AbortController();
  if (!isHotUpdate) {
    const chosenArena = new URLSearchParams(location.search).get('theme');
    if (chosenArena !== null) {
      const chosenIndex = arenaChoices.findIndex((arena) => arena === chosenArena);
      if (chosenIndex < 0) {
        throw new Error(`unknown theme ${chosenArena}: ${Object.values(Arena).join(', ')}`);
      }
      menuState.arenaIndex = chosenIndex;
    }
  }

  initCanvas('game', listeners.signal);
  initKeyboard(initAudio, listeners.signal);

  // A hidden tab or a minimized window pauses a running match; P resumes it.
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && !menuState.isOpen && canContinue()) {
        matchState.isPaused = true;
      }
    },
    { signal: listeners.signal },
  );

  let lastFrameTime = performance.now();
  let frameRequest = 0;
  function frame(now: number): void {
    // The first rAF frame timestamp can be earlier than performance.now() on load — deltaTime must not be < 0.
    const deltaTime = Math.max(
      0,
      Math.min(physicsClock.maxFrameDeltaTime, (now - lastFrameTime) / millisecondsPerSecond),
    );
    lastFrameTime = now;
    update(deltaTime, readFrameInput());
    updateAudio(deltaTime);
    render();
    endFrame();
    frameRequest = requestAnimationFrame(frame);
  }
  if (!isHotUpdate) {
    void loadMusic();
    startDemo();
  }
  frameRequest = requestAnimationFrame(frame);

  if (import.meta.hot) {
    import.meta.hot.dispose((data: { setUpOnce?: unknown[] }) => {
      listeners.abort();
      cancelAnimationFrame(frameRequest);
      data.setUpOnce = setUpOnce;
    });
  }
}

if (import.meta.hot) {
  import.meta.hot.accept();
}
// Vite types the data as `any`; it is empty on the first run.
const hotData: unknown = import.meta.hot?.data;
const previousSetUp =
  hotData instanceof Object && 'setUpOnce' in hotData ? hotData.setUpOnce : undefined;
const isHotUpdate = Array.isArray(previousSetUp);
if (isHotUpdate && previousSetUp.some((value, index) => value !== setUpOnce[index])) {
  location.reload();
} else {
  // The game shows up with the first crowd in the stands: until then — the page's background.
  void Promise.all([picturesLoaded(), isHotUpdate ? null : openStands()]).then(() => {
    start(isHotUpdate);
  });
}
