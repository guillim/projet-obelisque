// Contrôle des documents et du code (T58), sans navigateur. Échoue si :
//  1. une ligne du tableau « Next » de PLAN.md est finie (statut done, merged ou dropped) ou son ID est déjà dans PLAN-archive.md ;
//  2. un fichier .ts de client/src ou de shared/ (hors tests) manque à la carte du dépôt (section « Files » des fichiers de docs/domaines/ et de leurs
//     fichiers de sujet docs/domaines/<nom>/*.md ; jamais histoire/), ou la carte nomme un .ts disparu ;
//  3. un commentaire `//` avale des instructions écrites après lui sur la même ligne (trois tests désactivés ainsi en déc.) ;
//  4. un nom interdit (CLAUDE.md §3) paraît dans un fichier suivi, un nom de branche ou un message de commit depuis --depuis
//     (défaut : merge-base avec origin/main ; sur un commit déjà dans main ou sans origin/main, depuis le premier parent). Les noms ne sont pas écrits ici : seules les empreintes
//     SHA-256 de leur forme normalisée (minuscules, sans accents) le sont ; on compare celles des mots et des paires de mots.
//  5. (T68, T1122) le tableau de docs/regles/domaines.md « chemins → fichier de domaine » est incomplet : fichier de docs/domaines/ non nommé, fichier nommé
//     disparu, chemin nommé disparu, ou fichier suivi du dépôt sous aucun chemin du tableau ;
//  6. (T68, T1122) CLAUDE.md dépasse 3 000 octets, un fichier de docs/regles/ son plafond (table REGLES) ou PLAN.md 50 000 ; un fichier de
//     docs/regles/ n'est pas nommé dans CLAUDE.md, ou CLAUDE.md en nomme un disparu ; un des numéros §1 à §9 cités partout (« CLAUDE.md §3 »)
//     n'est plus sur une ligne de CLAUDE.md qui nomme un fichier de docs/regles/ ; ou PLAN.md a de nouveau un titre « Done », « Log » ou « Journal »,
//     ou une ligne de journal datée (« - 20 Dec — … ») ;
//  9. (T78) le texte complet de la licence MIT des modèles Rocketbox (des formes en sont tirées dans la page) n'est plus dans
//     client/index.html (en commentaire) ;
//  15. (T360) docs/domaines/zones.md dépasse 16 000 octets (l'histoire va dans docs/lieux/) ;
//  16. (T364) le corps d'une compétence (.claude/skills/*/SKILL.md) dépasse 7 Ko ;
//  8. (T70) Git suit un fichier sous qa/ (sauf qa/regression/accepte.json), ou une image de plus de 200 Ko ailleurs, hors liste IMAGES ;
//  7. (T68) un fichier de decor/, personnages/, jeu/ ou comportements/ manque à la section « Files » de son domaine (fichier court ou sujets).
// 17. (T1123) domaine converti (docs/domaines/<nom>/ existe) : son fichier court ou un de ses sujets dépasse 16 000 octets ; un sujet n'est pas nommé
//     dans le fichier court, ou celui-ci en nomme un disparu ; docs/domaines/METHODE.md (la recette) manque, grossit ou n'est plus nommée dans
//     docs/regles/domaines.md.
// Dépôt public (T157, CLAUDE.md §3 ; code et liste EXCEPTIONS dans garde-public.mjs ; le message dit fichier, ligne et sorte, jamais la valeur) :
// 10. un fichier suivi, texte ou binaire, porte une forme de clé ou de jeton (clé privée, Anthropic, OpenAI, GitHub, Slack, AWS, Google,
//     Render, Cloudflare, Stripe, JWT), un mot de passe dans une adresse, une adresse e-mail autre que `noreply`, ou un dossier
//     personnel qui nomme quelqu'un (`/Users/<nom>`, `C:\Users\<nom>`, `/home/<nom>`) ;
// 11. un fichier suivi a un nom à risque (`.env*`, `*.pem`, `*.key`, `*.p12`, `credentials*`, `id_rsa*`, `.claude/settings.local.json`…) ;
// 12. une image suivie porte une position GPS, un auteur ou un numéro d'appareil (EXIF, XMP, IPTC, textes PNG) ;
// 13. un commit depuis --depuis a une adresse d'auteur ou de committer personnelle (ni `noreply`, ni nom de machine) ;
// 14. un message de commit depuis --depuis porte une des formes du contrôle 10.
// Usage : node test/docs.mjs [--depuis=<rév. git>]
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { garde, REMEDE } from './garde-public.mjs';

