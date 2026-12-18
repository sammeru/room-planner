import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps asset paths relative so the build works from any folder or host.
export default defineConfig({
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  // The 3D view (three.js) is a separate chunk of about 640 kB, loaded only when opened.
  build: { chunkSizeWarningLimit: 700 },
});
