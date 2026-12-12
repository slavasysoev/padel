// The palette on screen: plays the demo in headless Chrome through a whole light cycle of each venue
// and checks that every pixel of the frame is an opaque color of the palette. Run by
// `npm run palette`: each venue in turn, or only THEME=club or station. Prints the colors off the
// palette, the pixels of each and when into the cycle they were seen; fails if there are any.
// The demo shows the menu over the match.
import { openChrome, openGame, sleep, startServer } from './browser.js';

const themes = process.env.THEME ? [process.env.THEME] : ['club', 'station'];
const port = 5197;
const debugPort = 9343;
/** How often the frame is checked, ms. */
const checkInterval = 250;
/** How long the game may take to start once the page has loaded, ms. */
const startWait = 3000;
const topCount = 12;

/** A color off the palette: 'rrggbbaa', how many pixels of it were seen, and first when, s. */
type OffColor = { color: string; pixels: number; at: number };

const stopServer = await startServer(port);
let offColorCount = 0;
try {
  for (const [index, theme] of themes.entries()) {
    offColorCount += await check(theme, debugPort + index);
  }
} finally {
  stopServer();
}
process.exit(offColorCount > 0 ? 1 : 0);

/** Plays the demo at the venue through its light cycle; prints the colors off the palette. */
async function check(theme: string, chromeDebugPort: number): Promise<number> {
  const { send, close } = await openChrome(chromeDebugPort);
  try {
    await openGame(send, port, theme);
    await sleep(startWait);
    const offColors = await send<{ result: { value: OffColor[] } }>('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      // tsx wraps named functions in `__name`, which the page does not have.
      expression: `const __name = (target) => target; (${checkFrames.toString()})(${JSON.stringify(theme)}, ${checkInterval})`,
    });
    const found = offColors.result.value;
    console.log(`=== ${theme}: ${found.length} colors off the palette`);
    found
      .sort((first, second) => second.pixels - first.pixels)
      .slice(0, topCount)
      .forEach(({ color, pixels, at }) => {
        console.log(
          `  #${color}  ${String(pixels).padStart(9)} pixels, first at ${at.toFixed(1)} s`,
        );
      });
    return found.length;
  } finally {
    close();
  }
}

/**
 * Runs in the page: checks the frame every `interval` ms through the venue's light cycle; resolves
 * with the colors off the palette. The game's modules come from the dev server, the same the game runs.
 */
async function checkFrames(theme: string, interval: number): Promise<OffColor[]> {
  const paletteUrl = '/src/config/palette.ts';
  const stateUrl = '/src/game/state.ts';
  const themeUrl = `/src/render/themes/${theme}.ts`;
  const { palette } = (await import(paletteUrl)) as typeof import('../src/config/palette.js');
  const { matchState } = (await import(stateUrl)) as typeof import('../src/game/state.js');
  const themeModule = (await import(themeUrl)) as Record<
    string,
    import('../src/render/themes/theme.js').Theme
  >;
  const { period } = themeModule[`${theme}Theme`].lightCycle;
  const opaque = 0xff;
  /** The palette's colors as the canvas's pixels read: 0xAABBGGRR, little-endian. */
  const paletteWords = new Set(
    Object.values(palette)
      .flat()
      .map((color) => {
        const value = parseInt(color.slice(1), 16);
        const [red, green, blue] = [16, 8, 0].map((shift) => (value >> shift) & opaque);
        return ((opaque << 24) | (blue << 16) | (green << 8) | red) >>> 0;
      }),
  );
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  const found = new Map<number, OffColor>();
  const elapsed = () => matchState.time - matchState.startTime;
  while (elapsed() < period) {
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const words = new Uint32Array(data.buffer);
    const at = elapsed();
    for (const word of words) {
      if (paletteWords.has(word)) {
        continue;
      }
      const offColor = found.get(word);
      if (offColor) {
        offColor.pixels++;
      } else {
        const bytes = [0, 8, 16, 24].map((shift) => (word >>> shift) & opaque);
        const color = bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('');
        found.set(word, { color, pixels: 1, at });
      }
    }
    await new Promise((done) => setTimeout(done, interval));
  }
  return [...found.values()];
}
