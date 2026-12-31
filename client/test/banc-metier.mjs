// T776 (docs/lieux/devantures-hd.md, « Un métier sans adresse ») : le dedans d'un métier, dans le jeu, derrière une devanture neutre.
//   node test/banc-metier.mjs <métier> [--sortie dossier]     # planche <dossier>/banc-<métier>.jpg (qa/ par défaut), code 1 s'il y a un défaut
// Tout se passe dans une copie temporaire du dépôt (dossier et port à part : plusieurs bancs à la fois) ; rien n'est écrit dans le jeu.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { lancer } from './navigateur.mjs';

const DEPOT = fileURLToPath(new URL('../..', import.meta.url)), CLIENT = path.join(DEPOT, 'client'), [LIEU, CLE] = ['malesherbes', 'paulino'];
const args = process.argv.slice(2), k = args.indexOf('--sortie'), sortie = path.resolve(k < 0 ? path.join(DEPOT, 'qa') : args.splice(k, 2)[1]), metier = args[0];
if (!metier || !fs.existsSync(path.join(DEPOT, 'tools/lieux/commun', `metier_${metier}.py`))) { console.error('usage : node test/banc-metier.mjs <métier> [--sortie dossier]'); process.exit(2); }

const mesure = spawnSync('python3', [path.join(DEPOT, 'tools/lieux/commun/banc_metier.py'), metier], { stdio: 'inherit', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `banc-${metier}-`));
let serveur, navigateur, code = mesure.status ?? 1;
try {
  const copier = d => fs.cpSync(path.join(DEPOT, d), path.join(tmp, d), { recursive: true, filter: s => !/__pycache__|[/\\](node_modules|dist|dist-cdn|data)$/.test(s) });
  ['tools/lieux', 'tools/map', 'shared', 'client/src', 'client/public', 'client/index.html', 'client/vite.config.ts', 'client/tsconfig.json', 'client/package.json'].forEach(copier);
  fs.symlinkSync(path.join(CLIENT, 'node_modules'), path.join(tmp, 'client/node_modules'), 'dir');
  const lire = f => JSON.parse(fs.readFileSync(path.join(tmp, f), 'utf8')), ecrire = (f, t) => fs.writeFileSync(path.join(tmp, f), t);
  const F = `tools/lieux/${LIEU}/fiche.json`, fiche = lire(F), p = fiche.paquet.pres.find(q => q.cle === CLE);
  Object.assign(p, { metier, version: 1 }); ecrire(F, JSON.stringify(fiche, null, 2) + '\n');
  // ni l'ancien paquet de l'adresse ni celui du métier : ils se cuisent du module tel qu'il est
  for (const f of fs.readdirSync(path.join(tmp, 'client/public/zones'))) if (f.startsWith(`${LIEU}-pres-${CLE}-`) || f.startsWith(`metier-${metier}-`)) fs.rmSync(path.join(tmp, 'client/public/zones', f));
  const M = 'tools/lieux/commun/metiers.json', metiers = lire(M);
  if (!metiers[metier]) ecrire(M, JSON.stringify({ ...metiers, [metier]: { version: 1 } }));
  ecrire(`tools/lieux/${LIEU}/pres.py`, `import os\nimport banc_metier as B\nimport metier_${metier} as M\nPROF = M.PROF\nRECETTES = {'${CLE}': (B.recette(M, M.DEMOS[os.environ['BANC_DEMO']], ${p.haut}), M.HAUT)}\n`);

  // le jeu bâtit une devanture par tranches de quelques millisecondes : sous le rendu logiciel, à une image par seconde ou moins, des
  // minutes. La copie (elle seule) la bâtit d'un trait.
  const Z = 'client/src/zones/zones.ts', avant = 'performance.now() - t0 >= tranche) break; } }\n    catch (err) { raterPres';
  const zones = fs.readFileSync(path.join(tmp, Z), 'utf8');
  if (!zones.includes(avant)) throw new Error('le chantier des devantures a changé dans zones.ts : à reprendre dans banc-metier.mjs');
  ecrire(Z, zones.replace(avant, avant.replace('>= tranche', '>= 2000')));

  // cadre : le milieu de la façade, sa normale vers la rue ; en repère du jeu (x, y), rendu en (x, hauteur, -y)
  const vues = [['1-face-3m', 3, 0], ['2-45deg-3m', 3, Math.PI / 4], ['3-8m', 8, 0], ['4-11m', 11.5, 0]], images = [];
  for (const demo of ['etroite', 'large']) {
    try { execFileSync('python3', [path.join(tmp, 'tools/lieux/lieu.py'), LIEU, '--pres'], { stdio: 'pipe', env: { ...process.env, LIEUX_RACINE: tmp, BANC_DEMO: demo, PYTHONDONTWRITEBYTECODE: '1' } }); }
    catch (e) { console.error(`${demo} : la boutique ne se bâtit pas\n${e.stderr}${e.stdout}`); code = 1; continue; }
    serveur ??= await (await createServer({ root: path.join(tmp, 'client'), configFile: path.join(tmp, 'client/vite.config.ts'), cacheDir: path.join(tmp, 'vite'), logLevel: 'error', server: { port: 0, host: '127.0.0.1', fs: { strict: false }, watch: null, hmr: false } })).listen();
    navigateur ??= await lancer();
    const ctx = await navigateur.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage(), erreurs = [];
    page.on('pageerror', e => erreurs.push(String(e)));
    await page.goto(`http://127.0.0.1:${serveur.httpServer.address().port}/?zones=1#test`);
    await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
    await page.evaluate(() => { window.__game.garde(false); document.getElementById('go').click(); });
    await page.waitForFunction(() => window.__game.started(), null, { timeout: 180000 });
    // le joueur dans la rue, à 11,8 m, derrière la plus lointaine des vues : la devanture se montre à 12 m
    const lieu = { x: p.x + 11.8 * p.nx, y: p.y + 11.8 * p.ny };
    // toutes les adresses HD sont au bout d'une chaîne de rues : le jeu les ouvre comme à une téléportation (`allerZones`)
    const raison = await page.evaluate(async q => {
      for (const e of document.body.children) if (e.tagName !== 'CANVAS') e.style.visibility = 'hidden';
      const z = await import('/src/jeu/zones.ts'); window.__game.setWalker({ ...q, vx: 0, vy: 0 });
      const panne = await z.allerZones(q.x, q.y, { x: 0, y: 0 }, () => new Promise(r => setTimeout(r, 100))); z.lacherCible(); return panne && panne.technique;
    }, lieu);
    if (raison) { console.error(`${demo} : le lieu ${LIEU} ne s'ouvre pas : ${raison}`); code = 1; await ctx.close(); continue; }
    // une page `#test` n'a pas de boucle d'animation : sans cet appel, le chantier de la devanture reste où `allerZones` l'a laissé (T1062)
    const etat = () => page.evaluate(async ([l, c]) => { (await import('/src/jeu/zones.ts')).imageDesZones(true, false, false); window.__game.run(2); window.__game.render(true); const z = window.__game.zones().zones.find(q => q.nom === l); return { zone: z?.etat, ...z?.pres?.find(q => q.cle === c) }; }, [LIEU, CLE]);
    let e; for (const fin = Date.now() + 420000; Date.now() < fin;) { e = await etat(); if (e.montree || e.etat === 'echec') break; await page.waitForTimeout(100); }
    if (!e.montree) { console.error(`${demo} : la devanture ne se montre pas (${JSON.stringify(e)})`); code = 1; await ctx.close(); continue; }
    for (const [nom, d, a] of vues) {
      const nx = p.nx * Math.cos(a) - p.ny * Math.sin(a), ny = p.nx * Math.sin(a) + p.ny * Math.cos(a), f = path.join(tmp, `${nom}-${demo}.jpg`);
      await page.evaluate(v => window.__game.shot(...v), [p.x + d * nx, 1.65, -(p.y + d * ny), p.x, 1.5, -p.y, 50]);
      await page.screenshot({ path: f, type: 'jpeg', quality: 90, timeout: 240000 }); images.push(f);
    }
    if (erreurs.length) { console.error(`${demo} : erreurs de page : ${erreurs.join(' | ')}`); code = 1; }
    await ctx.close();
  }
  if (images.length) {
    const planche = path.join(tmp, 'planche');
    fs.mkdirSync(planche); const l = images.sort().map((f, i) => { const g = path.join(planche, `${metier}-${path.basename(f)}`); fs.renameSync(f, g); return g; });
    const dit = execFileSync('node', [path.join(CLIENT, 'test/sheet.mjs'), ...l, '--cols', '2', '--width', '1400'], { cwd: CLIENT, encoding: 'utf8' });
    const faite = dit.match(/\S+\.jpg/)?.[0]; fs.mkdirSync(sortie, { recursive: true }); const but = path.join(sortie, `banc-${metier}.jpg`);
    fs.renameSync(path.resolve(CLIENT, faite), but); console.log('planche : ' + but);
  }
} finally {
  await navigateur?.close(); await serveur?.close(); fs.rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
