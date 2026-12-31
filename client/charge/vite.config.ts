/* Page de charge (T1100), construite à part : `npm run charge` → client/charge/dist/.
   C'est l'index.html du jeu, tel quel, avec charge/page.ts à la place de main.ts : la page publiée du jeu n'en sait rien. */
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { cpSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { traduction } from '../src/jeu/vite-textes';
import jeu, { scriptEnFin, scriptsCourts } from '../vite.config';
import { pageDeCharge } from './greffe';

const client = path.resolve(__dirname, '..'), sortie = path.join(__dirname, 'dist');
const page = (): Plugin => ({
  name: 'obelisque-page-de-charge',
  transformIndexHtml: { order: 'pre', handler: (html) => pageDeCharge(html, readFileSync(path.join(__dirname, 'ecran.html'), 'utf8')) },
});
const courte = (): Plugin => ({ name: 'obelisque-charge-courte', transformIndexHtml: { order: 'post', handler: scriptsCourts } });
// après viteSingleFile : le script à la fin, et les paquets de photos et de personnes à côté (pas les quartiers, 88 Mo)
const fin = (): Plugin => ({
  name: 'obelisque-charge-fin', enforce: 'post',
  generateBundle: { order: 'post', handler(_o, lot) { for (const f of Object.values(lot)) if (f.type === 'asset' && f.fileName.endsWith('.html')) f.source = scriptEnFin(String(f.source)); } },
  closeBundle() { cpSync(path.join(client, 'public/tex'), path.join(sortie, 'tex'), { recursive: true }); },
});
export default defineConfig({
  root: client,
  publicDir: false,
  define: jeu.define,
  resolve: jeu.resolve,
  plugins: [page(), traduction(), courte(), viteSingleFile(), fin()],
  build: { ...jeu.build, outDir: sortie, emptyOutDir: true },
});
