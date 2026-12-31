// T720b : contrôle du raccord de deux lieux voisins (docs/lieux/controle.md, « Raccord »).
//   npm run raccord -- <parent> <enfant> [--sans-bati] [--images] [--ref=<git>] [--tout]   (depuis client/ ; --tout : les défauts déjà sur `ref` bloquent aussi)
//   Rebâtit l'enfant puis le parent jusqu'à ce que rien ne change, juge la porte sans navigateur, finit par une ligne par contrôle ; code 1 si l'un échoue, 2 si l'outil n'a pas pu juger.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, fork, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { reference } from './lieu/reference.mjs';

const ICI = fileURLToPath(import.meta.url), racine = path.resolve(import.meta.dirname, '..'), depot = path.resolve(racine, '..'), PAQUETS = path.join(racine, 'public/zones');
const args = process.argv.slice(2), option = n => args.includes(n), valeur = (n, d) => args.find(a => a.startsWith(n + '='))?.slice(n.length + 1) ?? d;
const VITESSES = [8, 14], ENSEMBLE = 3;

/** Charge un module d'essai comme vitest le charge ; `banc` : sans monter les copies (elles veulent une carte graphique), chaque paquet décompressé une fois. */
async function ouvrir(banc = false) {
  const remplacer = (code, de, par) => { if (!code.includes(de)) throw new Error(`raccord.mjs : « ${de} » a disparu, corriger \`ouvrir\``); return code.replace(de, par); };
  const plugins = banc ? [{ name: 'banc', enforce: 'pre', transform(code, id) {
    if (id.endsWith('/src/zones/inst.ts')) return remplacer(code, 'export function monterCopies(', 'export function monterCopies() { return { mailles: [], geometries: [], maj() {} }; }\nfunction copiesDuJeu(');
    if (id.endsWith('/src/zones/paquet.ts')) return remplacer(code, 'export async function decompresser(', 'const vus = new Map();\nexport async function decompresser(f) { const k = f.length + \':\' + f[9]; if (!vus.has(k)) vus.set(k, await decompresserVrai(f)); return vus.get(k); }\nasync function decompresserVrai(');
  } }] : [];
  return createServer({ configFile: false, root: racine, logLevel: 'error', appType: 'custom', plugins, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true }, resolve: { alias: { '@shared': path.join(depot, 'shared') } } });
}
/** Ce que `brancher` attend de vitest, en vrai. */
const faussaire = { stubGlobal: (n, v) => Object.defineProperty(globalThis, n, { value: v, configurable: true, writable: true }), spyOn: (o, n) => ({ mockImplementation: f => { o[n] = f; } }) };

