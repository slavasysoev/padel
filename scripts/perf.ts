// Rendering performance: plays the demo in headless Chrome and prints the frame times and a CPU
// profile — the functions that take the most time, and who calls fillRect and drawImage.
// Run by `npm run perf`, on the Vite dev server: each venue in turn, or only THEME=club or station.
// The demo shows the menu over the match.
// THROTTLE=4 slows the CPU down that many times (a weak laptop); WARMUP=32000 waits that many ms
// before measuring (the club's night is 31–48 s into its cycle); DURATION is how long to
// measure, ms; CHROME is the path to Chrome.
import { openChrome, openGame, sleep, startServer } from './browser.js';

const throttle = Number(process.env.THROTTLE ?? 1);
const warmup = Number(process.env.WARMUP ?? 4000);
const duration = Number(process.env.DURATION ?? 12000);
const themes = process.env.THEME ? [process.env.THEME] : ['club', 'station'];
const port = 5199;
const debugPort = 9333;
/** Profiler sampling interval, μs. */
const samplingInterval = 200;
/** Frames longer than this, ms, are counted as dropped. */
const slowFrame = 20;
const topCount = 18;
const callerDepth = 3;

type CallFrame = { functionName: string; url: string; lineNumber: number };
type ProfileNode = { id: number; callFrame: CallFrame; children?: number[] };
type Profile = { nodes: ProfileNode[]; samples: number[] };
const stopServer = await startServer(port);
try {
  for (const [index, theme] of themes.entries()) {
    await measure(theme, debugPort + index);
  }
} finally {
  stopServer();
}

/** Plays the demo at the venue in a new Chrome, debugged at its own port; prints the results. */
async function measure(theme: string, chromeDebugPort: number): Promise<void> {
  const { send, close } = await openChrome(chromeDebugPort);
  try {
    await send('Emulation.setCPUThrottlingRate', { rate: throttle });
    await openGame(send, port, theme);
    await sleep(warmup);
    await send('Profiler.enable');
    await send('Profiler.setSamplingInterval', { interval: samplingInterval });
    await send('Profiler.start');
    const frames = await send<{ result: { value: number[] } }>('Runtime.evaluate', {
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
    const { profile } = await send<{ profile: Profile }>('Profiler.stop');
    console.log(`=== ${theme}`);
    printFrames(frames.result.value.slice(1));
    printProfile(profile);
  } finally {
    close();
  }
}

function printFrames(times: number[]): void {
  const sorted = [...times].sort((first, second) => first - second);
  const quantile = (share: number) => sorted[Math.floor(share * (sorted.length - 1))].toFixed(1);
  const fps = (sorted.length / (duration / 1000)).toFixed(1);
  const slow = sorted.filter((time) => time > slowFrame).length;
  console.log(
    `throttle ×${throttle}: ${fps} fps; frame p50 ${quantile(0.5)}, p95 ${quantile(0.95)}, ` +
      `p99 ${quantile(0.99)}, max ${quantile(1)} ms; over ${slowFrame} ms: ${slow} of ${sorted.length}`,
  );
}

function printProfile(profile: Profile): void {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parents = new Map<number, number>();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) {
      parents.set(child, node.id);
    }
  }
  const samplesByNode = new Map<number, number>();
  for (const id of profile.samples) {
    samplesByNode.set(id, (samplesByNode.get(id) ?? 0) + 1);
  }
  const share = (count: number) =>
    `${((100 * count) / profile.samples.length).toFixed(1).padStart(5)}%`;
  const nameOf = (node: ProfileNode) => {
    const { functionName, url, lineNumber } = node.callFrame;
    const file = url.split('/').slice(-2).join('/');
    return `${functionName || '(anonymous)'} ${file}:${lineNumber + 1}`;
  };

  const parentOf = (id: number) => nodes.get(parents.get(id) ?? -1);
  const selfTime = new Map<string, number>();
  const callers = new Map<string, number>();
  for (const [id, count] of samplesByNode) {
    const node = nodes.get(id);
    if (!node) {
      continue;
    }
    const name = nameOf(node);
    selfTime.set(name, (selfTime.get(name) ?? 0) + count);
    if (node.callFrame.functionName === 'fillRect' || node.callFrame.functionName === 'drawImage') {
      const chain = [node.callFrame.functionName];
      for (
        let caller = parentOf(id);
        caller && chain.length <= callerDepth;
        caller = parentOf(caller.id)
      ) {
        chain.push(nameOf(caller));
      }
      const key = chain.join(' <- ');
      callers.set(key, (callers.get(key) ?? 0) + count);
    }
  }
  const printTop = (title: string, counts: Map<string, number>) => {
    console.log(title);
    [...counts]
      .sort((first, second) => second[1] - first[1])
      .slice(0, topCount)
      .forEach(([name, count]) => console.log(`  ${share(count)}  ${name}`));
  };
  printTop('Self time, share of all samples:', selfTime);
  printTop('Who calls fillRect and drawImage:', callers);
}
