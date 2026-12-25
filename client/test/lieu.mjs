// T351 : contrôle d'acceptation d'un lieu (docs/lieux/controle.md).
//   node test/lieu.mjs <nom> [--json] [--images]        (depuis client/ ; sans nom : toutes les zones)
import path from 'node:path';
import { createServer } from 'vite';

const args = process.argv.slice(2), json = args.includes('--json'), images = args.includes('--images');
const racine = path.resolve(import.meta.dirname, '..');
// les sources TypeScript, chargées comme vitest les charge
const vite = await createServer({ configFile: false, root: racine, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
  resolve: { alias: { '@shared': path.resolve(racine, '../shared') } } });
let code = 0;
try {
  const L = await vite.ssrLoadModule('/test/lieu/index.mjs');
  const noms = args.filter(a => !a.startsWith('--')), sortie = [];
  for (const nom of noms.length ? noms : L.ZONES.map(z => z.nom)) {
    const t0 = performance.now(), { cat, paquet } = await L.charger(nom);
    const regles = L.juger(nom, L.controler(L.preparer(cat, paquet)), L.EXCEPTIONS);
    const faux = Object.values(regles).filter(r => !r.ok).length, secondes = Math.round((performance.now() - t0) / 100) / 10;
    if (faux) code = 1;
    sortie.push({ zone: nom, ok: !faux, secondes, regles });
    if (!json) {
      console.log(`${nom} v${cat.version} : ${faux ? `FAIL (${faux} règle${faux > 1 ? 's' : ''})` : 'OK'} en ${secondes} s`);
      for (const [id, r] of Object.entries(regles)) {
        console.log(`  ${r.ok ? r.connu ? 'CONNU' : 'OK   ' : 'FAIL '} ${id} : ${r.mesure}`);
        if (r.connu) console.log(`        ${r.connu.raison}`);
        if (!r.ok) console.log(`        points : ${r.points.map(p => `(${p.x}, ${p.y})${p.note ? ` ${p.note}` : ''}`).join(' ; ') || '-'}\n        à faire : ${r.aide}`);
      }
    }
    if (images) {
      const { planche } = await import('./lieu/images.mjs');
      const p = await planche(racine, L.preparer(cat, (await L.charger(nom)).paquet));
      sortie[sortie.length - 1].images = p;
      if (!json) console.log(`  planche : ${p.fichier} (${p.secondes} s)\n${p.vues.map(v => `    ${v.nom} : ${v.appels} appels, ${v.triangles} triangles`).join('\n')}`);
      if (p.erreurs.length) { code = 1; console.log(`  FAIL erreurs de page : ${p.erreurs.slice(0, 3).join(' | ')}`); }
    }
  }
  if (json) console.log(JSON.stringify(sortie));
} catch (e) { console.error(e.message ?? e); code = 2; } finally { await vite.close(); }
process.exit(code);