/** Les travaux, chacun dans son processus : ils rendent { id: { ok, mesure, points, aide } }. */
const TRAVAUX = {
  /** Le contrôle d'un lieu (lieu.mjs) : une ligne pour ses budgets, une pour le reste. */
  async lieu(vite, un, autre, nom) {
    const L = await vite.ssrLoadModule('/test/lieu/index.mjs'), { cat, paquet } = await L.charger(nom), R = Object.entries(L.juger(nom, L.controler(L.preparer(cat, paquet)), L.EXCEPTIONS)), sortie = {};
    for (const [id, budget] of [[`budgets ${nom}`, true], [`lieu ${nom}`, false]]) {
      const S = R.filter(([k]) => k.startsWith('budget-') === budget), faux = S.filter(([, r]) => !r.ok), connus = S.filter(([, r]) => r.connu).map(([k]) => k);
      sortie[id] = { ok: !faux.length, valeur: faux.reduce((t, [, r]) => t + (r.taux ?? r.valeur ?? 0), 0), points: faux.map(([k, r]) => `${k} : ${r.mesure} ${r.points.slice(0, 4).map(p => `(${p.x} ; ${p.y})`).join(' ')}`), aide: `node test/lieu.mjs ${nom} dit quoi faire règle par règle`,
        mesure: budget ? S.filter(([k]) => /octets|triangles|appels|textures/.test(k)).map(([k, r]) => `${k.slice(7)} ${Math.round(100 * r.taux)} %`).join(', ') : `${S.length - faux.length} règles tenues sur ${S.length}${connus.length ? `, exceptions connues : ${connus.join(', ')}` : ''}` };
    }
    return sortie;
  },
  async porte(vite, un, autre, cle) {
    const { charger } = await vite.ssrLoadModule('/test/lieu/index.mjs'), M = await vite.ssrLoadModule('/test/lieu/passage.mjs'), p = M.portesEntre(un, autre).find(q => q.cle === cle);
    return M.controlerPorte(p, await charger(p.a), await charger(p.b)).r;
  },
  async trajet(vite, un, autre, cle, sens) {
    const { charger, lignee, ZONES } = await vite.ssrLoadModule('/test/lieu/index.mjs'), M = await vite.ssrLoadModule('/test/lieu/passage.mjs'), T = await vite.ssrLoadModule('/test/t550-conduite.mjs'), V = await vite.ssrLoadModule('/test/porte-voiture.mjs');
    const p = M.portesEntre(un, autre).find(q => q.cle === cle), sims = M.monterDuo(await charger(p.a), await charger(p.b)), sortie = {}, aller = sens === 'aller';
    const [de, vers] = aller ? [p.a, p.b] : [p.b, p.a], cat = ZONES.find(z => z.nom === de);
    T.H.etapes = 2700; T.brancher(faussaire);
    // chaque lieu de la chaîne : 20 m après sa porte, puis une halte au bout le plus loin, le temps que le précédent se ferme
    const bout = z => z.aire.flatMap(([x, y, , h, a = 0]) => [1, -1].map(q => [x - q * (h - 4) * Math.sin(a * Math.PI / 180), y + q * (h - 4) * Math.cos(a * Math.PI / 180)])).reduce((m, q) => (Math.hypot(q[0] - z.x, q[1] - z.y) > Math.hypot(m[0] - z.x, m[1] - z.y) ? q : m));
    const chaine = [...lignee(cat).slice(0, -1).flatMap(z => [[...V.depuis(z.nom, 20, 0), z.nom], [...bout(z), z.nom, 26]]), de];
    for (const pied of [false, true]) {
      if (!pied && !p.voiture) continue;
      const C = M.chemin(p, sims, pied, M.recul(p)); if (!C) continue;
      const L = aller ? C.slice() : C.slice().reverse(), rang = aller ? C.porte : C.length - 1 - C.porte;
      for (const v of pied ? [6] : VITESSES) {
        const A = pied ? L.map(() => v) : M.allures(L, v), pts = L.slice(0, rang + 51).map((q, i) => [...M.versPorte(p, ...q), A[i]]).filter((_, i) => i % 2 === 0), id = `${pied ? 'à pied' : `voiture ${v} m/s`}, ${de} → ${vers}`;
        const t = await V.passer({ nom: p, vers, chaine, points: pts, v: pied ? v : A[0], pied }), j = M.jugerTrajet(t, v);
        sortie[id] = { ok: !j.points.length, ...j, mesure: `${t.deja ? `${vers} déjà ouvert au départ, à ${Math.hypot(...pts[0].slice(0, 2)).toFixed(0)} m : ouverture non jugée` : (t.ouverte === null ? 'jamais ouvert' : `ouvert à ${t.ouverte.toFixed(0)} m de la porte`)}, façade lointaine ${Number.isFinite(t.pres) ? `à ${t.pres.toFixed(0)} m au plus près` : 'jamais dessinée'}, ${t.lieux} lieux chargés`,
          aide: 'choc ou arrêt : dégager ce point ; ouvert trop tard ou façade proche : `retourA`, `cedeA` au catalogue, ou reculer la coupe des fronts (fiche.md, « Raccord à une porte en biais »)' };
      }
    }
    return sortie;
  },
};
if (process.send) {
  const [travail, ...q] = args, dit = console.log; console.log = (...a) => dit(...a);
  let code = 0; const horloge = performance.now.bind(performance), t0 = horloge();
  try { const vite = await ouvrir(travail === 'trajet'), r = await TRAVAUX[travail](vite, ...q); await new Promise(ok => process.send({ r, s: (horloge() - t0) / 1000 }, ok)); } catch (e) { code = 2; await new Promise(ok => process.send({ erreur: String(e.stack ?? e).slice(0, 700) }, ok)); }
  process.exit(code);
}

