import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { mountBackend } from './server/backend.js';

/**
 * Dev-only plugin: mounts the same backend (playlist + icon cache) that the
 * production server uses, so dev and prod behave identically.
 */
function localBackend() {
  return {
    name: 'local-backend',
    configureServer(server) {
      const dataDir = path.resolve(process.cwd(), 'data');
      mountBackend(server.middlewares, dataDir);
    },
  };
}

export default defineConfig({
  plugins: [react(), localBackend()],
});
