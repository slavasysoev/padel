// The pose editor's saving: support/poseEditor.html posts the poses and the gestures, written here
// into their source files, formatted as the rest of the code. Only while `npm start` serves.
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { format, resolveConfig } from 'prettier';
import type { Plugin } from 'vite';
import { savePosesPath } from '../support/savePosesPath.js';

const root = resolve(import.meta.dirname, '..');
const editorNote = '// Written by the pose editor: `npm start`, then /support/poseEditor.html.';

/** Each part of what the editor posts: its file and what comes before its data. */
const files = {
  poses: {
    path: 'src/gfx/character/poses.ts',
    head: [
      editorNote,
      "import type { Poses } from './types.js';",
      '',
      'export const poses: Poses =',
    ],
  },
  gestures: {
    path: 'src/render/players/gestures.ts',
    head: [
      editorNote,
      "import type { Reaction } from '../../game/players/reactions.js';",
      "import type { Gesture } from './reactions.js';",
      '',
      '/** How each reaction to a point looks. */',
      'export const gestures: Record<Reaction, Gesture> =',
    ],
  },
};

type Posted = Record<keyof typeof files, unknown>;

async function writePoseFiles(posted: Posted): Promise<void> {
  for (const [part, { path, head }] of Object.entries(files)) {
    const file = resolve(root, path);
    const source = `${head.join('\n')} ${JSON.stringify(posted[part as keyof Posted])};\n`;
    const options = await resolveConfig(file);
    await writeFile(file, await format(source, { ...options, filepath: file }));
  }
}

export function poseEditorServer(): Plugin {
  return {
    name: 'pose-editor',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(savePosesPath, (request, response) => {
        let body = '';
        request.on('data', (chunk: Buffer) => {
          body += chunk.toString();
        });
        request.on('end', () => {
          writePoseFiles(JSON.parse(body) as Posted).then(
            () => response.end('saved'),
            (error: unknown) => {
              response.statusCode = 500;
              response.end(String(error));
            },
          );
        });
      });
    },
  };
}
