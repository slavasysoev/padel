// The game in headless Chrome, for the scripts that play it: the Vite dev server, a Chrome on it
// and the DevTools protocol to drive the page. CHROME is the path to Chrome.
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** Sends a DevTools protocol command; resolves with its result. */
export type Send = <T>(method: string, params?: object) => Promise<T>;
type Target = { type: string; webSocketDebuggerUrl: string };

const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const root = resolve(import.meta.dirname, '..');
/** How often a starting server or Chrome is asked whether it is up, ms. */
const pollInterval = 200;

export const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Chrome and the server must not outlive the script, even when it exits on the game's failure. */
const children = new Set<ChildProcess>();
process.on('exit', () => {
  children.forEach((child) => child.kill());
});

function track(child: ChildProcess): () => void {
  children.add(child);
  return () => {
    child.kill();
    children.delete(child);
  };
}

/**
 * Starts the Vite dev server at the port; resolves once it answers, with a function stopping it.
 * The dev server one works with may be running: Vite's lock against a second one is bypassed.
 */
export async function startServer(port: number): Promise<() => void> {
  const server = spawn(
    process.execPath,
    [
      join(root, 'node_modules/vite/bin/vite.js'),
      '--port',
      String(port),
      '--strictPort',
      '--bypass-lock',
    ],
    { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] },
  );
  const stop = track(server);
  let hasExited = false;
  server.on('exit', () => {
    hasExited = true;
  });
  for (;;) {
    if (hasExited) {
      throw new Error('the Vite dev server did not start');
    }
    try {
      await fetch(`http://localhost:${port}/`);
      return stop;
    } catch {
      await sleep(pollInterval);
    }
  }
}

/**
 * Opens a headless Chrome, debugged at its own port, on a blank page; resolves with a function
 * sending commands to the page and one closing Chrome. The script exits when the game fails.
 */
export async function openChrome(debugPort: number): Promise<{ send: Send; close: () => void }> {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--mute-audio',
    '--enable-gpu',
    '--use-angle=d3d11',
    '--ignore-gpu-blocklist',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${mkdtempSync(join(tmpdir(), 'padel-chrome-'))}`,
    '--window-size=1280,720',
    'about:blank',
  ]);
  const close = track(chrome);
  let page: Target | undefined;
  while (!page) {
    await sleep(pollInterval);
    try {
      const targets = (await (
        await fetch(`http://127.0.0.1:${debugPort}/json`)
      ).json()) as Target[];
      page = targets.find((target) => target.type === 'page');
      // eslint-disable-next-line no-restricted-syntax -- retried until Chrome is up
    } catch {
      // Chrome is still starting.
    }
  }
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done) => (socket.onopen = done));
  const pending = new Map<number, (result: unknown) => void>();
  socket.onmessage = (event) => {
    const message = JSON.parse(String(event.data));
    // The game failed: there is nothing to measure.
    if (message.method === 'Runtime.exceptionThrown') {
      const { exception, text } = message.params.exceptionDetails;
      console.error(exception?.description ?? text);
      process.exit(1);
    }
    pending.get(message.id)?.(message.result ?? message.error);
  };
  let lastId = 0;
  const send: Send = <T>(method: string, params: object = {}) =>
    new Promise<T>((done) => {
      const id = ++lastId;
      pending.set(id, done as (result: unknown) => void);
      socket.send(JSON.stringify({ id, method, params }));
    });
  await send('Runtime.enable');
  return { send, close };
}

/** Opens the game at the venue; resolves once the page has loaded. */
export async function openGame(send: Send, port: number, theme: string): Promise<void> {
  await send('Page.navigate', { url: `http://localhost:${port}/?theme=${theme}` });
  for (;;) {
    const state = await send<{ result?: { value?: string } }>('Runtime.evaluate', {
      expression: 'document.readyState',
      returnByValue: true,
    });
    if (state.result?.value === 'complete') {
      return;
    }
    await sleep(pollInterval);
  }
}
