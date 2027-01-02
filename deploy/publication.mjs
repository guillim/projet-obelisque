// Liste des fichiers à publier après `npx vite build` : la page et ce qu'elle demande en jeu (paquets facultatifs, tex/).
// Les noms viennent du code (hd.ts, ciel-photo.ts, paquet.ts) et du manifeste. Échoue si un fichier demandé manque dans dist/, si
// dist/tex/, zones/ ou match/ tient un fichier que personne ne demande, ou si le code demande un nom que ce script ne sait pas dériver.
//   node deploy/publication.mjs [dossier]      (défaut : client/dist)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CLIENT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'client'), DIST = path.resolve(process.argv[2] ?? path.join(CLIENT, 'dist'));
const src = f => fs.readFileSync(path.join(CLIENT, 'src', f), 'utf8');
const trouve = (t, re, quoi) => { const m = t.match(re); if (!m) { console.error(`publication : ${quoi} introuvable dans le code`); process.exit(1); } return m[1]; };
const chaines = t => [...t.matchAll(/'([^']+)'/g)].map(m => m[1]);

// Tous les noms de paquet que le code compose (`${X_VERSION}-…`) ou écrit en clair ('….txt', '….jpg', '….ktx2', '….webp') : une forme
// nouvelle doit être ajoutée ici et à la liste plus bas, sinon rien n'est publié
// T1070 : les feuilles fines des platanes, un nom entier écrit dans zones.ts ; relu là, il suit un changement de numéro
const feuilles = trouve(src('zones/zones.ts'), /fetch\('(tex\/feuilles-\d+\.txt)'/, 'tex/feuilles-<n>.txt');
// T1397, T1451 : le match, dans match/ : le stade (commis) et les têtes détaillées (parc.ts, match/tetes*.ts, plus bas)
const parc = trouve(src('decor/parc.ts'), /FICHIER: '(parc-v\d+\.txt)'/, 'match/parc-v<n>.txt');
const FORMES = [feuilles, parc, '../match/tete-${nom}-${VERSION}.txt', '${HD_VERSION}-${mat}-${carte}${EXT}', '${CIEL_VERSION}-ciel.jpg', '${PROCHES_VERSION}-manifeste.txt', '${prefixe(m)}-${m.nom}-${s}', '${TENUE_VERSION}-${m.nom}-tenue.txt',
  // T1230, T1231 : les têtes sculptées (`tetes`, plus bas)
  '${TETE_HEROS}-${m.nom}', '${TETE_HEROS_FORME}-${m.nom}-tete.txt', '${TETES_GENS}-gens', '${TETES_GENS_FORME}-gens-tete.txt', "${TETES_GENS}-${m.nom === HEROS ? 'p1' : m.nom}", '${TETES_GENS}-${t.visages[v].nom}', '${nom}-tete-${s}.ktx2.txt'];
// suffixes et extensions, pas des noms entiers
const MORCEAUX = ['.txt', '.ktx2', '.ktx2.txt', 'geo.txt', 'c.ktx2.txt', 'n.ktx2.txt', 'r.ktx2.txt'];
// la liste d'empreintes (T120) cite les fichiers des personnes sans les demander : contrôlée plus bas, elle doit dire exactement les mêmes
const EMPREINTES = path.join('personnages', 'paquet-empreintes.ts');
const inconnus = [];
for (const f of fs.readdirSync(path.join(CLIENT, 'src'), { recursive: true }).filter(f => f.endsWith('.ts') && !f.endsWith('-data.ts') && f !== EMPREINTES)) {
  // sans les commentaires, qui citent des noms en exemple
  const code = src(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  for (const [, , nom] of code.matchAll(/(['`])((?:(?!\1)[^\\\n])*)\1/g))
    if ((/^\$\{(\w*VERSION|TETES?_\w+)\}|-tete\b.*\.txt$|(^|\/)tete-.*\.txt$/.test(nom) && !FORMES.includes(nom)) || (/^[\w./-]*\.(txt|jpg|ktx2|webp)$/.test(nom) && !MORCEAUX.includes(nom) && !FORMES.includes(nom))) inconnus.push(`${f} : ${nom}`);
}
if (inconnus.length) { console.error(`publication : nom(s) de paquet demandé(s) par le code et inconnu(s) de ce script : ${inconnus.join(' ; ')}`); process.exit(1); }

const hd = src('hd.ts'), paquet = src('personnages/paquet.ts');
const vCiel = trouve(src('decor/ciel-photo.ts'), /CIEL_VERSION = '(\w+)'/, 'CIEL_VERSION');
const vHd = trouve(hd, /HD_VERSION = '(\w+)'/, 'HD_VERSION'), ordre = chaines(trouve(hd, /const ORDRE[^=]*= \[([^\]]+)\]/, 'ORDRE'));
const cartes = trouve(hd, /const CARTES[^=]*= \{([^}]+)\}/, 'CARTES'), ext = process.env.VITE_HD_EXT ?? '.ktx2.txt';
const photos = ordre.flatMap(m => chaines(trouve(cartes, new RegExp(`${m}: \\[([^\\]]+)\\]`), 'cartes ' + m)).map(c => `tex/${vHd}-${m}-${c}${ext}`));
const v = trouve(paquet, /PROCHES_VERSION = '(\w+)'/, 'PROCHES_VERSION'), suffixes = chaines(trouve(paquet, /const SUFFIXES = \[([^\]]+)\]/, 'SUFFIXES'));
// le ciel photo (T80) : `.txt` en plus quand le paquet est servi en base64 (hd.ts, B64)
const ciel = `tex/${vCiel}-ciel.jpg${ext.endsWith('.txt') ? '.txt' : ''}`;
const manifeste = `tex/${v}-manifeste.txt`;
const lus = fs.existsSync(path.join(DIST, manifeste)) ? JSON.parse(fs.readFileSync(path.join(DIST, manifeste), 'utf8')).modeles : [], modeles = lus.map(m => `${m.v ?? v}-${m.nom}`);
// T1161 : la tenue en tissu des modèles que portent les joueurs, facultative en jeu mais toujours publiée
const vTenue = trouve(paquet, /TENUE_VERSION = '(\w+)'/, 'TENUE_VERSION'), tenues = lus.filter(m => m.joueurs.length).map(m => `tex/${vTenue}-${m.nom}-tenue.txt`);
// T1230, T1231 : les têtes sculptées, facultatives de même : celle du héros (maillage, couleur, relief), puis le maillage et le relief communs des autres et une couleur par visage
const vTete = trouve(paquet, /TETE_HEROS = '(\w+)'/, 'TETE_HEROS'), vGens = trouve(paquet, /TETES_GENS = '(\w+)'/, 'TETES_GENS'), fTete = trouve(paquet, /TETE_HEROS_FORME = '(\w+)'/, 'TETE_HEROS_FORME'), fGens = trouve(paquet, /TETES_GENS_FORME = '(\w+)'/, 'TETES_GENS_FORME'), heros = trouve(paquet, /const HEROS = '(\w+)'/, 'HEROS'), passant = trouve(paquet, /TETES_GENS\}-\$\{m\.nom === HEROS \? '(\w+)' : m\.nom\}/, 'le visage du héros en passant');
const tetes = !lus.length ? [] : [...lus.some(m => m.nom === heros && m.joueurs.length) ? [`tex/${fTete}-${heros}-tete.txt`, ...['-c', '-n'].map(s => `tex/${vTete}-${heros}-tete${s}.ktx2.txt`)] : [], `tex/${fGens}-gens-tete.txt`, `tex/${vGens}-gens-tete-n.ktx2.txt`, ...lus.map(m => `tex/${vGens}-${m.nom === heros ? passant : m.nom}-tete-c.ktx2.txt`)];
// T1451 : les têtes détaillées du match, facultatives en jeu. Aucune : permis, le jeu joue les têtes ordinaires. Dès qu'il y en a une, il les faut toutes :
// la table (`joueurs`) dit qui porte quoi, elle doit couvrir tous les rangs, et chaque fichier qu'elle cite doit être là
const tTable = src('match/tetes-table.ts'), tTetes = src('match/tetes.ts');
trouve(src('match/tetes-paquet.ts'), /(\.\.\/match\/tete-\$\{nom\}-\$\{VERSION\}\.txt)/, 'le nom des fichiers de têtes du match');
const vMatch = trouve(tTable, /VERSION = '(\w+)'/, 'VERSION des têtes du match'), table = trouve(tTable, /TABLE = '(\w+)'/, 'TABLE'), commun = trouve(tTable, /COMMUN = '(\w+)'/, 'COMMUN');
const sortes = ['forme', 'teinte', 'relief', 'iris'].map(s => [s, trouve(tTetes, new RegExp(`'(${s}-)' \\+ j\\.${s}\\b`), `les fichiers « ${s} » des têtes`)]);
const nJoueurs = Number(trouve(fs.readFileSync(path.join(CLIENT, '..', 'shared', 'match-types.ts'), 'utf8'), /\bN_J = (\d+)/, 'N_J'));
const fTeteMatch = n => `match/tete-${n}-${vMatch}.txt`, fTable = path.join(DIST, fTeteMatch(table));
const aDesTetes = fs.existsSync(path.join(DIST, 'match')) && fs.readdirSync(path.join(DIST, 'match')).some(f => f.startsWith('tete-'));
let tetesMatch = aDesTetes ? [fTeteMatch(table)] : [];
if (aDesTetes && fs.existsSync(fTable)) {
  let joueurs;
  try {
    const clair = zlib.inflateSync(Buffer.from(fs.readFileSync(fTable, 'utf8'), 'base64').subarray(4));
    joueurs = JSON.parse(clair.subarray(8, 8 + clair.readUInt32LE(4)).toString()).joueurs;
  } catch { /* dit juste après */ }
  if (!joueurs) { console.error(`publication : ${fTeteMatch(table)} illisible`); process.exit(1); }
  const absents = [...Array(nJoueurs).keys()].filter(i => !joueurs[i]);
  if (absents.length) { console.error(`publication : têtes du match incomplètes, rang(s) sans tête dans ${fTeteMatch(table)} : ${absents.join(' ')}`); process.exit(1); }
  tetesMatch = [...new Set([fTeteMatch(table), fTeteMatch(commun), ...Object.values(joueurs).flatMap(j => sortes.map(([s, prefixe]) => fTeteMatch(prefixe + j[s])))])];
}
// la notice de licence accompagne les personnes, le code ne la demande pas
// T190 : un paquet par lieu (sa fiche, tools/lieux/<nom>/fiche.json), récupéré à l'approche ; sans lui la sortie reste fermée
const LIEUX = path.join(CLIENT, '..', 'tools', 'lieux');
// T600 : avec ses paquets annexes, un par passage (`paquet.annexes`) ; T736 : et ses devantures en haute définition (`paquet.pres`)
// T741 : et un paquet par métier, le dedans commun à ses devantures
const metiers = Object.entries(JSON.parse(fs.readFileSync(path.join(LIEUX, 'commun', 'metiers.json'), 'utf8'))).filter(([m]) => m !== '//').map(([m, { version }]) => `zones/metier-${m}-v${version}.txt`);
const zones = fs.readdirSync(LIEUX).filter(n => fs.existsSync(path.join(LIEUX, n, 'fiche.json'))).flatMap(n => {
  const p = JSON.parse(fs.readFileSync(path.join(LIEUX, n, 'fiche.json'), 'utf8')).paquet;
  return [`zones/${n}-v${p.version}.txt`, ...(p.annexes ?? []).map(a => `zones/${n}-${a.voisin}${a.porte ? `-${a.porte}` : ''}-v${a.version}.txt`), ...(p.pres ?? []).map(d => `zones/${n}-pres-${d.cle}-v${d.version}.txt`)];
});
if (!zones.length) { console.error('publication : aucune fiche de lieu dans tools/lieux'); process.exit(1); }
// T317 : version.txt accompagne toujours la page, avec la même version qu'elle
// T1261 : la page légère à partager et l'image de l'aperçu ; ni le jeu ni son code ne les demandent (partage.test.mjs les compare aux balises)
const liste = ['index.html', 'version.txt', 'jouer.html', 'partage-v1.jpg', ...photos, ciel, feuilles, manifeste, ...modeles.flatMap(m => suffixes.map(s => `tex/${m}-${s}`)), ...tenues, ...tetes, 'tex/LICENCE-Rocketbox-MIT.txt', 'tex/LICENCE-ICT-FaceKit-MIT.txt', ...zones, ...metiers, `match/${parc}`, ...tetesMatch];

const cites = [...src(EMPREINTES).matchAll(/^\s*'([^']+)':/gm)].map(m => `tex/${m[1]}`), personnes = [...modeles.flatMap(m => suffixes.map(s => `tex/${m}-${s}`)), ...tenues, ...tetes];
const ecart = [...cites.filter(f => !personnes.includes(f)), ...personnes.filter(f => !cites.includes(f))];
if (modeles.length && ecart.length) { console.error(`publication : ${EMPREINTES} et les fichiers des personnes ne disent pas la même chose : ${ecart.join(' ')}`); process.exit(1); }

const manquants = liste.filter(f => !fs.existsSync(path.join(DIST, f)));
const enTrop = ['tex', 'zones', 'match'].flatMap(d => fs.existsSync(path.join(DIST, d)) ? fs.readdirSync(path.join(DIST, d), { recursive: true }).map(f => `${d}/${f}`).filter(f => !liste.includes(f)) : []);
// T94 : l'écran de chargement doit précéder le script du jeu dans la page publiée, sinon rien n'est peint avant la fin du téléchargement
const page = fs.existsSync(path.join(DIST, 'index.html')) ? fs.readFileSync(path.join(DIST, 'index.html'), 'utf8') : '';
const iCharge = page.indexOf('<div id="charge"'), iJeu = page.indexOf('<script type="module"');
const tardif = page !== '' && !(iCharge >= 0 && iCharge < iJeu);
if (tardif) console.error(`publication : dans ${DIST}/index.html l'écran de chargement (#charge, octet ${iCharge}) ne précède pas le script du jeu (octet ${iJeu}) : page construite sans vite.config.ts à jour ?`);
const lire = f => fs.existsSync(path.join(DIST, f)) ? fs.readFileSync(path.join(DIST, f), 'utf8') : '';
const dite = page.match(/<script id="maj">[\s\S]*?\}\)\("([0-9a-f]{7,40})"\);\s*<\/script>/)?.[1], publiee = lire('version.txt');
const perime = page !== '' && (!dite || dite !== publiee);
if (perime) console.error(`publication : la page dit la version ${dite ?? 'aucune'} et version.txt « ${publiee.slice(0, 40)} » : la page ne saurait pas qu'elle est ancienne`);
console.log(liste.filter(f => !manquants.includes(f)).join('\n'));
if (manquants.length || !modeles.length) console.error(`publication : ${manquants.length} fichier(s) manquant(s) dans ${DIST} : ${manquants.join(' ')}`);
if (enTrop.length) console.error(`publication : ${enTrop.length} fichier(s) de tex/, zones/ ou match/ que personne ne demande : ${enTrop.join(' ')}`);
if (manquants.length || enTrop.length || !modeles.length || tardif || perime) process.exit(1);
console.error(`publication : ${liste.length} fichiers`);
