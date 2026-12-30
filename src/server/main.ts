import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bundleClient } from './bundle.ts';
import { startParty } from './server.ts';
import { games } from '../games/server.ts';

const party = await startParty({
  games,
  port: Number(process.env.PORT) || 4400,
  dataDir: process.env.DATA_DIR ?? fileURLToPath(new URL('../../data', import.meta.url)),
  assets: await bundleClient(),
});

const tv = `http://localhost:${party.port}/tv`;
console.log(`
  Couch Chaos is running.

  TV screen:  ${tv}
  Phones:     ${party.joinUrl()}   (or scan the code on the TV)

  Keep this window open. Press Ctrl+C to stop.
`);

if (!process.env.NO_OPEN) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', tv]]
    : process.platform === 'darwin' ? ['open', [tv]] : ['xdg-open', [tv]];
  spawn(cmd as string, args as string[], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}
