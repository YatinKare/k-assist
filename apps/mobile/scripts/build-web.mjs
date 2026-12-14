#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mobileDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(mobileDir, '..', '..');
const distDir = path.join(mobileDir, 'dist');
const worktreeHash = createHash('sha1').update(mobileDir).digest('hex').slice(0, 10);
const worktreeMetroTmp = path.join(tmpdir(), `kassist-metro-${worktreeHash}`);

function loadPublicSupabaseEnv() {
  const env = { ...process.env };
  const localEnv = path.join(mobileDir, '.env');
  if (existsSync(localEnv)) {
    for (const line of readFileSync(localEnv, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*(EXPO_PUBLIC_[A-Z0-9_]+)\s*=\s*(.*)\s*$/);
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
      // Ignore optional local config parse issues
    }
  }

  if (!env.EXPO_PUBLIC_SUPABASE_URL || !env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
      'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY are required for production web builds.',
    );
  }
  // Never pass service role / management tokens into client bundling
  delete env.SUPABASE_SERVICE_ROLE_KEY;
  delete env.SUPABASE_ACCESS_TOKEN;
  delete env.SUPABASE_DB_PASSWORD;
  return env;
}

const baseEnv = loadPublicSupabaseEnv();
mkdirSync(worktreeMetroTmp, { recursive: true });

console.log('[k-assist web] Exporting production Expo Web bundle...');
execFileSync(
  'pnpm',
  ['exec', 'expo', 'export', '--platform', 'web', '--output-dir', distDir, '--clear', '--max-workers', '2'],
  {
    cwd: mobileDir,
    env: { ...baseEnv, TMPDIR: worktreeMetroTmp, NODE_ENV: 'production' },
    stdio: 'inherit',
  },
);

// Copy brand icons into dist/ for clean favicons & iOS Home Screen icon
const marketingStatic = path.join(repoRoot, 'apps/marketing/static');
for (const file of ['favicon.svg', 'favicon.png', 'apple-touch-icon.png']) {
  const src = path.join(marketingStatic, file);
  if (existsSync(src)) {
    copyFileSync(src, path.join(distDir, file));
  }
}

// Enhance dist/index.html with title, theme-color, icons, and mobile-Safari 100dvh viewport polish
const indexPath = path.join(distDir, 'index.html');
if (existsSync(indexPath)) {
  let html = readFileSync(indexPath, 'utf8');
  html = html.replace(/<title>.*?<\/title>/i, '<title>K-Assist — Your Life in Korea, Made Easier</title>');
  const extraHead = `
    <meta name="theme-color" content="#2F63E8" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="K-Assist" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="192x192" href="/favicon.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <style>
      html, body, #root {
        height: 100%;
        min-height: 100dvh;
        margin: 0;
        padding: 0;
        background-color: #F7F6F2;
        overscroll-behavior-y: none;
        -webkit-text-size-adjust: 100%;
      }
      input, textarea, select {
        font-size: 16px;
      }
    </style>
  `;
  if (!html.includes('apple-touch-icon')) {
    html = html.replace('</head>', `${extraHead}\n  </head>`);
  }
  if (!html.includes('viewport-fit=cover')) {
    html = html.replace(
      /content="width=device-width,\s*initial-scale=1[^"]*"/i,
      'content="width=device-width, initial-scale=1, viewport-fit=cover"',
    );
  }
  writeFileSync(indexPath, html, 'utf8');
}

console.log(`[k-assist web] Production web bundle ready at ${distDir}`);
