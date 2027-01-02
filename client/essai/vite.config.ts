/* Page d'essai du match (T1464), construite à part : `npm run essai`. C'est l'index.html du jeu avec essai/page.ts à la place de
   main.ts : la page publiée du jeu n'en sait rien. */
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { traduction } from '../src/jeu/vite-textes';
import jeu, { scriptEnFin, scriptsCourts } from '../vite.config';
import { pageDEssai } from './greffe';

const client = path.resolve(__dirname, '..'), partage = path.resolve(client, '../shared/match');
const page = (): Plugin => ({
  name: 'obelisque-page-d-essai',
  transformIndexHtml: { order: 'pre', handler: html => pageDEssai(html, readFileSync(path.join(__dirname, 'ecran.html'), 'utf8')) },
});
// le seul module détourné : le compte des traits (essai/traits.ts)
const compteur = (): Plugin => {
  let pris = false;
  return {
    name: 'obelisque-essai-traits', enforce: 'pre',
    async resolveId(source, importeur, options) {
      if (!importeur?.endsWith('/jeu/match-traits.ts')) return null;
      const r = await this.resolve(source, importeur, { ...options, skipSelf: true });
      if (!r || (r.id !== `${partage}.ts` && r.id !== partage)) return null;
      pris = true;
      return path.join(__dirname, 'traits.ts');
    },
    buildEnd() { if (!pris) throw new Error('T1464 : match-traits.ts n\'importe plus shared/match, les traits ne seraient pas comptés'); },
  };
};
const courte = (): Plugin => ({ name: 'obelisque-essai-courte', transformIndexHtml: { order: 'post', handler: scriptsCourts } });
// après viteSingleFile : le script à la fin
const fin = (): Plugin => ({
  name: 'obelisque-essai-fin', enforce: 'post',
  generateBundle: { order: 'post', handler(_o, lot) { for (const f of Object.values(lot)) if (f.type === 'asset' && f.fileName.endsWith('.html')) f.source = scriptEnFin(String(f.source)); } },
});
export default defineConfig({
  root: client,
  publicDir: false,
  define: jeu.define,
  resolve: jeu.resolve,
  plugins: [compteur(), page(), traduction(), courte(), viteSingleFile(), fin()],
  build: { ...jeu.build, outDir: path.join(__dirname, 'dist'), emptyOutDir: true },
});
