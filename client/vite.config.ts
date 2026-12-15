import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';
export default defineConfig({
  plugins: [viteSingleFile()],
  resolve: { alias: { '@shared': path.resolve(__dirname, '../shared') } },
  server: { fs: { allow: ['..'] }, host: true },
  build: { target: 'es2020', chunkSizeWarningLimit: 2000 },
});
