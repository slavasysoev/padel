import { initAudio } from './audio/context.js';
import { loadMusic } from './audio/music.js';
import { Arena, arenaChoices } from './config/arenas.js';
import { physicsClock } from './config/physics.js';
import { startDemo } from './game/match/match.js';
import { canContinue } from './game/match/menu.js';
import { displayState, matchState, menuState } from './game/state.js';
import { update } from './game/match/update.js';
import { initCanvas } from './gfx/canvas.js';
import { endFrame, initKeyboard } from './input/keyboard.js';
import { isCrowdSeated } from './render/crowd/crowdArrival.js';
import { render } from './render/render.js';
import { openStands } from './render/crowd/stands.js';

const millisecondsPerSecond = 1000;

const chosenArena = new URLSearchParams(location.search).get('theme');
if (chosenArena !== null) {
  const chosenIndex = arenaChoices.findIndex((arena) => arena === chosenArena);
  if (chosenIndex < 0) {
    throw new Error(`unknown theme ${chosenArena}: ${Object.values(Arena).join(', ')}`);
  }
  menuState.arenaIndex = chosenIndex;
}

initCanvas('game');
initKeyboard(initAudio);

// A hidden tab or a minimized window pauses a running match; P resumes it.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !menuState.isOpen && canContinue()) {
    matchState.isPaused = true;
  }
});

let lastFrameTime = 0;
function frame(now: number): void {
  // The first rAF frame timestamp can be earlier than performance.now() on load — deltaTime must not be < 0.
  const deltaTime = Math.max(
    0,
    Math.min(physicsClock.maxFrameDeltaTime, (now - lastFrameTime) / millisecondsPerSecond),
  );
  lastFrameTime = now;
  update(deltaTime);
  render();
  // The intro waits for the crowd, which only the drawing knows about.
  displayState.isCrowdSeated = isCrowdSeated();
  endFrame();
  requestAnimationFrame(frame);
}
openStands();
void loadMusic();
startDemo();
lastFrameTime = performance.now();
requestAnimationFrame(frame);