const [un, autre] = args.filter(a => !a.startsWith('--')), git = (...a) => spawnSync('git', a, { cwd: depot, encoding: 'utf8' }), bilan = [], debut = Date.now(), depuisDebut = () => `${Math.round((Date.now() - debut) / 1000)} s`;
if (!autre) { console.error('usage : npm run raccord -- <parent> <enfant> [--sans-bati] [--images] [--ref=<git>]'); process.exit(2); }
const vite = await ouvrir(), M = await vite.ssrLoadModule('/test/lieu/passage.mjs').catch(e => { console.error(e); process.exit(2); });
const arreter = (m, code) => { console.error(m); return vite.close().then(() => process.exit(code)); };
let portes; try { portes = M.portesEntre(un, autre); } catch (e) { await arreter(e.message, 2); }
const [A, B] = [portes[0].a, portes[0].b], tirets = n => new RegExp(`^${n}(-(${fs.readdirSync(path.join(depot, 'tools/lieux')).join('|')})(-[a-z]+)?|-pres-[a-z0-9]+)?-v\\d+\\.txt$`);
const fiche = n => JSON.parse(fs.readFileSync(path.join(depot, 'tools/lieux', n, 'fiche.json'), 'utf8')).paquet;
/** Les paquets vivants d'un lieu : le sien et ses annexes, à la version de la fiche : { fichier: contenu }. */
const paquets = n => { const f = fiche(n), noms = new Set([`${n}-v${f.version}.txt`, ...(f.annexes ?? []).map(a => `${n}-${a.voisin}${a.porte ? `-${a.porte}` : ''}-v${a.version}.txt`), ...(f.pres ?? []).map(d => `${n}-pres-${d.cle}-v${d.version}.txt`)]); return Object.fromEntries(fs.readdirSync(PAQUETS).filter(q => tirets(n).test(q) && noms.has(q)).map(q => [q, fs.readFileSync(path.join(PAQUETS, q), 'latin1')])); };

// la référence se choisit avant de rebâtir : un paquet refait salit le dossier, et le code fusionné ne se reconnaîtrait plus (B1065)
const json = option('--json'), { ref, nom: nomRef } = json ? { ref: null } : reference(git, valeur('--ref'));
// 1. rebâtir, l'enfant d'abord, jusqu'à ce que plus rien ne bouge (`lieu.py --tours`, T717)
if (!option('--sans-bati')) {
  const etat = () => ({ ...paquets(A), ...paquets(B) }), changes = (a, b) => Object.keys(b).filter(f => a[f] !== b[f]), t = Date.now(), depart = etat();
  const batir = (...o) => { const q = spawnSync('python3', [path.join(depot, 'tools/lieux/lieu.py'), B, A, ...o], { cwd: depot, encoding: 'utf8', maxBuffer: 1 << 28 }); return { code: q.status, texte: (q.stdout + q.stderr).trim() }; };
  const q = batir('--tours'), finis = etat(), neufs = changes(depart, finis), instable = q.texte.includes('à refaire');
  // au-dessus du plafond d'octets : `budgets` le dira
  if (q.code && !instable && !q.texte.includes('AU-DESSUS DU PLAFOND')) await arreter(`FAIL bâti :\n${q.texte.split('\n').slice(-6).join('\n').slice(-1200)}\nPas de relevé dans ce dossier de travail ? python3 tools/lieux/lieu.py ${B} ${A} --releve ; déjà bâti : --sans-bati`, 1);
  const points = [], mesure = `${neufs.length ? `changés : ${neufs.join(', ')}` : 'aucun paquet changé'}, en ${Math.round((Date.now() - t) / 1000)} s`;
  if (instable) {
    // un bâti de plus : ce qui bouge encore est ce qui oscille
    batir(); const apres = etat(), P = await vite.ssrLoadModule('/src/zones/paquet.ts'), lire = async (x, f) => P.lirePaquet(await P.decompresser(P.deBase64(x)), { nom: f.replace(/-v\d+\.txt$/, ''), version: +f.match(/-v(\d+)\.txt$/)[1] });
    for (const f of changes(finis, apres)) points.push(`${f} : ${finis[f] ? M.ecartsPaquet(await lire(finis[f], f), await lire(apres[f], f)).slice(0, 12).join(', ') : 'nouveau'}`);
  }
  bilan.push(['bâti', { ok: !instable, mesure: instable ? `ne se stabilise pas ; ${mesure}` : `stable ; ${mesure}`, points, aide: 'chaque côté copie ces maillages dans l\'autre : figer la zone copiée (`voisin`, `repli`) d\'un des deux' }]);
}
// 2. un paquet publié sous un nom ne change plus : comparé à la référence (`lieu/reference.mjs`)
if (!json) { const points = [];
  if (ref) for (const f of [...Object.keys(paquets(A)), ...Object.keys(paquets(B))]) { const q = git('rev-parse', '-q', '--verify', `${ref}:client/public/zones/${f}`); if (q.status === 0 && q.stdout.trim() !== git('hash-object', `client/public/zones/${f}`).stdout.trim()) points.push(f); }
  bilan.push(['versions', ref ? { ok: !points.length, points, mesure: points.length ? `même nom que sur ${nomRef}, contenu différent : ${points.length}` : `aucun paquet de ${nomRef} changé sous le même nom`, aide: 'monter `paquet.version` (ou `version` de l\'annexe) dans la fiche, puis rebâtir' } : { ok: null, mesure: `${nomRef} : inconnu ici, rien à comparer`, points: [] }]); }

