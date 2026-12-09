// Rendering performance: plays the demo in headless Chrome and prints the frame times and a CPU
// profile — the functions that take the most time, and who calls fillRect and drawImage.
// Run by `npm run perf`, on the Vite dev server: each venue in turn, or only THEME=club, station or
// city. The demo shows the menu over the match.
// THROTTLE=4 slows the CPU down that many times (a weak laptop); WARMUP=32000 waits that many ms
// before measuring (the club's night is 31–48 s into its cycle); DURATION is how long to
// measure, ms; CHROME is the path to Chrome.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const throttle = Number(process.env.THROTTLE ?? 1);
const warmup = Number(process.env.WARMUP ?? 4000);
const duration = Number(process.env.DURATION ?? 12000);
const themes = process.env.THEME ? [process.env.THEME] : ['club', 'station', 'city'];
const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 5199;
const debugPort = 9333;
/** Profiler sampling interval, μs. */
const samplingInterval = 200;
/** Frames longer than this, ms, are counted as dropped. */
const slowFrame = 20;
const topCount = 18;
const callerDepth = 3;

const root = resolve(import.meta.dirname, '..');
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const server = spawn(
  process.execPath,
  [join(root, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort'],
  { cwd: root },
);
/** Chrome and the server must not outlive the script, even when it exits on the game's failure. */
const children = new Set([server]);
process.on('exit', () => {
  children.forEach((child) => child.kill());
});
try {
  for (const [index, theme] of themes.entries()) {
    await measure(theme, debugPort + index);
  }
} finally {
  server.kill();
}

/** Plays the demo at the venue in a new Chrome, debugged at its own port; prints the results. */
async function measure(theme, chromeDebugPort) {
  const chrome = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${chromeDebugPort}`,
    `--user-data-dir=${mkdtempSync(join(tmpdir(), 'padel-perf-'))}`,
    '--window-size=1280,720',
    'about:blank',
  ]);
  children.add(chrome);
  try {
    const send = await connect(chromeDebugPort);
    await send('Runtime.enable');
    await send('Emulation.setCPUThrottlingRate', { rate: throttle });
    await send('Page.navigate', { url: `http://localhost:${port}/?theme=${theme}` });
    await sleep(warmup);
    await send('Profiler.enable');
    await send('Profiler.setSamplingInterval', { interval: samplingInterval });
    await send('Profiler.start');
    const frames = await send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `new Promise((done) => {
        const times = [];
        let last = performance.now();
        const end = last + ${duration};
        const tick = (now) => {
          times.push(now - last);
          last = now;
          now < end ? requestAnimationFrame(tick) : done(times);
        };
        requestAnimationFrame(tick);
      })`,
    });
    const { profile } = await send('Profiler.stop');
    console.log(`=== ${theme}`);
    printFrames(frames.result.value.slice(1));
    printProfile(profile);
  } finally {
    chrome.kill();
    children.delete(chrome);
  }
}

/** Connects to the page over the DevTools protocol; returns a function sending commands. */
async function connect(chromeDebugPort) {
  let page;
  while (!page) {
    await sleep(200);
    try {
      const targets = await (await fetch(`http://127.0.0.1:${chromeDebugPort}/json`)).json();
      page = targets.find((target) => target.type === 'page');
    } catch {
      // Chrome is still starting.
    }
  }
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done) => (socket.onopen = done));
  const pending = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    // The game failed: there is nothing to measure.
    if (message.method === 'Runtime.exceptionThrown') {
      const { exception, text } = message.params.exceptionDetails;
      console.error(exception?.description ?? text);
      process.exit(1);
    }
    pending.get(message.id)?.(message.result ?? message.error);
  };
  let lastId = 0;
  return (method, params = {}) =>
    new Promise((done) => {
      const id = ++lastId;
      pending.set(id, done);
      socket.send(JSON.stringify({ id, method, params }));
    });
}

function printFrames(times) {
  const sorted = [...times].sort((first, second) => first - second);
  const quantile = (share) => sorted[Math.floor(share * (sorted.length - 1))].toFixed(1);
  const fps = (sorted.length / (duration / 1000)).toFixed(1);
  const slow = sorted.filter((time) => time > slowFrame).length;
  console.log(
    `throttle ×${throttle}: ${fps} fps; frame p50 ${quantile(0.5)}, p95 ${quantile(0.95)}, ` +
      `p99 ${quantile(0.99)}, max ${quantile(1)} ms; over ${slowFrame} ms: ${slow} of ${sorted.length}`,
  );
}

function printProfile(profile) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parents = new Map();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) {
      parents.set(child, node.id);
    }
  }
  const samplesByNode = new Map();
  for (const id of profile.samples) {
    samplesByNode.set(id, (samplesByNode.get(id) ?? 0) + 1);
  }
  const share = (count) => `${((100 * count) / profile.samples.length).toFixed(1).padStart(5)}%`;
  const nameOf = (node) => {
    const { functionName, url, lineNumber } = node.callFrame;
    const file = url.split('/').slice(-2).join('/');
    return `${functionName || '(anonymous)'} ${file}:${lineNumber + 1}`;
  };

  const selfTime = new Map();
  const callers = new Map();
  for (const [id, count] of samplesByNode) {
    const node = nodes.get(id);
    const name = nameOf(node);
    selfTime.set(name, (selfTime.get(name) ?? 0) + count);
    if (node.callFrame.functionName === 'fillRect' || node.callFrame.functionName === 'drawImage') {
      const chain = [node.callFrame.functionName];
      for (
        let caller = nodes.get(parents.get(id));
        caller && chain.length <= callerDepth;
        caller = nodes.get(parents.get(caller.id))
      ) {
        chain.push(nameOf(caller));
      }
      const key = chain.join(' <- ');
      callers.set(key, (callers.get(key) ?? 0) + count);
    }
  }
  const printTop = (title, counts) => {
    console.log(title);
    [...counts]
      .sort((first, second) => second[1] - first[1])
      .slice(0, topCount)
      .forEach(([name, count]) => console.log(`  ${share(count)}  ${name}`));
  };
  printTop('Self time, share of all samples:', selfTime);
  printTop('Who calls fillRect and drawImage:', callers);
}
