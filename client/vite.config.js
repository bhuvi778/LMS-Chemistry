import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function versionPwaWorker() {
  const buildVersion = Date.now().toString(36);
  const collectPrecacheAssets = (directory) => {
    const indexPath = path.join(directory, 'index.html');
    const indexHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
    const shellAssets = [...indexHtml.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)[^\"]*"/g)]
      .map((match) => match[1]);
    const stableShellFiles = ['/index.html', '/offline.html', '/manifest.webmanifest'];
    return [...new Set([...stableShellFiles, ...shellAssets])].filter((url) =>
      fs.existsSync(path.join(directory, url.replace(/^\//, '')))
    );
  };

  return {
    name: 'version-pwa-worker',
    closeBundle() {
      const workerPath = path.resolve('dist/pwa-sw.js');
      if (!fs.existsSync(workerPath)) return;

      const worker = fs.readFileSync(workerPath, 'utf8');
      // Precache only the app shell. Route chunks, editors, chemistry tools and
      // live-room code are cached on first use instead of being downloaded in
      // the background on every mobile device.
      const precacheAssets = collectPrecacheAssets(path.resolve('dist'));
      fs.writeFileSync(
        workerPath,
        worker
          .replaceAll('__BUILD_VERSION__', buildVersion)
          .replace('__PRECACHE_ASSETS__', JSON.stringify(precacheAssets)),
        'utf8'
      );
    },
  };
}

function pruneExpiredBuildAssets() {
  const assetsPath = path.resolve('dist/assets');
  const retentionMs = 30 * 24 * 60 * 60 * 1000;
  const hashedAsset = /^.+-[A-Za-z0-9_-]{8,}\.(?:js|css)$/;

  return {
    name: 'prune-expired-build-assets',
    closeBundle() {
      if (!fs.existsSync(assetsPath)) return;
      const cutoff = Date.now() - retentionMs;

      for (const entry of fs.readdirSync(assetsPath, { withFileTypes: true })) {
        if (!entry.isFile() || !hashedAsset.test(entry.name)) continue;
        const target = path.join(assetsPath, entry.name);
        if (fs.statSync(target).mtimeMs < cutoff) fs.unlinkSync(target);
      }
    },
  };
}

function readableDist() {
  const distPath = path.resolve('dist');

  const fixPermissions = (directory) => {
    fs.chmodSync(directory, 0o755);
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const target = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        fixPermissions(target);
      } else if (entry.isFile()) {
        fs.chmodSync(target, 0o644);
      }
    }
  };

  return {
    name: 'readable-dist',
    closeBundle() {
      if (fs.existsSync(distPath)) fixPermissions(distPath);
    },
  };
}

function keepCriticalScriptsOutOfRocketLoader() {
  return {
    name: 'cloudflare-critical-script-order',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return html.replace(
          '<script type="module" crossorigin',
          '<script data-cfasync="false" type="module" crossorigin'
        );
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), keepCriticalScriptsOutOfRocketLoader(), pruneExpiredBuildAssets(), versionPwaWorker(), readableDist()],
  worker: { format: 'es' },
  build: {
    // A browser tab can request a lazy chunk from the previous release after a
    // deploy. Retain hashed files temporarily instead of breaking that session.
    emptyOutDir: false,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:5001',
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
