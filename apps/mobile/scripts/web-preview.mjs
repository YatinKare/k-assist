#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import {
  closeSync,
  createReadStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  statSync,
  unlinkSync,
  writeSync,
} from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mobileDir = path.resolve(__dirname, '..');
const worktreeHash = createHash('sha1').update(mobileDir).digest('hex').slice(0, 10);
const worktreeMetroTmp = path.join(tmpdir(), `kassist-metro-${worktreeHash}`);
const lockPath = path.join(tmpdir(), 'kassist-web-preview.lock');

function loadPublicSupabaseEnv() {
  const env = { ...process.env };
  const localEnv = path.join(mobileDir, '.env');
  if (existsSync(localEnv)) {
    for (const line of readFileSync(localEnv, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && !env[match[1]]) {
        env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
      }
    }
  }
  const privateConfig = path.join(homedir(), '.config/k-assist/supabase.json');
  if (existsSync(privateConfig)) {
    try {
      const cfg = JSON.parse(readFileSync(privateConfig, 'utf8'));
      if (!env.EXPO_PUBLIC_SUPABASE_URL && cfg.url) {
        env.EXPO_PUBLIC_SUPABASE_URL = cfg.url;
      }
      if (!env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY && cfg.publishableKey) {
        env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = cfg.publishableKey;
      }
    } catch {
      // Ignore malformed optional local config.
    }
  }
  return env;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p));
}

function isPidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function acquireLock(timeoutMs = 180_000) {
  const start = Date.now();
  while (true) {
    try {
      const fd = openSync(lockPath, 'wx');
      writeSync(fd, String(process.pid));
      closeSync(fd);
      return () => {
        try {
          unlinkSync(lockPath);
        } catch {
          // Ignore already removed lock.
        }
      };
    } catch (err) {
      if (err && err.code !== 'EEXIST') throw err;
      try {
        const holderPid = Number(readFileSync(lockPath, 'utf8').trim());
        if (!holderPid || !isPidAlive(holderPid)) {
          unlinkSync(lockPath);
          continue;
        }
      } catch {
        // Retry if lock disappeared mid-read.
      }
      if (Date.now() - start > timeoutMs) {
        throw new Error(`Timed out waiting for ${lockPath}`);
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

const args = process.argv.slice(2);
const mode = args[0] === 'screenshot' ? 'screenshot' : 'dev';
const baseEnv = loadPublicSupabaseEnv();
mkdirSync(worktreeMetroTmp, { recursive: true });

if (mode === 'dev') {
  const port = process.env.EXPO_WEB_PORT || String(await getFreePort());
  console.log(`[k-assist web] Starting Expo Web on http://127.0.0.1:${port}`);
  const child = spawn(
    'pnpm',
    ['exec', 'expo', 'start', '--web', '--port', port, '--max-workers', '1'],
    {
      cwd: mobileDir,
      env: { ...baseEnv, TMPDIR: worktreeMetroTmp },
      stdio: 'inherit',
    },
  );
  child.on('exit', (code) => process.exit(code ?? 0));
} else {
  const outIdx = args.indexOf('--out');
  const outPath = path.resolve(outIdx !== -1 && args[outIdx + 1] ? args[outIdx + 1] : 'web-preview.png');
  const chrome = findChrome();
  if (!chrome) {
    console.error('No Chrome/Chromium binary found. Set CHROME_BIN to capture screenshots.');
    process.exit(1);
  }

  const releaseLock = await acquireLock();
  const runDir = mkdtempSync(path.join(tmpdir(), 'kassist-web-shot-'));
  const exportDir = path.join(runDir, 'dist');
  const chromeProfile = path.join(runDir, 'chrome');
  mkdirSync(chromeProfile, { recursive: true });

  try {
    execFileSync(
      'pnpm',
      ['exec', 'expo', 'export', '--platform', 'web', '--no-minify', '--output-dir', exportDir, '--max-workers', '2'],
      {
        cwd: mobileDir,
        env: { ...baseEnv, TMPDIR: worktreeMetroTmp },
        stdio: 'inherit',
      },
    );

    const mime = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.ttf': 'font/ttf',
      '.json': 'application/json',
      '.svg': 'image/svg+xml',
    };

    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let filePath = path.join(exportDir, urlPath === '/' ? 'index.html' : urlPath);
      if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
        filePath = path.join(exportDir, 'index.html');
      }
      res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream' });
      createReadStream(filePath).pipe(res);
    });

    await new Promise((resolve, reject) => {
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        const child = spawn(
          chrome,
          [
            '--headless=new',
            '--disable-gpu',
            '--no-sandbox',
            '--disable-dev-shm-usage',
            `--user-data-dir=${chromeProfile}`,
            '--window-size=393,852',
            '--force-device-scale-factor=2',
            '--virtual-time-budget=6000',
            `--screenshot=${outPath}`,
            `http://127.0.0.1:${port}/`,
          ],
          { stdio: 'inherit' },
        );
        const timer = setTimeout(() => {
          child.kill('SIGKILL');
          server.close();
          reject(new Error('Chrome screenshot timed out after 25s'));
        }, 25000);
        child.on('exit', (code) => {
          clearTimeout(timer);
          server.close();
          if (code === 0) resolve();
          else reject(new Error(`Chrome exited with code ${code}`));
        });
      });
    });
    console.log(`[k-assist web] Saved screenshot: ${outPath}`);
  } finally {
    rmSync(runDir, { recursive: true, force: true });
    releaseLock();
  }
}
