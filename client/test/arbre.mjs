// T1043 : prépare l'arbre de travail neuf d'un dessinateur, en une commande et sans rien d'installé (docs/lieux/devantures.md, « Déroulé »).
//   npm run arbre -- <lieu>…      (depuis client/)
// Pose les dépendances de client/ et de server/ si elles manquent, puis le relevé de chaque lieu (`tools/map/data`, hors de Git) : pris d'un autre arbre de la machine,
// sinon téléchargé. Ce qui est déjà là n'est pas refait. Sortie 0 : l'arbre est prêt ; 2 : ce qui manque est dit.
import { spawn, spawnSync } from 'node:child_process'; import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';

/** Ce que releves.py et zones.py --fetch laissent pour un relevé, l'extrait d'abord : sans lui, rien ne se bâtit. */
const RELEVE = s => [`${s}.osm`, `${s}.json`, `${s}-ville`], DONNEES = 'tools/map/data';
/** Le relevé que lit un lieu : le sien, ou celui d'un voisin (`releve_de`). */
export function sourceDuReleve(racine, lieu) {
  const f = path.join(racine, 'tools/lieux', lieu, 'fiche.json'); if (!fs.existsSync(f)) throw new Error(`lieu inconnu : ${lieu}`);
  return JSON.parse(fs.readFileSync(f, 'utf8')).paquet.releve_de ?? lieu;
}
/** L'arbre d'où prendre le relevé `s` : complet si possible (`royale` n'a que l'extrait), et, si deux arbres en ont téléchargé des différents, celui que le plus d'arbres partagent, puis le plus récent. */
export function choisir(arbres, s) {
  const C = arbres.filter(a => fs.existsSync(path.join(a, DONNEES, `${s}.osm`))).map(a => {
    const f = path.join(a, DONNEES, `${s}.osm`); return { a, sceau: crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex'), date: fs.statSync(f).mtimeMs, fait: RELEVE(s).filter(q => fs.existsSync(path.join(a, DONNEES, q))).length };
  }), n = c => C.filter(q => q.sceau === c.sceau).length;
  return C.sort((x, y) => y.fait - x.fait || n(y) - n(x) || y.date - x.date)[0]?.a ?? null;
}
/** Copie le relevé ; l'extrait en dernier et d'un coup : une copie interrompue ne passe pas pour un relevé. */
export function copier(de, vers, s) {
  const [A, B] = [path.join(de, DONNEES), path.join(vers, DONNEES)]; fs.mkdirSync(B, { recursive: true });
  for (const f of RELEVE(s).reverse()) if (fs.existsSync(path.join(A, f))) { const q = path.join(B, `${f}.${process.pid}.provisoire`); fs.cpSync(path.join(A, f), q, { recursive: true, preserveTimestamps: true }); fs.rmSync(path.join(B, f), { recursive: true, force: true }); fs.renameSync(q, path.join(B, f)); }
}
export const autresArbres = racine => spawnSync('git', ['-C', racine, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' }).stdout.split('\n').filter(l => l.startsWith('worktree ')).map(l => l.slice(9)).filter(a => path.resolve(a) !== path.resolve(racine));

const installer = d => new Promise(ok => {
  // npm écrit ce fichier en dernier : une installation coupée est reprise
  if (fs.existsSync(path.join(d, 'node_modules/.package-lock.json'))) { ok(`${path.basename(d)} : déjà installé`); return; }
  let dit = ''; const p = spawn('npm', ['ci', '--no-audit', '--no-fund'], { cwd: d, stdio: ['ignore', 'pipe', 'pipe'] }); for (const f of [p.stdout, p.stderr]) f.on('data', b => { dit += b; });
  p.on('close', code => { if (code) throw new Error(`npm ci dans ${d} :\n${dit.slice(-1500)}`); ok(`${path.basename(d)} : installé`); });
});
async function main() {
  const t0 = Date.now(), racine = path.resolve(import.meta.dirname, '../..'), lieux = process.argv.slice(2); if (!lieux.length || lieux.some(l => l.startsWith('-'))) throw new Error('usage : npm run arbre -- <lieu>…');
  const S = lieux.map(l => [l, sourceDuReleve(racine, l)]), pose = Promise.all(['client', 'server'].map(d => installer(path.join(racine, d))));
  for (const [lieu, s] of S) {
    if (fs.existsSync(path.join(racine, DONNEES, `${s}.osm`))) { console.log(`relevé de ${s} : déjà là`); continue; }
    const de = choisir(autresArbres(racine), s); if (de) { copier(de, racine, s); console.log(`relevé de ${s} : copié de ${de}`); continue; }
    console.log(`relevé de ${s} : aucun autre arbre ne l'a, téléchargement`);
    // la commande de `lieu.py --releve`, sans bâtir
    const py = "import sys; sys.path.insert(0, 'tools/lieux'); import lieu as L; L.lancer(*L.commande_releve(sys.argv[1], L.F.fiches()))";
    if (spawnSync('python3', ['-c', py, lieu], { cwd: racine, stdio: 'inherit' }).status) throw new Error(`le relevé de ${s} ne se télécharge pas ; le copier d'une autre machine dans ${path.join(racine, DONNEES)}`);
  }
  for (const l of await pose) console.log(l);
  console.log(`arbre prêt en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().catch(e => { console.error(`arbre : ${e.message}`); process.exit(2); });
