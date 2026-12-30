/* Page de charge (T1100), construite à part : `npm run charge` → client/charge/dist/.
   C'est l'index.html du jeu, tel quel, avec charge/page.ts à la place de main.ts : la page publiée du jeu n'en sait rien. */
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { cpSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { traduction } from '../src/jeu/vite-textes';
import jeu, { scriptEnFin, scriptsCourts } from '../vite.config';

const client = path.resolve(__dirname, '..'), sortie = path.join(__dirname, 'dist');
const TITRE = 'Test de charge';
const RECHERCHE = 'Page de mesure du jeu Obélisque pour téléphone. Elle ajoute des triangles, des appels de dessin, des pixels puis des ombres à la vraie scène du jeu, et dit à partir de quelle charge l’image passe sous 60 puis sous 30 images par seconde. Les résultats restent sur le téléphone.';

/** Remplace une fois et une seule : si index.html change, la construction s'arrête au lieu de publier une page bancale. */
function mettre(html: string, quoi: RegExp, par: string): string {
  const n = html.match(new RegExp(quoi.source, quoi.flags + 'g'))?.length ?? 0;
  if (n !== 1) throw new Error(`T1100 : ${quoi} trouvé ${n} fois dans index.html`);
  return html.replace(quoi, () => par);
}
export function pageDeCharge(html: string, ecran: string): string {
  let h = mettre(html, /<title>[^<]*<\/title>/, `<title>${TITRE}</title>
<!-- Rien ne sort du téléphone : la page ne peut appeler que les fichiers posés à côté d'elle. -->
<meta http-equiv="Content-Security-Policy" content="connect-src 'self' data: blob:">`);
  h = mettre(h, /<meta name="claude:search"[^>]*>/, `<meta name="claude:search" content="${RECHERCHE}">`);
  // ces deux-là vont chercher la version publiée du jeu et y emmènent : pas ici
  h = mettre(h, /<script id="maj">[\s\S]*?<\/script>\n/, '');
  h = mettre(h, /<script id="recharge">[\s\S]*?<\/script>\n/, '');
  h = mettre(h, /<body class="foot">/, `<body class="foot">\n${ecran}`);
  return mettre(h, /\/src\/main\.ts/, '/charge/page.ts');
}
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
