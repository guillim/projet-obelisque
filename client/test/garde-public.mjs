// Garde du dépôt public (T157, CLAUDE.md §3 « This repository is public »), sans navigateur ni dépendance.
// Appelée par docs.mjs (contrôles 10 à 14) ; essayée sur un dépôt Git temporaire par garde-public.test.mjs.
// Règle d'or : un message dit le fichier, la ligne et la sorte, JAMAIS la valeur trouvée (les journaux de CI sont publics aussi).
// Seule, sur un autre dépôt, une autre branche ou tout l'historique :
//   node test/garde-public.mjs [--racine=<dossier>] [--ref=<rév.>] [--depuis=<rév.> | --tout] [--historique [--branches]]
//   --tout : auteurs et messages de tous les commits de --ref ; --historique : en plus, le contenu de chaque fichier
//   qu'un commit de --ref a porté un jour (lent : lit tout l'historique ; jamais lancé par docs.mjs ni en CI).
//   --branches : avec --historique, les versions de toutes les branches distantes déjà relevées (B375), pas de `ref` seule.
//   --pre-push=<dépôt distant> : ce qu'un push va publier, lu sur l'entrée standard (crochet .githooks/pre-push, B374).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---- sortes de secrets : [nom affiché, motif]. Chaque motif commence par un texte fixe (pas de quantificateur en tête :
// les paquets sont des lignes de plusieurs Mo) et n'a aucun groupe capturant (le rang du groupe donne la sorte).
const SORTES = [
  ['clé privée', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/],
  ['clé Anthropic', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['clé OpenAI', /\bsk-(?:(?:proj|svcacct|admin)-[A-Za-z0-9_-]{20,}|[A-Za-z0-9]{32,})/],
  ['jeton GitHub', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,})/],
  ['jeton Slack', /\b(?:xox[abeoprs]-[A-Za-z0-9-]{10,}|xapp-[0-9]-[A-Za-z0-9-]{10,})|hooks\.slack\.com\/services\/T[A-Za-z0-9]+\/B[A-Za-z0-9]+\/[A-Za-z0-9]{16,}/],
  ['clé AWS', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['clé Google', /\bAIza[0-9A-Za-z_-]{35}|\bya29\.[0-9A-Za-z_-]{20,}|\bGOCSPX-[0-9A-Za-z_-]{20,}/],
  ['clé Render', /\brnd_[A-Za-z0-9]{20,}/],
  ['clé Cloudflare', /\bv1\.0-[a-f0-9]{24}-[a-f0-9]{100,}|\bcf(?:ut|at|k)_[A-Za-z0-9_-]{30,}|(?:CLOUDFLARE|Cloudflare|cloudflare|CF)_(?:API_)?(?:TOKEN|KEY|token|key)\w{0,20}["']?\s{0,3}[=:]\s{0,3}["']?[A-Za-z0-9_-]{30,}/],
  ['clé Stripe', /\b(?:[sr]k_(?:live|test)_|whsec_)[A-Za-z0-9]{20,}/],
  ['jeton JWT', /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
  ['mot de passe dans une adresse', /:\/\/[^\s\/:@'"`<>{}$\\]{1,64}:[^\s\/@'"`<>{}$\\]{1,128}@[A-Za-z0-9[]/],
  ['dossier personnel', /(?:\/Users\/|[A-Za-z]:\\{1,2}Users\\{1,2}|\/home\/)[A-Za-z][A-Za-z0-9._-]{0,40}/],
];
const TOUT = new RegExp(SORTES.map(([, r]) => `(${r.source})`).join('|'), 'g');

// noms de dossier personnel qui ne désignent personne
const ANONYMES = new Set(['user', 'users', 'utilisateur', 'username', 'name', 'nom', 'moi', 'me', 'you', 'vous', 'shared', 'public', 'default',
  'runner', 'ubuntu', 'node', 'root', 'app', 'claude', 'render', 'vscode', 'codespace', 'git', 'www', 'pi', 'ec2-user', 'deploy', 'obelisque']);
// suites de fichiers prises pour un domaine (`image@2x.png`)
const SUITES = /\.(png|jpe?g|webp|svg|gif|js|mjs|ts|json|md|txt|html|css|py|sh)$/i;

// Une adresse désigne-t-elle une personne ? Non pour les `noreply`, les noms de machine (`*.lan`, `*.local`, `*.home`, `localhost`,
// sans point), les domaines réservés aux exemples et l'adresse de service dont Dependabot signe chacun de ses commits (T182).
export function adressePerso(a) {
  a = a.toLowerCase(); const dom = a.slice(a.lastIndexOf('@') + 1);
  return !(/no-?reply/.test(a) || a === 'support@github.com' || !dom.includes('.') || /\.(lan|local|home|localdomain|internal|invalid|example|test)$/.test(dom) || /(^|\.)example\.(com|org|net)$/.test(dom));
}

const LOCAL = /[A-Za-z0-9._%+-]/, DOM = /[A-Za-z0-9.-]/;
// Sortes trouvées dans un texte : [{ sorte, i }] (i : position), sans jamais rendre la valeur. `binaire` : adresses courtes
// ignorées (des octets au hasard en forment).
export function chercher(t, binaire = false) {
  const r = [];
  if (t.includes('\0') && !binaire) binaire = true;
  TOUT.lastIndex = 0;
  for (let m; (m = TOUT.exec(t));) {
    const k = m.findIndex((g, j) => j > 0 && g !== undefined) - 1, sorte = SORTES[k][0];
    if (sorte === 'dossier personnel' && ANONYMES.has(m[0].replace(/^.*[\/\\]/, '').toLowerCase())) continue;
    if (sorte === 'mot de passe dans une adresse' && /^:\/\/[^:]+:(\d{1,5}|pass(word)?|mot-?de-?passe|secret|x+|\*+|\.\.\.)@/i.test(m[0])) continue;
    r.push({ sorte, i: m.index });
  }
  // adresses : on part de chaque « @ » (un motif `[\w.]+@` serait quadratique sur une ligne de base64 de 6 Mo)
  for (let i = t.indexOf('@'); i >= 0; i = t.indexOf('@', i + 1)) {
    let a = i, b = i + 1;
    while (a > 0 && i - a < 64 && LOCAL.test(t[a - 1])) a--;
    while (b < t.length && b - i < 255 && DOM.test(t[b])) b++;
    const local = t.slice(a, i).replace(/^[.%+-]+/, ''), dom = t.slice(i + 1, b).replace(/[.-]+$/, '');
    if (!local || !/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}$/.test(dom) || SUITES.test(dom)) continue;
    // `git@hôte:chemin` : adresse SSH d'un dépôt, pas une personne
    if (local === 'git' && t[b] === ':') continue;
    // partie « compte:mot de passe@ » d'une adresse web : c'est l'affaire de la sorte « mot de passe dans une adresse »
    if (/:\/\/[^\s\/@]*$/.test(t.slice(Math.max(0, a - 200), a))) continue;
    if (binaire && (local.length < 4 || dom.length < 8)) continue;
    if (adressePerso(`${local}@${dom}`)) r.push({ sorte: 'adresse e-mail', i: a });
  }
  return r.sort((x, y) => x.i - y.i);
}

// ---- noms de fichier à risque
const NOMS = [/^\.env(\..*)?$/, /\.(pem|key|p12|pfx|jks|keystore)$/i, /^credentials/i, /^id_(rsa|dsa|ecdsa|ed25519)/, /^\.(npmrc|netrc|pgpass)$/, /^secrets?\.(json|ya?ml|toml|txt)$/i];
export const nomRisque = f => f === '.claude/settings.local.json' || NOMS.some(r => r.test(path.posix.basename(f)));

// ---- métadonnées d'image : GPS, auteur, appareil (EXIF, XMP, IPTC, textes PNG). Rend les sortes trouvées.
const IMAGE = /\.(jpe?g|png|webp|gif|tiff?|heic|heif|avif|svg)$/i, IMAGE_B64 = /\.(jpe?g|png|webp)\.txt$/i;
export function metadonnees(buf) {
  const r = new Set(), t = buf.toString('latin1');
  // EXIF : un en-tête TIFF (`II*\0` ou `MM\0*`) en tête de fichier ou juste après « Exif », « eXIf » (PNG) ou « EXIF » (WebP)
  for (const m of t.matchAll(/II\*\0|MM\0\*/g)) {
    const o = m.index;
    if (o !== 0 && !/exif/i.test(t.slice(Math.max(0, o - 12), o))) continue;
    const le = t[o] === 'I', u16 = p => (o + p + 2 <= buf.length ? (le ? buf.readUInt16LE(o + p) : buf.readUInt16BE(o + p)) : 0), u32 = p => (o + p + 4 <= buf.length ? (le ? buf.readUInt32LE(o + p) : buf.readUInt32BE(o + p)) : 0);
    const entrees = ifd => { const n = ifd > 0 ? Math.min(u16(ifd), 400) : 0, e = []; for (let j = 0; j < n; j++) { const p = ifd + 2 + 12 * j; e.push({ tag: u16(p), n: u32(p + 4), v: u32(p + 8), p: p + 8 }); } return e; };
    // une valeur de texte compte si elle porte autre chose que des espaces
    const plein = e => { const d = e.n <= 4 ? e.p : e.v; return /[^\s\0]/.test(t.slice(o + d, o + d + Math.min(e.n, 200))); };
    for (const e of entrees(u32(4))) {
      if (e.tag === 0x8825 && entrees(e.v).some(g => g.tag !== 0)) r.add('position GPS (EXIF)');
      if ([0x013b, 0x8298, 0x9c9d, 0x013c].includes(e.tag) && plein(e)) r.add('auteur (EXIF)');
      if (e.tag === 0x8769) for (const s of entrees(e.v)) if ([0xa430, 0xa431].includes(s.tag) && plein(s)) r.add('propriétaire ou numéro de série de l\'appareil (EXIF)');
    }
  }
  if (/\bexif:GPS[A-Z]\w+\s*[=>]/.test(t)) r.add('position GPS (XMP)');
  if (/<(?:dc:creator|dc:rights|xmpRights:Owner|photoshop:(?:AuthorsPosition|Credit|CaptionWriter)|Iptc4xmpCore:CreatorContactInfo)[\s>]|\b(?:photoshop:(?:AuthorsPosition|Credit|CaptionWriter)|xmpRights:Owner|aux:(?:OwnerName|SerialNumber))\s*=/.test(t)) r.add('auteur (XMP)');
  if (/(?:tEXt|iTXt|zTXt)(?:Author|Artist|Copyright|Creator)\0/.test(t)) r.add('auteur (texte PNG)');
  if (t.includes('8BIM') && /\x1c\x02[\x50\x74]\0[\x01-\xff]/.test(t)) r.add('auteur (IPTC)');
  return [...r];
}

// ---- exceptions : la seule liste, courte, une raison chacune. `ou` : fichier, ou début du SHA d'un commit ; `sorte` : texte exact.
export const EXCEPTIONS = [
];

const ligne = (t, i) => { let n = 1; for (let j = t.indexOf('\n'); j >= 0 && j < i; j = t.indexOf('\n', j + 1)) n++; return n; };

// Les cinq contrôles sur un dépôt. depuis : null = tout l'historique de `ref`. Rend des listes de { ou, sorte } et les exceptions servies.
export function garde({ racine, depuis = null, ref = 'HEAD', exceptions = EXCEPTIONS }) {
  const git = (...a) => execFileSync('git', a, { cwd: racine, encoding: 'utf8', maxBuffer: 1 << 28 });
  const servies = new Set(), sauf = l => l.filter(x => { const e = exceptions.find(e => e.sorte === x.sorte && (x.fichier ?? x.commit ?? '').startsWith(e.ou)); if (e) servies.add(e); return !e; });
  const suivis = [...new Set(git('ls-files', '-z').split('\0').filter(Boolean))];
  const contenu = [], images = [];
  let octets = 0;
  for (const f of suivis) {
    let buf; try { buf = fs.readFileSync(path.join(racine, f)); } catch { continue; }
    octets += buf.length;
    const bin = buf.subarray(0, 8000).includes(0), t = buf.toString('latin1');
    for (const { sorte, i } of chercher(t, bin)) contenu.push({ fichier: f, sorte, ou: bin ? `${f} (octet ${i})` : `${f}:${ligne(t, i)}` });
    const img = IMAGE.test(f) ? buf : IMAGE_B64.test(f) ? Buffer.from(t, 'base64') : null;
    if (img) for (const sorte of metadonnees(img)) images.push({ fichier: f, sorte, ou: f });
  }
  const noms = suivis.filter(nomRisque).map(f => ({ fichier: f, sorte: 'nom à risque', ou: f }));
  const { auteurs, messages, commits } = signatures(git, [depuis ? `${depuis}..${ref}` : ref]);
  return { contenu: sauf(contenu), noms: sauf(noms), images: sauf(images), auteurs: sauf(auteurs), messages: sauf(messages), servies: [...servies], fichiers: suivis.length, octets, commits };
}

// auteurs et messages des commits que désignent ces révisions
function signatures(git, revs) {
  const auteurs = [], messages = [];
  const commits = git('log', '--format=%H%x00%ae%x00%ce%x00%B%x01', ...revs).split('\x01').map(c => c.replace(/^\s+/, '')).filter(Boolean);
  for (const c of commits) {
    const [sha, ae, ce, msg = ''] = c.split('\0'), court = sha.slice(0, 9);
    if (adressePerso(ae)) auteurs.push({ commit: sha, sorte: 'adresse d\'auteur', ou: court });
    if (adressePerso(ce)) auteurs.push({ commit: sha, sorte: 'adresse de committer', ou: court });
    for (const { sorte, i } of chercher(msg)) messages.push({ commit: sha, sorte, ou: `${court} (ligne ${ligne(msg, i)} du message)` });
  }
  return { auteurs, messages, commits: commits.length };
}

// Les deux commandes qui corrigent une adresse personnelle avant de pousser (elle ne s'efface plus d'un commit publié).
export const REMEDE = depuis => `à corriger AVANT de pousser (un commit publié garde l'adresse pour toujours) :
    git config user.email "<identifiant>+<compte>@users.noreply.github.com"     (GitHub → Settings → Emails, « Keep my email addresses private »)
    git rebase -r ${depuis ? depuis.slice(0, 12) : '--root'} --exec 'git commit --amend --no-edit --reset-author'`;

// Contenu de tous les fichiers qu'un commit de `ref` a portés (hors images, vidéos et paquets encodés : pas de texte à y lire).
// Rend { ou: 'chemin (objet abcdef1)', sorte } ; un même contenu n'est lu qu'une fois.
export function historique({ racine, ref = 'HEAD', revs = [ref], images = false }) {
  const git = (a, o = {}) => execFileSync('git', a, { cwd: racine, maxBuffer: 1 << 30, ...o });
  const objets = new Map();
  for (const l of git(['rev-list', '--objects', ...revs]).toString('utf8').split('\n')) { const s = l.indexOf(' '); if (s > 0 && !objets.has(l.slice(0, s))) objets.set(l.slice(0, s), l.slice(s + 1)); }
  const infos = git(['cat-file', '--batch-check'], { input: [...objets.keys()].join('\n') + '\n' }).toString('utf8').split('\n').map(l => l.split(' ')).filter(l => l[1] === 'blob');
  const muet = f => /\.(jpe?g|png|webp|gif|mp4|webm|ktx2?)(\.txt)?$/i.test(f);
  const aLire = infos.filter(([sha]) => !muet(objets.get(sha)) || (images && (IMAGE.test(objets.get(sha)) || IMAGE_B64.test(objets.get(sha))))), trouves = [];
  let octets = 0;
  for (let a = 0; a < aLire.length;) {
    let b = a, somme = 0;
    while (b < aLire.length && (b === a || somme + +aLire[b][2] < 3e8)) somme += +aLire[b++][2];
    const sortie = git(['cat-file', '--batch'], { input: aLire.slice(a, b).map(l => l[0]).join('\n') + '\n' });
    for (let p = 0, k = a; k < b; k++) {
      const fin = sortie.indexOf(10, p), taille = +sortie.subarray(p, fin).toString().split(' ')[2], buf = sortie.subarray(fin + 1, fin + 1 + taille);
      p = fin + 2 + taille; octets += taille;
      const bin = buf.subarray(0, 8000).includes(0), t = buf.toString('latin1'), f = objets.get(aLire[k][0]);
      const img = !images ? null : IMAGE.test(f) ? buf : IMAGE_B64.test(f) ? Buffer.from(t, 'base64') : null;
      if (img) for (const sorte of metadonnees(img)) trouves.push({ fichier: f, sorte, ou: `${f} (objet ${aLire[k][0].slice(0, 9)})` });
      for (const { sorte, i } of chercher(t, bin)) trouves.push({ fichier: f, sorte, ou: `${f}${bin ? '' : ':' + ligne(t, i)} (objet ${aLire[k][0].slice(0, 9)})` });
      if (nomRisque(f)) trouves.push({ fichier: f, sorte: 'nom à risque', ou: `${f} (objet ${aLire[k][0].slice(0, 9)})` });
    }
    a = b;
  }
  return { trouves, objets: aLire.length, octets };
}

// Ce qu'un push va publier (B374) : `entree` est celle du crochet pre-push de Git, une ligne « réf locale, sha, réf distante, sha ».
// Ne lit que les commits et les objets que le dépôt distant n'a pas encore (d'après ses branches de suivi et le sha qu'il annonce).
export function avantPush({ racine, distant, entree, exceptions = EXCEPTIONS }) {
  const git = (...a) => execFileSync('git', a, { cwd: racine, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'ignore'] });
  const connu = s => { try { git('cat-file', '-e', `${s}^{commit}`); return true; } catch { return false; } };
  const tetes = [], deja = [], etiquettes = [];
  for (const l of entree.split('\n').filter(Boolean)) {
    const [, local, , loin] = l.split(' ');
    // suppression d'une branche : rien n'est publié
    if (/^0+$/.test(local)) continue;
    tetes.push(local);
    if (!/^0+$/.test(loin) && connu(loin)) deja.push(loin);
    if (git('cat-file', '-t', local).trim() === 'tag') etiquettes.push(local);
  }
  if (!tetes.length) return { trouves: [], commits: 0 };
  const revs = [...tetes, '--not', `--remotes=${distant}`, ...deja];
  const { auteurs, messages, commits } = signatures(git, revs);
  const trouves = [...auteurs, ...messages, ...historique({ racine, revs, images: true }).trouves.filter(x => x.sorte !== 'nom à risque')];
  // les noms se lisent dans les commits : un nom à risque donné à un contenu déjà publié ne fait aucun objet neuf
  for (const f of new Set(git('log', '-m', '--diff-filter=ACRT', '--name-only', '--format=', '-z', ...revs).split('\0').map(f => f.replace(/^\n+/, '')).filter(Boolean))) if (nomRisque(f)) trouves.push({ fichier: f, sorte: 'nom à risque', ou: f });
  for (const sha of etiquettes) for (const { sorte } of chercher(git('cat-file', 'tag', sha))) trouves.push({ commit: sha, sorte, ou: `étiquette ${sha.slice(0, 9)}` });
  return { trouves: trouves.filter(x => !exceptions.some(e => e.sorte === x.sorte && (x.fichier ?? x.commit ?? '').startsWith(e.ou))), commits };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opt = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
  const racine = path.resolve(typeof opt.racine === 'string' ? opt.racine : path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'));
  const ref = typeof opt.ref === 'string' ? opt.ref : 'HEAD', t0 = Date.now();
  if (opt['pre-push']) {
    const p = avantPush({ racine, distant: String(opt['pre-push']), entree: fs.readFileSync(0, 'utf8') });
    if (!p.trouves.length) process.exit(0);
    console.error(`Envoi refusé : le dépôt est public, et ${p.trouves.length} donnée(s) à ne pas publier sont dans ce que tu pousses.`);
    for (const x of p.trouves) console.error(`  ${x.ou} : ${x.sorte}`);
    console.error('Retire-les des commits eux-mêmes (git commit --amend, ou git rebase) : effacer la ligne dans un commit suivant ne suffit pas.\nUne clé ou un jeton déjà sorti de ta machine se révoque. Faux positif : liste EXCEPTIONS de client/test/garde-public.mjs.');
    process.exit(1);
  }
  const g = garde({ racine, ref, depuis: opt.tout ? null : typeof opt.depuis === 'string' ? opt.depuis : `${ref}~1` });
  let n = 0;
  const dire = (titre, l) => { n += l.length; console.log(`${l.length ? 'ÉCHEC' : 'ok  '} ${titre}${l.length ? ' : ' + l.length : ''}`); for (const x of l) console.log(`  ${x.ou} : ${x.sorte}`); };
  dire(`contenu des ${g.fichiers} fichiers suivis (${(g.octets / 1e6).toFixed(1)} Mo)`, g.contenu); dire('noms de fichier', g.noms); dire('métadonnées des images', g.images);
  dire(`adresses des ${g.commits} commits`, g.auteurs); dire('messages de commit', g.messages);
  for (const e of g.servies) console.log(`avert. exception servie : ${e.ou} (${e.sorte}) — ${e.raison}`);
  if (opt.historique) { const h = historique({ racine, revs: [opt.branches ? '--remotes' : ref] }); dire(`contenu de l'historique de ${opt.branches ? 'toutes les branches distantes' : ref} (${h.objets} fichiers, ${(h.octets / 1e6).toFixed(0)} Mo)`, h.trouves); }
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`);
  process.exit(n ? 1 : 0);
}
