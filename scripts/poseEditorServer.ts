// The pose editor's saving: support/poseEditor.html posts the poses, the gestures and the casts,
// written here into their JSON files, formatted as the rest of the code. Only while `npm start`
// serves.
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { format, resolveConfig } from 'prettier';
import type { Plugin } from 'vite';
import { savePosesPath } from '../support/savePosesPath.js';

const root = resolve(import.meta.dirname, '..');

/** The file of each part of what the editor posts. */
const files = {
  poses: 'src/gfx/character/poses.json',
  gestures: 'src/render/players/gestures.json',
  casts: 'src/render/players/castPoses.json',
};

type Posted = Record<keyof typeof files, unknown>;

async function writePoseFiles(posted: Posted): Promise<void> {
  for (const [part, path] of Object.entries(files)) {
    const file = resolve(root, path);
    const options = await resolveConfig(file);
    const source = JSON.stringify(posted[part as keyof Posted]);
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