// 3. les contrôles, chacun dans son processus, trois à la fois
const taches = [...portes.flatMap(p => [['porte', p.cle], ['trajet', p.cle, 'aller'], ['trajet', p.cle, 'retour']]), ['lieu', A], ['lieu', B]], rendus = [], durees = []; let suivante = 0;
/** Les mêmes contrôles sur `ref`, avec les outils d'ici : ses fichiers dans un dossier à part. Null si `ref` n'a pas cette porte. */
function surRef(ref) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'raccord-'));
  try {
    execFileSync('bash', ['-c', 'git archive "$1" client shared server tools | tar x -C "$2"', '-', ref, d], { cwd: depot });
    fs.cpSync(path.join(racine, 'test'), path.join(d, 'client/test'), { recursive: true }); fs.symlinkSync(fs.realpathSync(path.join(racine, 'node_modules')), path.join(d, 'client/node_modules'));
    const q = spawnSync('node', ['test/raccord.mjs', un, autre, '--sans-bati', '--json'], { cwd: path.join(d, 'client'), encoding: 'utf8', maxBuffer: 1 << 28 });
    return q.status === 2 ? null : Object.fromEntries(JSON.parse(q.stdout));
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
const lancer = ([travail, ...q]) => new Promise(ok => { const e = fork(ICI, [travail, un, autre, ...q], { cwd: racine, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] }); let recu = null, err = ''; e.stderr.on('data', d => { err += d; }); e.on('message', m => { recu = m; }); e.on('close', () => ok(recu ?? { erreur: err.slice(-600) || 'processus perdu' })); });
await Promise.all(Array.from({ length: ENSEMBLE }, async () => { while (suivante < taches.length) { const i = suivante++; rendus[i] = await lancer(taches[i]); durees[i] = `${taches[i].join(' ')} ${rendus[i].s?.toFixed(0) ?? '?'} s`; } }));
let casse = false;
rendus.forEach((q, i) => { const [travail, cle] = taches[i], pre = travail !== 'lieu' && portes.length > 1 ? `[${cle}] ` : ''; if (q.erreur) { casse = true; bilan.push([taches[i].join(' '), { ok: false, mesure: 'l\'outil a échoué', points: [q.erreur], aide: 'pas un défaut du lieu : lire l\'erreur' }]); } else for (const [id, r] of Object.entries(q.r)) bilan.push([pre + id, r]); });

if (json) { await vite.close(); console.log(JSON.stringify(bilan)); process.exit(casse ? 2 : 0); }
// un défaut que la référence a déjà, sans qu'il empire, ne bloque pas cette livraison
if (!option('--tout') && bilan.some(([id, r]) => r.ok === false && !['bâti', 'versions'].includes(id)) && ref) { const la = surRef(ref); if (la) for (const [id, r] of bilan) if (M.dejaLa(r, la[id])) r.deja = true; }

