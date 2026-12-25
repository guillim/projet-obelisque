// T361 : contrôle d'acceptation d'un lieu (docs/lieux/controle.md).
//   node test/lieu.mjs <nom> [--json] [--images | --court] [--vue x,y,cap ...] [--neuf]   (depuis client/ ; sans nom : toutes les zones)
//   --court : cinq vues sans la nuit ; --vue : ses propres vues, à répéter, cap en degrés (0 = est, 90 = vers la Madeleine), une seule sonde
//   --neuf (d'office pour un paquet v1) : ATTENTION au-dessus de 75 % d'un budget, les passes de détail ont besoin du reste
import path from 'node:path';
import { createServer } from 'vite';

const args = process.argv.slice(2), json = args.includes('--json'), court = args.includes('--court'), neuf = args.includes('--neuf');
// `--vue x,y,cap` ou `--vue=x,y,cap` ; les valeurs ne sont pas des noms de lieux
const libres = [], noms = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i], v = a === '--vue' ? args[++i] : a.startsWith('--vue=') ? a.slice(6) : null;
  if (v !== null) { const n = String(v).split(',').map(Number); if (n.length !== 3 || n.some(Number.isNaN)) { console.error(`--vue attend x,y,cap (mètres, degrés) : ${v}`); process.exit(2); } libres.push(n); }
  else if (!a.startsWith('--')) noms.push(a);
}
const images = args.includes('--images') || court || libres.length > 0;
const racine = path.resolve(import.meta.dirname, '..');
// les sources TypeScript, chargées comme vitest les charge
const vite = await createServer({ configFile: false, root: racine, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
  resolve: { alias: { '@shared': path.resolve(racine, '../shared') } } });
let code = 0;
try {
  const L = await vite.ssrLoadModule('/test/lieu/index.mjs');
  const sortie = [];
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
    const pleins = neuf || cat.version === 1 ? Object.entries(regles).filter(([, r]) => r.taux > 0.75) : [];
    sortie[sortie.length - 1].pleins = pleins.map(([id]) => id);
    if (!json) for (const [id, r] of pleins) console.log(`ATTENTION ${id} : ${Math.round(100 * r.taux)} % du budget (au plus 75 % pour un premier paquet) ; alléger maintenant`);
    if (images) {
      const horsJeu = L.HORS_JEU.includes(cat);
      const { planche } = await import('./lieu/images.mjs');
      const p = await planche(racine, L.preparer(cat, (await L.charger(nom)).paquet), { court, libres, chemin: horsJeu ? [cat] : L.lignee(cat), horsJeu });
      sortie[sortie.length - 1].images = p;
      if (!json) console.log(`  planche : ${p.fichier} (${p.secondes} s)\n${p.vues.map(v => `    ${v.nom} : ${v.appels} appels, ${v.triangles} triangles`).join('\n')}`);
      if (p.erreurs.length) { code = 1; console.log(`  FAIL erreurs de page : ${p.erreurs.slice(0, 3).join(' | ')}`); }
    }
  }
  if (json) console.log(JSON.stringify(sortie));
} catch (e) { console.error(e.message ?? e); code = 2; } finally { await vite.close(); }
process.exit(code);
