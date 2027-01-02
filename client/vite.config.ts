import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { transformSync } from 'esbuild';
import { traduction } from './src/jeu/vite-textes';
// version écrite dans le rapport copié depuis l'iPhone (jeu/rapport.ts), dans la page et dans version.txt (T317)
const build = (() => { try { return execSync('git rev-parse --short HEAD', { cwd: __dirname }).toString().trim(); } catch { return '?'; } })();
// T94 : Vite pose le script du jeu dans <head>, et il y est mis en ligne (2,8 Mo sur 2,82) : le navigateur ne lisait <body> qu'une fois
// toute la page arrivée et ne peignait rien avant. Le script va à la fin de <body> : l'écran de chargement (index.html) est peint
// dès les premiers octets. Un script de module s'exécute de toute façon après la lecture de la page : l'ordre d'exécution ne change pas.
export function scriptEnFin(html: string): string {
  const a = html.indexOf('<script type="module"'), b = html.indexOf('</script>', a) + 9, fin = html.lastIndexOf('</body>');
  if (a < 0 || b < 9 || fin < b) throw new Error('T94 : script du jeu ou </body> introuvable, l\'écran de chargement ne serait pas peint avant lui');
  // T444 : la longueur du script, pour l'avancement pendant la réception (script « recu » d'index.html)
  const longueur = String(b - 9 - html.indexOf('>', a) - 1);
  return (html.slice(0, a) + html.slice(b, fin)).replace('__LONGUEUR__', longueur) + html.slice(a, b) + '\n' + html.slice(fin);
}
// après viteSingleFile (même ordre « post », rang suivant) : la page porte alors son script en ligne
const scriptApresLaPage = (): Plugin => ({
  name: 'obelisque-script-en-fin', enforce: 'post',
  generateBundle: { order: 'post', handler(_o, lot) { for (const f of Object.values(lot)) if (f.type === 'asset' && f.fileName.endsWith('.html')) f.source = scriptEnFin(String(f.source)); } },
});
// T317 : la page porte sa version, et version.txt à côté d'elle dit celle qui est publiée (scripts « maj » et « recharge » d'index.html)
export const versionPubliee = (id: string): Plugin => ({
  name: 'obelisque-version', apply: 'build',
  transformIndexHtml: html => html.replaceAll("('__BUILD__')", `(${JSON.stringify(id)})`),
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.txt', source: id }); },
});
// T458 : les petits scripts écrits dans index.html sont publiés sans leurs commentaires ni leurs espaces, que Vite laisse tels quels
export const scriptsCourts = (html: string): string =>
  html.replace(/(<script(?: id="[\w-]+")?>)([\s\S]*?)(?=<\/script>)/g, (_, balise: string, js: string) => balise + transformSync(js, { minify: true, target: 'es2020', charset: 'utf8' }).code.trim());
const pageCourte = (): Plugin => ({ name: 'obelisque-scripts-courts', apply: 'build', transformIndexHtml: { order: 'post', handler: scriptsCourts } });
export default defineConfig({
  // T1493 : ESSAI_MATIERE=1 ne sert qu'à la copie privée d'essai de la matière (docs/domaines/lumiere/matiere.md)
  define: { __BUILD__: JSON.stringify(build), __ESSAI__: JSON.stringify(process.env.ESSAI_MATIERE === '1') },
  plugins: [versionPubliee(build), traduction(), pageCourte(), viteSingleFile(), scriptApresLaPage()],
  resolve: { alias: { '@shared': path.resolve(__dirname, '../shared') } },
  server: { fs: { allow: ['..'] }, host: true },
  // T444 : es2022 pour l'attente au premier niveau d'un module (Safari 15, comme WebGL2 : aucun téléphone de moins)
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