// 4. à la demande, une planche par porte, prise dans un seul navigateur
if (option('--images')) for (const p of portes) {
  const L = await vite.ssrLoadModule('/test/lieu/index.mjs'), { planche } = await import('./lieu/images.mjs'), a = await L.charger(p.a), b = await L.charger(p.b), C = M.chemin(p, M.monterDuo(a, b), !p.voiture), deg = h => h * 180 / Math.PI;
  if (!C) continue;
  // à `m` m de la porte le long du chemin (négatif : avant), le regard tourné de `biais` degrés
  const vue = (m, biais, nom) => { const i = Math.max(0, Math.min(C.length - 1, C.porte + Math.round(m / 2))); return [...C[i], M.cap(C, i) + biais * Math.PI / 180, nom]; };
  const fermees = [vue(-72, 0, 'fermée, face, 72 m'), vue(-66, 22, 'fermée, biais, 66 m')].map(([x, y, h, nom]) => [nom, x, y, h]), libres = [vue(-45, 0, 'ouverte, face, 45 m'), vue(-20, 25, 'ouverte, biais, 20 m'), vue(0, -25, 'sur la porte'), vue(18, 180, 'retour, 18 m'), vue(45, 205, 'retour, biais, 45 m'), vue(70, 180, 'retour, 70 m')].map(([x, y, h, nom]) => [x, y, deg(h), nom]);
  const t = Date.now(), q = await planche(racine, L.preparer(b.cat, b.paquet), { fermees, libres, porte: p, ...(p.lien ? { chemin: [...L.lignee(a.cat), b.cat] } : { chemin: [a.cat, b.cat], seuls: [p.a, p.b] }) });
  const dossier = path.join(depot, 'qa/raccord'), f = path.join(dossier, `${p.cle}.jpg`), avant = path.join(dossier, `${p.cle}-avant.jpg`); fs.mkdirSync(dossier, { recursive: true });
  if (fs.existsSync(f)) fs.renameSync(f, avant); fs.renameSync(q.fichier, f);
  let suite = ''; if (fs.existsSync(avant)) { const s = execFileSync('node', ['test/sheet.mjs', avant, f, '--cols', '1', '--width', '1500'], { cwd: racine, encoding: 'utf8' }); suite = ` ; avant (en haut) et après : ${s.trim().split('\n').at(-1)}`; }
  const lourdes = q.vues.filter(v => v.appels > 150 || v.triangles > 350000).map(v => `${v.nom} : ${v.appels} appels, ${v.triangles} triangles`);
  bilan.push([`images ${p.cle}`, { ok: !q.erreurs.length && !lourdes.length, points: [...q.erreurs.slice(0, 3), ...lourdes], aide: 'plus de 150 appels ou 350 000 triangles : `sansPlace`, `portee`, ou alléger', mesure: `${f}${suite} ; au pire ${Math.max(...q.vues.map(v => v.appels))} appels, ${Math.max(...q.vues.map(v => v.triangles))} triangles ; ${Math.round((Date.now() - t) / 1000)} s ; à regarder : l'outil ne juge pas l'aspect` }]);
}
await vite.close();

// 5. le bilan
console.log(`\nRaccord ${A} – ${B} (${portes.length} porte${portes.length > 1 ? 's' : ''}), en ${depuisDebut()} [${durees.join(', ')}]`);
const ligne = (titre, L) => console.log(`       ${titre} : ${L.slice(0, 6).join(' ; ')}${L.length > 6 ? ` ; et ${L.length - 6} autres` : ''}`);
for (const [id, r] of bilan) {
  const avis = r.avis?.length > 0;
  console.log(`${r.ok === null ? '--  ' : r.ok ? avis ? 'AVIS' : 'OK  ' : r.deja ? 'DÉJÀ' : 'FAIL'} ${id} : ${r.mesure}`);
  if (r.ok === false) ligne(r.deja ? `déjà sur ${nomRef}, pas pire` : 'où', r.points);
  if (avis) ligne('avis', r.avis);
  if (r.ok === false) console.log(`       à faire : ${r.aide}`);
}
const nb = f => bilan.filter(([, r]) => f(r)).length, faux = nb(r => r.ok === false && !r.deja), deja = nb(r => r.deja), avis = nb(r => r.avis?.length);
console.log(`${faux ? `RACCORD À REPRENDRE : ${faux} contrôle${faux > 1 ? 's' : ''} bloquant${faux > 1 ? 's' : ''}` : 'RACCORD BON'} sur ${bilan.length}, ${deja} déjà là${deja ? ` sur ${nomRef}` : ''}, ${avis} avis`);
process.exit(casse ? 2 : faux ? 1 : 0);
