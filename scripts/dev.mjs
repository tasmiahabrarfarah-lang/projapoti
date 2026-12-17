import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const port = Number(process.env.PORT || 4000);
const healthUrl = `http://127.0.0.1:${port}/api/health`;

async function isServerReady() {
  try {
    const res = await fetch(healthUrl);
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForServer(timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isServerReady()) return true;
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

let serverProc = null;
let viteProc = null;

function shutdown(code = 0) {
  if (viteProc && !viteProc.killed) viteProc.kill();
  if (serverProc && !serverProc.killed) serverProc.kill();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

async function main() {
  const alreadyRunning = await isServerReady();
  if (alreadyRunning) {
    console.log(`[dev] Backend server already running on http://localhost:${port}`);
  } else {
    console.log(`[dev] Starting Projapoti backend server on http://localhost:${port}...`);
    serverProc = spawn(process.execPath, [path.join(rootDir, 'server/index.mjs')], {
      cwd: rootDir,
      stdio: 'inherit',
      env: process.env,
    });

    serverProc.on('exit', (code) => {
      if (code && code !== 0) {
        console.error(`[dev] Backend server exited with code ${code}`);
        shutdown(code);
      }
    });

    const ready = await waitForServer();
    if (!ready) {
      console.error('[dev] Backend server did not become ready in time.');
      shutdown(1);
      return;
    }
  }

  const viteBin = path.join(rootDir, 'node_modules/vite/bin/vite.js');
  viteProc = spawn(process.execPath, [viteBin, ...process.argv.slice(2)], {
    cwd: rootDir,
    stdio: 'inherit',
    env: process.env,
  });

  viteProc.on('exit', (code) => {
    shutdown(code ?? 0);
  });
}

main();
