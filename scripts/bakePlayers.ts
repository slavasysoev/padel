// Prints the drafts of the players' sheets: scripts/playerSheets.ts, loaded through Vite, which
// the game's modules need. Run by `npm run players`.
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { bakePlayers } = (await server.ssrLoadModule('/scripts/playerSheets.ts')) as {
    bakePlayers: () => Promise<void>;
  };
  await bakePlayers();
} finally {
  await server.close();
}
