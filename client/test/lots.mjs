// T725 : partage des essais entre les machines de GitHub (`--lot=i/n` de check.mjs), selon la durée de chaque fichier et non leur nombre.
// Les durées sont dans durees-essais.json, versionné : chaque machine fait le partage seule, il doit donc être le même partout, sinon un
// essai ne tournerait nulle part. Jamais de durée lue dans un cache ou mesurée sur place.
// `node test/lots.mjs <numéro du passage>` (avec `gh`) relit les durées d'un passage de GitHub et réécrit le fichier.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url)), JSON_DUREES = path.join(ici, 'durees-essais.json');
export const DUREES = JSON.parse(fs.readFileSync(JSON_DUREES, 'utf8'));
/** Durée supposée d'un fichier absent de la liste (nouveau, ou trop court pour y être), en secondes. */
export const DEFAUT = 3;
export const nomEssai = f => path.basename(f).replace(/\.test\.\w+$/, '');
export const dureeEssai = (f, durees = DUREES) => (Object.hasOwn(durees, nomEssai(f)) ? durees[nomEssai(f)] : DEFAUT);

/** Partage `fichiers` (chemins) en `n` lots : du plus long au plus court, chacun va au lot le moins chargé. Ne dépend pas de l'ordre reçu. */
export function partage(fichiers, n, durees = DUREES) {
  const lots = Array.from({ length: n }, () => ({ total: 0, fichiers: [] }));
  const tri = fichiers.map(f => [f, dureeEssai(f, durees)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  for (const [f, d] of tri) {
    const lot = lots.reduce((m, l) => (l.total < m.total ? l : m));
    lot.total += d; lot.fichiers.push(f);
  }
  return lots;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const passage = process.argv[2];
  if (!/^\d+$/.test(passage ?? '')) { console.error('usage : node test/lots.mjs <numéro du passage GitHub>'); process.exit(2); }
  const gh = (...a) => execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 1e9 });
  const R = 'repos/guillim/projet-obelisque/actions', durees = {};
  const jobs = JSON.parse(gh(`${R}/runs/${passage}/jobs?per_page=100`)).jobs.filter(j => j.name.startsWith('Essais (lot '));
  if (!jobs.length || jobs.some(j => j.conclusion !== 'success')) { console.error('il faut un passage dont tous les lots sont verts'); process.exit(1); }
  for (const j of jobs) {
    const journal = gh(`${R}/jobs/${j.id}/logs`), m = journal.match(/durées \(s\) : (\{.*\})/);
    // une PR peut n'avoir lancé qu'une partie des essais (T766) : la liste se réécrit d'après un passage entier
    if (journal.includes('sélection : choix')) { console.error(`${j.name} : essais choisis, il faut un passage de main ou une PR qui lance tout`); process.exit(1); }
    if (!m) { console.error(`${j.name} : ligne « durées (s) » absente`); process.exit(1); }
    Object.assign(durees, JSON.parse(m[1]));
  }
  const tri = Object.entries(durees).filter(([, d]) => d >= 1).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  fs.writeFileSync(JSON_DUREES, `{\n${tri.map(([n, d]) => `${JSON.stringify(n)}: ${d}`).join(',\n')}\n}\n`);
  console.log(`${tri.length} fichiers d'au moins 1 s sur ${Object.keys(durees).length}, ${Math.round(Object.values(durees).reduce((a, b) => a + b, 0))} s en tout`);
}