const TOP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const opt = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const git = (...a) => execFileSync('git', a, { cwd: TOP, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const lire = f => fs.readFileSync(path.join(TOP, f), 'utf8');
let fails = 0; const check = (n, ok, d = '') => { console.log(ok ? 'ok  ' : 'ÉCHEC', n, d); if (!ok) fails++; };

// fichiers générés (données) : exclus des contrôles de code
const GENERES = /(^|\/)(humans|anim|crowd|far|map|marks|furniture)-data\.ts$/;
// T625 : un paquet de lieu est du base64 (`ZON1` compressé) : des lettres y tombent par hasard sur un nom interdit sans que rien de lisible le porte
// (opera-v5, 27 déc.). Son texte brut n'est donc pas lu ; son nom de fichier l'est, et son JSON décodé (noms de maillages, de textures, crédits) aussi.
const PAQUETS = /^client\/public\/zones\/[^/]+\.txt$/;
/** Le JSON d'un paquet `ZON1`, ou null si le fichier n'en est pas un (il est alors lu comme un texte ordinaire). */
function jsonPaquet(chemin) {
  try { const brut = zlib.inflateSync(Buffer.from(fs.readFileSync(chemin, 'latin1'), 'base64').subarray(4)); return brut.subarray(8, 8 + brut.readUInt32LE(4)).toString('utf8'); } catch { return null; }
}

// ---- 9. Licence MIT lisible dans la page
{ const plat = t => t.replace(/<!--|-->/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(), lic = plat(lire('tools/humans/proches/LICENCE-Rocketbox-MIT.md'));
  check('la page porte la licence MIT complète des modèles Rocketbox (en commentaire : crédits visibles sur GitHub seulement)', plat(lire('client/index.html')).includes(lic.slice(lic.indexOf('MIT License'))), ''); }

// ---- 1. PLAN.md « Next »
{ const plan = lire('PLAN.md').split('\n'), s = plan.findIndex(l => /^## Next\b/.test(l)), e = plan.findIndex((l, i) => i > s && /^## /.test(l));
  const archives = new Set([...lire('PLAN-archive.md').matchAll(/^\|\s*\**(T\w+?)\**\s*\|/gm)].map(m => m[1].toUpperCase())), mauvais = [];
  const norme = t => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[*_`~]/g, '').trim().toLowerCase();
  for (const l of plan.slice(s, e)) {
    const cel = l.split(/(?<!\\)\|/).slice(1, -1).map(c => c.trim()), id = norme(cel[0] ?? '');   // `\|` dans une cellule n'est pas un séparateur
    if (!/^t\w+$/.test(id)) continue;
    const ID = id.toUpperCase(), statut = norme(cel[2] ?? '');
    if (/^(done|merged|dropped|termine|fini|fusionne|abandonne)/.test(statut)) mauvais.push(`${ID} (${statut.slice(0, 20)})`); else if (archives.has(ID)) mauvais.push(`${ID} (déjà archivée)`); }
  check('PLAN.md « Next » sans tâche finie ni archivée', s >= 0 && mauvais.length === 0, mauvais.join(', ')); }

// ---- 2. carte (docs/domaines/*.md, « Files ») ↔ fichiers .ts
// T1123 : un domaine converti a un fichier court (docs/domaines/<nom>.md, lu en entier) et un fichier par sujet (docs/domaines/<nom>/<sujet>.md, lu
// par qui touche le sujet). docs/domaines/<nom>/histoire/ n'est jamais lu par défaut : aucun contrôle n'y cherche une règle ni un nom de fichier.
const DOCS_DOMAINES = git('ls-files', '-co', '--exclude-standard', 'docs/domaines').split('\n').filter(f => f.endsWith('.md') && fs.existsSync(path.join(TOP, f)));
const METHODE = 'docs/domaines/METHODE.md';
const DOMAINES = DOCS_DOMAINES.filter(f => /^docs\/domaines\/[^/]+\.md$/.test(f) && f !== METHODE);
const sujetsDe = f => DOCS_DOMAINES.filter(s => path.posix.dirname(s) === f.slice(0, -3));
const filesDe = f => (lire(f).match(/\n## Files\n([\s\S]*?)(?=\n## |$)/) ?? ['', ''])[1];
const carteDe = f => [f, ...sujetsDe(f)].map(filesDe).join('\n');
{ const carte = DOMAINES.map(carteDe).join('\n');
  const nommes = new Set([...carte.matchAll(/`([\w.-]+\.ts)`/g)].map(m => m[1]));
  const reels = [...git('ls-files', 'client/src', 'shared').split('\n')].filter(f => /^(client\/src|shared)\/[^/]+\.ts$/.test(f) && !/\.(test|d)\.ts$/.test(f)).map(f => path.basename(f));
  const tous = new Set(git('ls-files', '*.ts').split('\n').map(f => path.basename(f)));
  const manquants = reels.filter(f => !nommes.has(f)), disparus = [...nommes].filter(f => !tous.has(f));
  check('la carte des domaines nomme chaque fichier .ts de client/src et shared/', manquants.length === 0, manquants.join(', '));
  check('la carte des domaines ne nomme aucun fichier .ts disparu', disparus.length === 0, disparus.join(', ')); }

// ---- 7. fichiers des dossiers de domaine ↔ carte de leur domaine
for (const [dossier, dom] of [['client/src/decor', 'decor'], ['client/src/personnages', 'personnages'], ['client/src/jeu', 'jeu'], ['shared/comportements', 'comportements']]) {
  const f = `docs/domaines/${dom}.md`, carte = DOMAINES.includes(f) ? carteDe(f) : '', cites = new Set([...carte.matchAll(/`(?:[\w-]+\/)*([\w.-]+\.ts)`/g)].map(m => m[1]));
  const sans = git('ls-files', dossier).split('\n').filter(x => x.endsWith('.ts') && path.posix.dirname(x) === dossier && !cites.has(path.basename(x)));
  check(`${f} (« Files ») nomme chaque fichier de ${dossier}/`, sans.length === 0, sans.join(', ')); }

// ---- 5. tableau de docs/regles/domaines.md : chemins → fichier de domaine
{ const table = lire('docs/regles/domaines.md').split('\n').filter(l => /^\|.*\| `docs\/domaines\/[\w-]+\.md` \|$/.test(l)).map(l => l.split('|').slice(1, -1));
  const cibles = new Set(table.map(c => c[1].trim().replace(/`/g, ''))), chemins = table.flatMap(c => [...c[0].matchAll(/`([^`]+)`/g)].map(m => m[1])).filter(p => p.includes('/'));
  const suivis = git('ls-files').split('\n').filter(f => fs.existsSync(path.join(TOP, f)));
  const sans = DOMAINES.filter(f => !cibles.has(f)), absents = [...cibles].filter(f => !DOMAINES.includes(f));
  // `*` vaut pour une suite de caractères sans `/`
  const couvre = (p, f) => p.includes('*') ? new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`).test(f) : p.endsWith('/') ? f.startsWith(p) : f === p;
  // qa/ est hors de Git (T70) : absent d'un dépôt neuf
  const morts = chemins.filter(p => p !== 'qa/' && !suivis.some(f => couvre(p, f)));
  // les fichiers à la racine sont des documents et des réglages communs
  const orphelins = suivis.filter(f => f.includes('/') && !chemins.some(p => couvre(p, f)));
  check('chaque fichier de docs/domaines/ est nommé dans le tableau de docs/regles/domaines.md', table.length > 0 && sans.length === 0, sans.join(', '));
  check('chaque fichier de domaine nommé par le tableau existe', absents.length === 0, absents.join(', '));
  check('chaque chemin du tableau existe', morts.length === 0, morts.join(', '));
  check('chaque fichier suivi est sous un chemin du tableau', orphelins.length === 0, orphelins.slice(0, 12).join(', ')); }

// ---- 6. documents lus par tous les agents : ils ne regrossissent pas
{ // T1122 : CLAUDE.md est lu à chaque session, il ne porte que les interdits et la table « avant de… lis… » ; le reste est dans docs/regles/
  const REGLES = { 'domaines.md': 6500, 'strictes.md': 5500, 'projet.md': 7000, 'verifications.md': 4500, 'orchestrateur.md': 8500 };
  const claude = lire('CLAUDE.md'), regles = git('ls-files', 'docs/regles').split('\n').filter(f => f.endsWith('.md') && fs.existsSync(path.join(TOP, f)));
  const nommes = [...new Set([...claude.matchAll(/`(docs\/regles\/[\w-]+\.md)`/g)].map(m => m[1]))];
  const oublies = regles.filter(f => !nommes.includes(f)), disparus = nommes.filter(f => !regles.includes(f)), sansPlafond = regles.filter(f => !(path.basename(f) in REGLES));
  check('chaque fichier de docs/regles/ est nommé dans CLAUDE.md', regles.length > 0 && oublies.length === 0, oublies.join(', '));
  check('chaque fichier de docs/regles/ nommé par CLAUDE.md existe', disparus.length === 0, disparus.join(', '));
  check('chaque fichier de docs/regles/ a son plafond (table REGLES de docs.mjs)', sansPlafond.length === 0, sansPlafond.join(', '));
  // les renvois « CLAUDE.md §3 » d'une cinquantaine de fichiers passent par ces lignes : le fichier nommé doit porter un titre de ce numéro
  const perdus = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(n => { const l = claude.split('\n').find(x => new RegExp(`§${n}\\b`).test(x) && /`docs\/regles\/[\w-]+\.md`/.test(x)); const f = l && l.match(/`(docs\/regles\/[\w-]+\.md)`/)[1];
    return !(f && regles.includes(f) && new RegExp(`^#{1,2} ${n}\\. `, 'm').test(lire(f))); }).map(n => `§${n}`);
  check('chaque numéro §1 à §9 mène, par une ligne de CLAUDE.md, à un fichier de docs/regles/ qui porte ce titre', perdus.length === 0, perdus.join(', '));
  for (const [f, max, ou] of [['CLAUDE.md', 3000, 'docs/regles/'], ...regles.filter(f => path.basename(f) in REGLES).map(f => [f, REGLES[path.basename(f)], 'docs/domaines/ ou docs/lieux/']), ['PLAN.md', 50000, 'PLAN-archive.md']]) { const n = Buffer.byteLength(lire(f)); check(`${f} fait au plus ${max} octets`, n <= max, `${n} (le surplus va dans ${ou})`); }
  const revenues = lire('PLAN.md').split('\n').filter(l => /^\s*#{1,6}\s+(Done|Log|Journal)\b/i.test(l) || /^\s*[-*]\s+\**\d{1,2}(er)?\s+[a-zéû]{3,9}\.?\**\s+[—–-]\s/i.test(l)).map(l => l.slice(0, 60));
  check('PLAN.md sans « Done », « Log », « Journal » ni ligne de journal (PLAN-archive.md)', revenues.length === 0, revenues.join(', ')); }

// T360 : le fichier du domaine « zones » ne porte que les règles ; il est lu en entier par qui construit un lieu
{ const n = Buffer.byteLength(lire('docs/domaines/zones.md')); check('docs/domaines/zones.md fait au plus 16000 octets', n <= 16000, `${n} (l'histoire d'un lieu ou du moteur va dans docs/lieux/)`); }

// ---- 17. T1123 : domaines convertis (un fichier court, un fichier par sujet, l'histoire à part)
{ const o = f => Buffer.byteLength(lire(f)), convertis = DOMAINES.filter(f => sujetsDe(f).length > 0), gros = [], oublies = [], disparus = [];
  for (const f of convertis) { const court = lire(f), dossier = f.slice(0, -3), sujets = sujetsDe(f);
    gros.push(...[f, ...sujets].filter(g => o(g) > 16000).map(g => `${g} : ${o(g)}`));
    oublies.push(...sujets.filter(s => !court.includes('`' + s + '`')));
    disparus.push(...[...new Set([...court.matchAll(/`(docs\/domaines\/[\w-]+\/[\w-]+\.md)`/g)].map(m => m[1]))].filter(s => path.posix.dirname(s) === dossier && !sujets.includes(s))); }
  check(`domaines convertis (${convertis.map(f => path.basename(f, '.md')).join(', ') || 'aucun'}) : fichier court et sujets d'au plus 16000 octets`, gros.length === 0, `${gros.join(', ')} (l'histoire va dans <domaine>/histoire/<sujet>.md, une règle remplacée aussi)`);
  check('domaines convertis : chaque fichier de sujet est nommé dans le fichier court de son domaine', oublies.length === 0, oublies.join(', '));
  check('domaines convertis : chaque fichier de sujet nommé par un fichier court existe', disparus.length === 0, disparus.join(', '));
  const m = fs.existsSync(path.join(TOP, METHODE)) ? o(METHODE) : -1;
  check(`${METHODE} (recette de conversion) existe, fait au plus 4000 octets et est nommé dans docs/regles/domaines.md`, m >= 0 && m <= 4000 && lire('docs/regles/domaines.md').includes('`' + METHODE + '`'), `${m}`); }

// T364 : une compétence est chargée en entier dans le contexte de qui l'appelle
{ const d = path.join(TOP, '.claude/skills'), gros = (fs.existsSync(d) ? fs.readdirSync(d) : []).map(n => [n, Buffer.byteLength(lire(`.claude/skills/${n}/SKILL.md`).replace(/^---[\s\S]*?\n---\n/, ''))]).filter(([, n]) => n > 7168);
  check('le corps de chaque compétence fait au plus 7 Ko', gros.length === 0, gros.map(([n, o]) => `${n} : ${o} octets`).join(', ')); }

// ---- 8. captures et images : une image suivie reste pour toujours dans l'historique (T70 : qa/ y pesait 1,86 Go sur 1,95)
// Une fusion ramène les captures d'une vieille branche malgré .gitignore : le message donne la commande qui les retire.
const IMAGES = [/^client\/public\/tex\/v\d+-(calcaire-c|pierre-c|pierre-n)\.ktx2\.txt$/, /^client\/public\/tex\/p\d+-[a-z0-9]+-[cnr]\.ktx2\.txt$/, /^client\/public\/tex\/v\d+-[a-z0-9]+-tete-[cn]\.ktx2\.txt$/, /^client\/public\/cuit\/[a-z]+-matiere-v\d+-(mur|sol)\.webp$/];   // paquet photo T52, tête du héros T1230, livré avec la page
{ const suivis = [...new Set(git('ls-files', '-z').split('\0').filter(Boolean))], taille = f => { try { return fs.statSync(path.join(TOP, f)).size; } catch { return 0; } };
  const dansQa = suivis.filter(f => f.startsWith('qa/') && f !== 'qa/regression/accepte.json');
  check('Git ne suit aucune capture sous qa/', dansQa.length === 0, dansQa.length ? `${dansQa.length} fichier(s), dont ${dansQa.slice(0, 3).join(', ')}
  à retirer de Git, sans les effacer du disque : git rm -r -q --cached -- ':/qa' ':(top,exclude)qa/regression/accepte.json' && git commit (commit pas encore poussé : git commit --amend, sinon l'image reste dans l'historique)` : '');
  const lourdes = suivis.filter(f => !f.startsWith('qa/') && /\.(jpe?g|png|webp|gif|avif|heic|bmp|tiff?|svg|ktx2?(\.txt)?|psd|pdf|mp4|webm|mov)$/i.test(f) && !IMAGES.some(r => r.test(f)) && taille(f) > 200e3);
  check('aucune image suivie de plus de 200 Ko hors de la liste IMAGES', lourdes.length === 0, lourdes.length ? `${lourdes.map(f => `${f} (${Math.round(taille(f) / 1e3)} Ko)`).join(', ')}
  à retirer de Git : git rm --cached -- ${lourdes.map(f => `':/${f}'`).join(' ')} (ou à réduire ; image livrée avec le jeu : l'ajouter à IMAGES dans docs.mjs)` : ''); }

// ---- 3. instructions avalées par un commentaire `//`
// Seuls les commentaires de fin de ligne (du code avant `//`) comptent : c'est ainsi qu'une instruction ajoutée en bout de ligne
// disparaît. Le commentaire commence au premier `//` hors chaîne ('…', "…", `…`), hors expression régulière (/…/) et hors
// adresse (`://`). Les passages entre accents graves y sont ignorés (références au code dans la prose). Il « avale du code » s'il
// contient un appel de membre collé (`g.step(10)`), une affectation à un membre ou à un indice (`g.goals.cd[0] = 600`), `await x`,
// une déclaration (`const`, `let`, `var`, `return`, `throw`) en tête ou après `;`, ou un appel sur `window`/`document`/`process`.
const CODE = [
  /\b[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)+\(/,
  /\b[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*|\[[^\]\s]*\])+\s*=(?![=>])\s*[\w$'"`([{-]/,
  /\bawait\s+[A-Za-z_$]/,
  /(^|;\s*)(const|let|var|return|throw)\s+[A-Za-z_$[{]/,
  /\b(window|document|process)\.\w+/,
];
function commentaire(l) {
  let q = null, prec = '';
  for (let i = 0; i < l.length; i++) { const c = l[i];
    if (q) { if (c === '\\') i++; else if (c === q) { q = null; prec = c; } continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/' && l[i + 1] === '/' && l[i - 1] !== ':') return l.slice(0, i).trim() ? l.slice(i + 2) : null;   // commentaire de fin de ligne seulement
    if (c === '/' && l[i + 1] === '*') { const f = l.indexOf('*/', i + 2); if (f < 0) return null; i = f + 1; continue; }
    if (c === '/' && (prec === '' || '(,=:[!&|?{};+-*%<>~^'.includes(prec))) {   // expression régulière : jusqu'au / fermant
      let cl = false; for (i++; i < l.length; i++) { const d = l[i]; if (d === '\\') i++; else if (d === '[') cl = true; else if (d === ']') cl = false; else if (d === '/' && !cl) break; }
      prec = '/'; continue; }
    if (!/\s/.test(c)) prec = c; }
  return null;
}
const avale = l => { const c = commentaire(l); if (c === null) return false; const t = c.replace(/`[^`]*`/g, ' ').trim(); return CODE.some(r => r.test(t)); };
// cas réels de décembre (anim.mjs, a834d60 ; but.mjs, 56d0178) et cas de la relecture : pris ; prose et expressions régulières : non
const PRIS = ["await p.goto('file://' + f + '#test');   // page à mesurer en argument (avant/après) await p.waitForFunction(() => window.__game);",
  'const G2 = await p.evaluate(() => { const g = window.__game; g.goals.cd[0] = 600;   // pas de selfie (T43) en cours L.st.x = 14; L.st.y = -30; L.wait = 40;',
  'x();   // voir g.step(10)', 'a = 1;   // g.goals.cd[0] = 600'];
const LIBRES = ['x();   // appelle bar(); ensuite', 'x();   // p. ex. f(x);', "const r = s.replace(/\\/\\//g, '');", 'y = 2;   // le `g.step(1)` du test, rm.z vaut 1 ; ok'];
check('l\'heuristique prend les cas réels et ceux de la relecture, pas la prose', PRIS.every(avale) && !LIBRES.some(avale), JSON.stringify({ manques: PRIS.filter(l => !avale(l)), faux: LIBRES.filter(avale) }));
{ const fichiers = git('ls-files', '*.ts', '*.mjs', '*.js').split('\n').filter(f => f && !GENERES.test(f) && !f.includes('node_modules/'));
  // problèmes connus (docs-connus.json) : reconnus au texte avalé, pas au fichier ni à la ligne (le code bouge) ; signalés sans échec,
  // mais une entrée qui ne correspond plus à rien échoue (problème corrigé : retirer l'entrée)
  const connus = JSON.parse(lire('client/test/docs-connus.json')), vusC = new Set(), prises = [];
  for (const f of fichiers) lire(f).split('\n').forEach((l, i) => { if (!avale(l)) return; const c = commentaire(l), k = connus.find(e => c.includes(e.texte));
    if (k) { vusC.add(k); console.log(`avert. ${f}:${i + 1} : problème connu ${k.id} (${k.note})`); } else prises.push(`${f}:${i + 1}: //${c.slice(0, 90)}`); });
  check(`aucune instruction après un commentaire // sur la même ligne (${fichiers.length} fichiers, connus à part)`, prises.length === 0, prises.length ? '\n  ' + prises.join('\n  ') : '');
  const perimes = connus.filter(e => !vusC.has(e));
  check('chaque problème connu de docs-connus.json existe encore', perimes.length === 0, perimes.map(e => e.id).join(', ')); }

// ---- 4. noms interdits (empreintes seulement)
const INTERDITS = new Set(['77f17d47f27689ddd99039090ef9005b1d164e0e1a6448609cc759921ab98a88', '0f47dd87cde8f88e26dc1933266d37efc303a84dc0445df2fff3cafe7b13a091',
  '3e4b14cfb2680be2408cef912f69cf55612ac7b07a58cd54c913bc3587c3c922']);
const vus = new Map(), h = s => { let r = vus.get(s); if (r === undefined) { r = INTERDITS.has(crypto.createHash('sha256').update(s).digest('hex')); vus.set(s, r); } return r; };
function interdit(texte) {
  const mots = texte.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = 0; i < mots.length; i++) if (mots[i].length < 40 && (h(mots[i]) || (i + 1 < mots.length && h(mots[i] + ' ' + mots[i + 1])))) return true;
  return false;
}
// Point de départ des contrôles des commits : la bifurcation d'avec origin/main. Sur un commit déjà dans main (elle serait HEAD, donc
// rien à lire) ou sans origin/main : le premier parent (sur une fusion, tous les commits fusionnés). Sans parent (clone d'un seul
// commit) : null, tout ce que le clone contient.
function departParDefaut() {
  const essai = (...a) => { try { return execFileSync('git', a, { cwd: TOP, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  const base = essai('merge-base', 'HEAD', 'origin/main');
  return base && base !== essai('rev-parse', 'HEAD') ? base : essai('rev-parse', '--verify', '-q', 'HEAD^1');
}

// Un paquet de lieu est du base64 : lu tel quel, ses « + » et « / » découpent des mots de hasard (amsterdam-v5). On lit son JSON décodé
// (u32 taille + zlib(ZON1 + u32 longueur + JSON + tableaux)) ; un paquet illisible fait échouer le contrôle.
function texteDe(f, buf) {
  if (!/^client\/public\/zones\/[^/]+\.txt$/.test(f)) return buf.toString('utf8');
  const d = zlib.inflateSync(Buffer.from(buf.toString('latin1'), 'base64').subarray(4));
  if (d.subarray(0, 4).toString('latin1') !== 'ZON1') throw new Error(`${f} : paquet illisible`);
  return d.subarray(8, 8 + d.readUInt32LE(4)).toString('utf8');
}
{ const touches = [];
  for (const f of git('ls-files').split('\n').filter(Boolean)) {
    if (interdit(f)) { touches.push(f + ' (nom)'); continue; }
    if (GENERES.test(f) || f.endsWith('.ktx2.txt')) continue;   // données encodées (base64)
    if (PAQUETS.test(f)) { const doc = jsonPaquet(path.join(TOP, f)); if (doc !== null) { if (interdit(doc)) touches.push(f + ' (contenu décodé)'); continue; } }
    let buf; try { buf = fs.readFileSync(path.join(TOP, f)); } catch { continue; }
    if (buf.length > 4e6 || buf.subarray(0, 8000).includes(0)) continue;   // binaires et grosses données encodées
    if (interdit(texteDe(f, buf))) touches.push(f);
  }
  check('aucun nom interdit dans les fichiers suivis', touches.length === 0, touches.join(', '));
  const branches = git('branch', '-a', '--format=%(refname:short)').split('\n').filter(b => b && interdit(b));
  check('aucun nom interdit dans les noms de branche', branches.length === 0, branches.join(', '));
  const depuis = typeof opt.depuis === 'string' ? opt.depuis : departParDefaut(), borne = depuis ? `depuis ${depuis.slice(0, 12)}` : 'sur tout le clone';
  const commits = git('log', '--format=%H%x00%B%x01', depuis ? `${depuis}..HEAD` : 'HEAD').split('\x01').map(c => c.trim()).filter(Boolean).filter(c => interdit(c.split('\0')[1] ?? '')).map(c => c.slice(0, 7));
  check(`aucun nom interdit dans les messages de commit ${borne}`, commits.length === 0, commits.join(', '));

  // ---- 10 à 14. dépôt public (T157) : rien de sensible dans les fichiers, les images, les adresses et les messages des commits
  const g = garde({ racine: TOP, depuis }), liste = l => (l.length ? '\n  ' + l.map(x => `${x.ou} : ${x.sorte}`).join('\n  ') : '');
  const suite = l => (l.length ? `${liste(l)}\n  à retirer du fichier et, pour une clé, à révoquer et à dire au propriétaire (CLAUDE.md §3) ; faux positif : une ligne dans EXCEPTIONS (garde-public.mjs)` : '');
  check(`dépôt public : ni clé, ni jeton, ni adresse e-mail, ni dossier personnel dans les ${g.fichiers} fichiers suivis`, g.contenu.length === 0, suite(g.contenu));
  check('dépôt public : aucun fichier suivi au nom à risque (.env, clés, credentials)', g.noms.length === 0, g.noms.length ? `${liste(g.noms)}\n  à retirer de Git : git rm --cached -- ${g.noms.map(x => `':/${x.fichier}'`).join(' ')}` : '');
  check('dépôt public : ni position GPS ni auteur dans les métadonnées des images suivies', g.images.length === 0, g.images.length ? `${liste(g.images)}\n  à réenregistrer sans métadonnées (EXIF, XMP)` : '');
  check(`dépôt public : aucune adresse personnelle d'auteur ou de committer ${borne}`, g.auteurs.length === 0, g.auteurs.length ? `${liste(g.auteurs)}\n  ${REMEDE(depuis)}` : '');
  check(`dépôt public : ni clé, ni jeton, ni adresse dans les messages de commit ${borne}`, g.messages.length === 0, g.messages.length ? `${liste(g.messages)}\n  à réécrire avant de pousser : git rebase -i ${depuis ? depuis.slice(0, 12) : '--root'} (reword)` : '');
  for (const e of g.servies) console.log(`avert. exception de la garde du dépôt public : ${e.ou} (${e.sorte}) — ${e.raison}`); }

process.exit(fails ? 1 : 0);
