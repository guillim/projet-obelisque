// Liste des fichiers à publier après `npx vite build` : la page et ce qu'elle demande en jeu (paquets facultatifs, tex/).
// Les noms viennent du code (hd.ts, paquet.ts) et du manifeste ; échoue si un fichier nommé manque dans dist/.
//   node deploy/publication.mjs [dossier]      (défaut : client/dist)
import fs from 'node:fs';
import path from 'node:path';

const CLIENT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'client'), DIST = path.resolve(process.argv[2] ?? path.join(CLIENT, 'dist'));
const src = f => fs.readFileSync(path.join(CLIENT, 'src', f), 'utf8');
const trouve = (t, re, quoi) => { const m = t.match(re); if (!m) { console.error(`publication : ${quoi} introuvable dans le code`); process.exit(1); } return m[1]; };
const chaines = t => [...t.matchAll(/'([^']+)'/g)].map(m => m[1]);

const hd = src('hd.ts'), paquet = src('personnages/paquet.ts');
const vHd = trouve(hd, /HD_VERSION = '(\w+)'/, 'HD_VERSION'), ordre = chaines(trouve(hd, /const ORDRE[^=]*= \[([^\]]+)\]/, 'ORDRE'));
const cartes = trouve(hd, /const CARTES[^=]*= \{([^}]+)\}/, 'CARTES'), ext = process.env.VITE_HD_EXT ?? '.ktx2.txt';
const photos = ordre.flatMap(m => chaines(trouve(cartes, new RegExp(`${m}: \\[([^\\]]+)\\]`), 'cartes ' + m)).map(c => `tex/${vHd}-${m}-${c}${ext}`));
const v = trouve(paquet, /PROCHES_VERSION = '(\w+)'/, 'PROCHES_VERSION'), suffixes = chaines(trouve(paquet, /const SUFFIXES = \[([^\]]+)\]/, 'SUFFIXES'));
const manifeste = `tex/${v}-manifeste.txt`;
const modeles = fs.existsSync(path.join(DIST, manifeste)) ? JSON.parse(fs.readFileSync(path.join(DIST, manifeste), 'utf8')).modeles.map(m => m.nom) : [];
const liste = ['index.html', ...photos, manifeste, ...modeles.flatMap(m => suffixes.map(s => `tex/${v}-${m}-${s}`)), 'tex/LICENCE-Rocketbox-MIT.txt'];

const manquants = liste.filter(f => !fs.existsSync(path.join(DIST, f)));
console.log(liste.filter(f => !manquants.includes(f)).join('\n'));
if (manquants.length || !modeles.length) { console.error(`publication : ${manquants.length} fichier(s) manquant(s) dans ${DIST} : ${manquants.join(' ')}`); process.exit(1); }
console.error(`publication : ${liste.length} fichiers`);
