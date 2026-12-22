import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';
import { execSync } from 'node:child_process';
// version écrite dans le rapport copié depuis l'iPhone (jeu/rapport.ts)
const build = (() => { try { return execSync('git rev-parse --short HEAD', { cwd: __dirname }).toString().trim(); } catch { return '?'; } })();
export default defineConfig({
  define: { __BUILD__: JSON.stringify(build) },
  plugins: [viteSingleFile()],
  resolve: { alias: { '@shared': path.resolve(__dirname, '../shared') } },
  server: { fs: { allow: ['..'] }, host: true },
  build: { target: 'es2020', chunkSizeWarningLimit: 2000 },
});
