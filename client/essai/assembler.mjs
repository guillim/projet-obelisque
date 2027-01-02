// Le rangement du dossier à publier (T1464), sans construction : vitest le joue sur de petits fichiers.
import fs from 'node:fs';
import path from 'node:path';

/** Limites d'un artefact : nombre de fichiers, octets par fichier, octets en tout. */
export const MAX = { fichiers: 256, fichier: 32 * 1048576, total: 64 * 1048576 };
/** Les têtes détaillées : la table, le commun, puis au moins une forme par joueur. */
const TETE = /^tete-.+\.txt$/, TETES_MIN = 24;

export function assembler({ page, publics, liste, sortie }) {
  const noms = fs.readFileSync(liste, 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const dossier = path.join(publics, 'match');
  const tetes = fs.readdirSync(dossier).filter(f => TETE.test(f)).sort();
  if (tetes.filter(f => f.startsWith('tete-forme-')).length < 22 || tetes.length < TETES_MIN) throw new Error(`essai : têtes détaillées incomplètes dans ${dossier} (python3 tools/humans/joueur/jeu/ranger.py)`);
  const copies = [...noms, ...tetes.map(f => `match/${f}`)];
  const absents = copies.filter(f => !fs.existsSync(path.join(publics, f)));
  if (absents.length) throw new Error(`essai : paquet(s) absent(s) : ${absents.join(' ')} (essai/paquets.txt à revoir)`);
  // le dossier est refait de zéro : on ne vide que ce qui en était un
  if (path.resolve(page) !== path.join(sortie, 'index.html') && fs.existsSync(sortie)) {
    if (fs.readdirSync(sortie).some(f => !['index.html', 'tex', 'match'].includes(f))) throw new Error(`essai : ${sortie} contient autre chose qu'une page d'essai`);
    fs.rmSync(sortie, { recursive: true });
  }
  fs.mkdirSync(sortie, { recursive: true });
  for (const f of copies) { fs.mkdirSync(path.dirname(path.join(sortie, f)), { recursive: true }); fs.copyFileSync(path.join(publics, f), path.join(sortie, f)); }
  if (path.resolve(page) !== path.join(sortie, 'index.html')) fs.copyFileSync(page, path.join(sortie, 'index.html'));
  const lignes = ['index.html', ...copies].map(f => [f, fs.statSync(path.join(sortie, f)).size]);
  const total = lignes.reduce((s, [, o]) => s + o, 0), gros = lignes.filter(([, o]) => o > MAX.fichier);
  if (lignes.length > MAX.fichiers || gros.length || total > MAX.total) throw new Error(`essai : limites dépassées (${lignes.length} fichiers, ${total} octets, trop gros : ${gros.map(([f]) => f).join(' ') || 'aucun'})`);
  fs.writeFileSync(path.join(path.dirname(sortie), 'fichiers.tsv'), lignes.map(([f, o]) => `${f}\t${o}`).join('\n') + '\n');
  return lignes;
}
