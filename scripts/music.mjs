// Writes the menu themes to music/: synthesizes them in headless Chrome and encodes them to AAC.
// Run by `npm run music` (builds first) after changing the themes; CHROME is the path to Chrome.
/* global AudioEncoder, AudioData, FileReader -- of the page, where encodeThemes runs */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 5198;
const debugPort = 9332;
const bitrate = 128000;

const root = resolve(import.meta.dirname, '..');
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Runs in the page: the themes as [path, base64 of an AAC stream]. */
async function encodeThemes(audioBitrate) {
  const { MusicName, musicFile, themes } = await import('/dist/config/music.js');
  const { renderTheme } = await import('/dist/audio/renderTheme.js');
  const encode = async (name) => {
    const buffer = await renderTheme(themes[name]);
    const { numberOfChannels, sampleRate, length } = buffer;
    const chunks = [];
    let failure = null;
    const encoder = new AudioEncoder({
      output: (chunk) => {
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        chunks.push(bytes);
      },
      error: (error) => (failure = error),
    });
    encoder.configure({
      codec: 'mp4a.40.2',
      numberOfChannels,
      sampleRate,
      bitrate: audioBitrate,
      aac: { format: 'adts' },
    });
    const data = new Float32Array(length * numberOfChannels);
    for (let channel = 0; channel < numberOfChannels; channel++) {
      data.set(buffer.getChannelData(channel), channel * length);
    }
    encoder.encode(
      new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfChannels,
        numberOfFrames: length,
        timestamp: 0,
        data,
      }),
    );
    await encoder.flush();
    if (failure) {
      throw failure;
    }
    const url = await new Promise((done) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result);
      reader.readAsDataURL(new Blob(chunks));
    });
    return [musicFile(name), url.slice(url.indexOf(',') + 1)];
  };
  return Promise.all(Object.values(MusicName).map(encode));
}

const server = spawn('node', [join(root, 'scripts/serve.mjs')], {
  env: { ...process.env, PORT: String(port) },
});
const chrome = spawn(chromePath, [
  '--headless=new',
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'padel-music-'))}`,
  'about:blank',
]);
/** Chrome and the server must not outlive the script. */
process.on('exit', () => {
  chrome.kill();
  server.kill();
});

const send = await connect();
// Any address of the server will do, as long as the game does not run there.
await send('Page.navigate', { url: `http://localhost:${port}/blank` });
await sleep(500);
const { result, exceptionDetails } = await send('Runtime.evaluate', {
  expression: `(${encodeThemes})(${bitrate})`,
  awaitPromise: true,
  returnByValue: true,
});
if (exceptionDetails) {
  console.error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  process.exit(1);
}
for (const [path, base64] of result.value) {
  const bytes = Buffer.from(base64, 'base64');
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), bytes);
  console.log(`${path}: ${Math.round(bytes.length / 1024)} KB`);
}
process.exit(0);

/** Connects to the page over the DevTools protocol; returns a function sending commands. */
async function connect() {
  let page;
  while (!page) {
    await sleep(200);
    try {
      const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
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
