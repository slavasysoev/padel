// Writes the music to assets/music/: renders the songs of music-src/ with Walzer, then encodes them
// to AAC in headless Chrome. Run by `npm run music` (builds first) after changing a song. WALZER is
// the path to a Walzer checkout with its packages installed, CHROME the path to Chrome.
/* global AudioEncoder, AudioData, FileReader, OfflineAudioContext -- of the page, where encodeSongs runs */
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 5198;
const debugPort = 9332;
const bitrate = 128000;

const root = resolve(import.meta.dirname, '..');
const walzerPath = resolve(process.env.WALZER ?? join(root, '../walzer'));
const wavFolder = 'dist/music';
/** A looping song is rendered this many rounds over; the last one is kept. */
const loopRounds = 2;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * Renders a song to a WAV file. A looping song is rendered twice over without a tail, so that the
 * second round, which carries the echoes of the first, joins its own start seamlessly.
 */
function renderSong(name, isLooping) {
  const song = join(root, 'music-src', `${name}.music.js`);
  const tsx = join(walzerPath, 'node_modules/tsx/dist/cli.mjs');
  const args = [tsx, 'scripts/render.ts', song, '--wasm', '--intensity=1'];
  if (isLooping) {
    args.push(`--loops=${loopRounds}`, '--tail=0');
  }
  const result = spawnSync(process.execPath, args, { cwd: walzerPath, stdio: 'inherit' });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  const rendered = join(walzerPath, 'artifacts', `${name}-intensity-1-wasm.wav`);
  copyFileSync(rendered, join(root, wavFolder, `${name}.wav`));
}

/** Runs in the page: the songs as [path, base64 of an AAC stream]; a looping one keeps its second round. */ async function encodeSongs(
  audioBitrate,
  songs,
  folder,
  rounds,
) {
  const { musicFile, musicPlayback } = await import('/dist/config/music.js');
  const aacPacketFrames = 1024;
  const decoder = new OfflineAudioContext(1, 1, musicPlayback.sampleRate);
  const encode = async ([name, isLooping]) => {
    const response = await fetch(`/${folder}/${name}.wav`);
    const buffer = await decoder.decodeAudioData(await response.arrayBuffer());
    const { numberOfChannels, sampleRate } = buffer;
    // An AAC stream is padded to whole packets: a loop that fills them has no silence at its end.
    const loopLength = buffer.length / rounds;
    if (isLooping && loopLength % aacPacketFrames !== 0) {
      throw new Error(
        `${name}: the loop lasts ${loopLength} frames, not whole packets of ${aacPacketFrames}; ` +
          'change its bpm or bars',
      );
    }
    // The encoder blurs the first frames of a stream, so a loop is framed by its own end and start.
    const margin = musicPlayback.loopMargin;
    const length = isLooping ? loopLength + 2 * margin : buffer.length;
    const samplesOf = (channel) => {
      const all = buffer.getChannelData(channel);
      if (!isLooping) {
        return all;
      }
      const loop = all.subarray(loopLength);
      const framed = new Float32Array(length);
      framed.set(loop.subarray(loopLength - margin));
      framed.set(loop, margin);
      framed.set(loop.subarray(0, margin), margin + loopLength);
      return framed;
    };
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
      data.set(samplesOf(channel), channel * length);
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
  return Promise.all(songs.map(encode));
}

const { MusicName, loopingMusic } = await import(
  pathToFileURL(join(root, 'dist/config/music.js')).href
);
const songs = Object.values(MusicName).map((name) => [name, loopingMusic.includes(name)]);
mkdirSync(join(root, wavFolder), { recursive: true });
for (const [name, isLooping] of songs) {
  renderSong(name, isLooping);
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
  expression: `(${encodeSongs})(${bitrate}, ${JSON.stringify(songs)}, "${wavFolder}", ${loopRounds})`,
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
