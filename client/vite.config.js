import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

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

export default defineConfig({
  plugins: [react(), readableDist()],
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
