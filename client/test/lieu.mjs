// T361 : contrôle d'acceptation d'un lieu (docs/lieux/controle.md).
//   node test/lieu.mjs <nom> [--json] [--images | --court] [--vue x,y,cap ...] [--net] [--neuf]   (depuis client/ ; sans nom : toutes les zones)
//   --court : cinq vues sans la nuit ; --vue : ses propres vues, à répéter, cap en degrés (0 = est, 90 = vers la Madeleine), une seule sonde
//   --net (T748) : vues à `deviceScaleFactor: 2` (1688 × 780), gardées une à une (qa/lieu/<nom>-net-01.jpg…) : la matière de la planche « noms cachés »
//     (la même chose par `npm run check -- --lieu <nom> --images --net --vue x,y,cap`)
//   --seul (T626) : avec --vue ou --court, le lieu monté sans son parent ni ses enfants : ses vues `repli-*`, et la porte fermée d'un enfant
//   node test/lieu.mjs --raccord <parent> [--porte x,y,nx,ny] [<enfant>] : AVANT de dessiner un raccord (T716) ; sortie 0 possible, 1 à
//     alléger, 3 impossible, 2 erreur ; --paquet <fichier> : un autre paquet du parent (ancienne version sortie de Git)
//   --neuf (d'office pour un paquet v1) : ATTENTION au-dessus de 75 % d'un budget, les passes de détail ont besoin du reste
import path from 'node:path';
import { createServer } from 'vite';

const args = process.argv.slice(2), json = args.includes('--json'), court = args.includes('--court'), neuf = args.includes('--neuf'), seul = args.includes('--seul'), net = args.includes('--net');
// `--vue x,y,cap` ou `--vue=x,y,cap` ; les valeurs ne sont pas des noms de lieux
const libres = [], noms = [], opts = {};
for (let i = 0; i < args.length; i++) {
  if (['--raccord', '--porte', '--paquet'].includes(args[i])) { opts[args[i].slice(2)] = args[++i]; continue; }
  const a = args[i], v = a === '--vue' ? args[++i] : a.startsWith('--vue=') ? a.slice(6) : null;
  if (v !== null) { const n = String(v).split(',').map(Number); if (n.length !== 3 || n.some(Number.isNaN)) { console.error(`--vue attend x,y,cap (mètres, degrés) : ${v}`); process.exit(2); } libres.push(n); }
  else if (!a.startsWith('--')) noms.push(a);
}
const images = args.includes('--images') || court || net || libres.length > 0;
const racine = path.resolve(import.meta.dirname, '..');
// les sources TypeScript, chargées comme vitest les charge
const vite = await createServer({ configFile: false, root: racine, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
  resolve: { alias: { '@shared': path.resolve(racine, '../shared') } } });
let code = 0;
try {
  const L = await vite.ssrLoadModule('/test/lieu/index.mjs');
  const sortie = [];
  if (opts.raccord !== undefined) {
    const { avantRaccord } = await vite.ssrLoadModule('/test/lieu/raccord-avant.mjs');
    const n = opts.porte?.split(',').map(Number);
    if (n && (n.length !== 4 || n.some(Number.isNaN))) throw new Error(`--porte attend x,y,nx,ny : ${opts.porte}`);
    let paquet;
    if (opts.paquet) { const version = Number(/-v(\d+)\.txt$/.exec(opts.paquet)?.[1]); paquet = (await L.charger(opts.raccord, false, { fichier: path.resolve(opts.paquet), version })).paquet; }
    const r = await avantRaccord({ zones: [...L.ZONES, ...L.HORS_JEU], parent: opts.raccord, enfant: noms[0], porte: n && { x: n[0], y: n[1], nx: n[2], ny: n[3] }, paquet });
    console.log(r.lignes.join('\n')); code = r.code;
  } else for (const nom of noms.length ? noms : L.ZONES.map(z => z.nom)) {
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
      const horsJeu = seul || L.HORS_JEU.includes(cat);
      const { planche } = await import('./lieu/images.mjs');
      const p = await planche(racine, L.preparer(cat, (await L.charger(nom)).paquet), { court, libres, net, chemin: horsJeu ? [cat] : L.lignee(cat), horsJeu });
      sortie[sortie.length - 1].images = p;
      if (!json) console.log(`  planche : ${p.fichier} (${p.secondes} s)\n${p.vues.map(v => `    ${v.nom} : ${v.appels} appels, ${v.triangles} triangles`).join('\n')}`);
      if (!json) console.log(`  temps : ${Object.entries(p.temps).map(([n, t]) => `${n} ${t} s`).join(', ')}`);
      if (!json) for (const f of p.nettes) console.log(`  net : ${f}`);
      if (p.erreurs.length) { code = 1; console.log(`  FAIL erreurs de page : ${p.erreurs.slice(0, 3).join(' | ')}`); }
    }
  }
  // le total de la carte est montré, jamais jugé (propriétaire, 26 déc.) : chaque lieu se charge à l'approche
  if (!json && !noms.length && opts.raccord === undefined) {
    let octets = 0, gzip = 0; const tous = [...L.ZONES, ...L.HORS_JEU];
    for (const z of tous) { const { paquet } = await L.charger(z.nom); octets += paquet.octets; gzip += paquet.gzip; }
    console.log(`total de la carte, non jugé : ${tous.length} lieux (${L.HORS_JEU.length} hors jeu), ${octets} octets, ${gzip} téléchargés`);
  }
  if (json) console.log(JSON.stringify(sortie));
} catch (e) { console.error(e.message ?? e); code = 2; } finally { await vite.close(); }
process.exit(code);
