// T766 : sur une pull request, GitHub ne lance que les essais que le changement peut faire rougir ; sur `main`, tous.
// Le choix se fait sur place, sans liste à tenir : pour chaque essai, les fichiers qu'il importe (à l'exécution) et ceux que lui, ses bancs,
// les outils et le serveur nomment dans une chaîne (fichier, dossier ou motif `a/${n}.ts`), puis leurs imports. Dans le doute, tout.
// `node test/selection.mjs <base>` montre le choix pour HEAD contre <base>. Règles et limites : docs/domaines/tests.md.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const RACINE = fileURLToPath(new URL('../../', import.meta.url));
// le motif de vitest (vitest.config.ts garde celui par défaut), sous client/ entier et pas seulement test/
export const ESSAI = /^client\/.*\.(test|spec)\.[cm]?[jt]sx?$/;
// Un changement de l'un d'eux lance tout : ils décident de ce qui tourne, ou de comment.
// (les configurations de Vite et vitest du client seules : celle d'une autre page, charge/vite.config.ts, se juge par ses lecteurs)
export const TOUT = /(^|\/)package(-lock)?\.json$|(^|\/)tsconfig[^/]*\.json$|^(client\/)?(vite|vitest)\.config\.\w+$|^\.github\/|^client\/test\/(selection|check|lots|durees|impact)\.mjs$|^client\/test\/durees-essais\.json$/;
export const DOCUMENT = /\.md$|^docs\//;
// Contrôlés par un autre travail de publication.yml, qui les lance à chaque PR : sans essai qui les lise, ils n'en lancent aucun.
export const HORS_ESSAIS = /^deploy\/publication\.mjs$/;
/** Au-delà de cette part des essais, autant tout lancer. */
export const PART_TOUT = 0.8;

const CODE = /\.(ts|mjs|js|cjs)$/, SUITES = ['', '.ts', '.mjs', '.js', '.json', '/index.ts', '/index.mjs'];
// Ces fichiers tournent dans le navigateur ou des deux côtés : ils ne lisent rien, leurs chaînes (adresses, textes) ne sont pas des lectures.
const SANS_LECTURE = /^(client\/src|shared)\//;
const PARCOURT = /\b(readdir|readdirSync|opendir|opendirSync|globSync|cpSync)\b/;
// Ce qu'un sous-processus lit (`grep -r x src`, un script Python, un serveur) ne se déduit pas de ses arguments : un essai qui en lance un,
// lui-même ou par un banc, est toujours retenu. De même s'il demande à Git la liste du dépôt.
const LANCE = /['"`](node:)?(child_process|worker_threads|cluster|esbuild)['"`]/;
const LIT_TOUT = /['"`](ls-files|ls-tree)['"`]/;
// Un script Python n'est pas analysé : on lui prête tout `tools/`, les fiches et les paquets des lieux.
const AVEC_PYTHON = /^(tools|shared\/lieux|client\/public\/zones)\//;
// Dossiers d'où un chemin relatif peut partir, en plus de celui du fichier.
const BASES = ['', 'client', 'client/public', 'client/src', 'tools', 'tools/lieux', 'shared', 'server'];
// un nom de fichier seul (`path.join(dossier, n, 'fiche.json')`) désigne tous les fichiers de ce nom
const NOM_SEUL = /^[\w-][\w.-]*\.(ts|mjs|js|cjs|json|html|txt|md|py|yml|yaml|jpg|png|webp)$/;
// Une version de paquet écrite dans le catalogue : les fichiers générés de `shared/lieux/`.
const CATALOGUE = /^shared\/lieux\/(?!index\.ts$)[\w-]+\.ts$/;
// Un essai qui peut lire une version de paquet, ou bâtir un nom d'après elle, l'écrit hors du jeu : dans le doute, on le retient.
const VERSIONS = /\bversion\b|\b(nomPaquet|paquet(Pres|Metier|Annexe))\b|zones[\/'"`]/;
const DANS_JSON = /"((?:client|shared|server|tools|docs)\/[\w./-]+)[" ]/g;
const ailleurs = p => p === '..' || p.startsWith('../') || p.startsWith('/');
const echappe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Imports à l'exécution et chaînes d'un fichier de code. Une chaîne calculée devient un motif, `*` à la place de chaque partie inconnue. */
export function lire(nom, texte) {
  const sf = ts.createSourceFile(nom, texte, ts.ScriptTarget.Latest, true, nom.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const imports = [], chaines = [];
  const motif = n => ts.isStringLiteralLike(n) ? n.text
    : ts.isTemplateExpression(n) ? n.head.text + n.templateSpans.map(s => '*' + s.literal.text).join('')
      : ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken ? motif(n.left) + motif(n.right)
        : ts.isAsExpression(n) || ts.isParenthesizedExpression(n) ? motif(n.expression) : '*';
  const visite = n => {
    if (ts.isImportDeclaration(n)) {
      const c = n.importClause, types = c && (c.isTypeOnly || (!c.name && c.namedBindings && ts.isNamedImports(c.namedBindings) && c.namedBindings.elements.every(e => e.isTypeOnly)));
      if (!types) imports.push(n.moduleSpecifier.text);
      return;
    }
    if (ts.isExportDeclaration(n) && n.moduleSpecifier) { if (!n.isTypeOnly) imports.push(n.moduleSpecifier.text); return; }
    if (ts.isImportTypeNode(n)) return;
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments[0]) imports.push(motif(n.arguments[0]));
    if (ts.isStringLiteralLike(n) || ts.isTemplateExpression(n)) { chaines.push(motif(n)); return; }
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      // la concaténation entière, puis ce que ses parties calculées nomment elles-mêmes (pas ses morceaux de texte, qui désigneraient un dossier)
      chaines.push(motif(n));
      const parties = x => ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.PlusToken ? [...parties(x.left), ...parties(x.right)] : [x];
      for (const p of parties(n)) if (!ts.isStringLiteralLike(p)) visite(p);
      return;
    }
    ts.forEachChild(n, visite);
  };
  visite(sf);
  return { imports, chaines };
}

const lireFichier = f => fs.readFileSync(path.join(RACINE, f), 'utf8');

/** Les paquets (ancien supprimé, nouveau ajouté) dont `nom`, fichier du catalogue, change la version, ou `null` si autre chose y change,
 * ne serait-ce qu'un caractère : les deux textes sont comparés entiers, les nombres des versions seuls remplacés. */
export function versionsSeules(nom, avant, apres) {
  const lireVersions = texte => {
    const sf = ts.createSourceFile(nom, texte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS), nombres = [];
    const champs = o => Object.fromEntries(o.properties.filter(p => ts.isPropertyAssignment(p) && p.name.text !== undefined).map(p => [p.name.text, p.initializer]));
    const visite = (n, zone) => {
      if (ts.isObjectLiteralExpression(n)) {
        const c = champs(n), texteDe = k => (c[k] && ts.isStringLiteralLike(c[k]) ? c[k].text : undefined);
        // la liste des métiers : chaque valeur est la version du paquet `metier-<clé>`
        const metiers = nom.endsWith('/metiers.ts') && ts.isVariableDeclaration(n.parent) && n.parent.name.text === 'METIERS';
        for (const [k, v] of Object.entries(c)) {
          if (!ts.isNumericLiteral(v) || !(metiers || k === 'version')) continue;
          const paquet = metiers ? `metier-${k}`
            : texteDe('cle') ? zone && `${zone}-pres-${texteDe('cle')}`
              : texteDe('voisin') ? zone && [zone, texteDe('voisin'), texteDe('porte')].filter(Boolean).join('-')
                : texteDe('nom');
          if (paquet) nombres.push({ paquet, v: v.text, de: v.getStart(sf), a: v.end });
        }
        zone = texteDe('nom') ?? zone;
      }
      ts.forEachChild(n, x => visite(x, zone));
    };
    visite(sf);
    let neutre = '', i = 0;
    for (const { de, a } of nombres) { neutre += texte.slice(i, de) + '#'; i = a; }
    return { neutre: neutre + texte.slice(i), nombres };
  };
  if (!CATALOGUE.test(nom)) return null;
  const a = lireVersions(avant), b = lireVersions(apres);
  if (a.neutre !== b.neutre || a.nombres.length !== b.nombres.length) return null;
  const paquets = b.nombres.flatMap((n, i) => (n.v === a.nombres[i].v ? [] : [
    { etat: 'D', fichier: `client/public/zones/${a.nombres[i].paquet}-v${a.nombres[i].v}.txt` },
    { etat: 'A', fichier: `client/public/zones/${n.paquet}-v${n.v}.txt` }]));
  return paquets.length ? paquets : null;
}

/** Pour chaque essai de `fichiers` (chemins depuis la racine), l'ensemble des fichiers dont il dépend. */
export function graphe(fichiers, contenu = lireFichier) {
  const suivis = new Set(fichiers), dossiers = new Map();
  for (const f of fichiers) for (let d = path.posix.dirname(f); d !== '.'; d = path.posix.dirname(d)) { if (!dossiers.has(d)) dossiers.set(d, []); dossiers.get(d).push(f); }
  const noms = new Map();
  for (const f of fichiers) { const n = path.posix.basename(f); if (!noms.has(n)) noms.set(n, []); noms.get(n).push(f); }
  const motifs = new Map();
  const parMotif = m => {
    if (!motifs.has(m)) { // `**/` : zéro dossier ou plus
      const re = new RegExp(`^${m.split('**/').map(x => x.split('*').map(echappe).join('[^]*')).join('(?:[^]*/)?')}(/|$)`); motifs.set(m, fichiers.filter(f => re.test(f))); }
    return motifs.get(m);
  };
  // `{a,b}` des motifs de `import.meta.glob`
  const accolades = s => { const m = s.match(/^([^{]*)\{([\w.,-]+)\}(.*)$/); return m ? m[2].split(',').flatMap(x => accolades(m[1] + x + m[3])) : [s]; };
  // les fichiers qu'une chaîne ou un import désigne depuis `de`
  const cibles = (s, de, imp, parcourt) => {
    if (!s || s.length > 200 || /[\s:<>|"']/.test(s)) return [];
    const propre = s.replace(/\?[^/]*$/, '').replace(/\/+$/, ''), mot = !imp && /^[\w-]+$/.test(propre);
    // le dossier du fichier lui-même (`new URL('.', import.meta.url)` puis readdir)
    if (!imp && parcourt && (s === '.' || s === './')) return dossiers.get(path.posix.dirname(de)) ?? [];
    if (/^[.*/]*$/.test(propre)) return [];
    // un mot seul (`'src'`, `'test'`) ne désigne un dossier que dans un fichier qui parcourt des dossiers
    if (mot && !parcourt) return [];
    let bases;
    if (propre.startsWith('@shared/')) bases = ['shared/' + propre.slice(8)];
    else if (imp) bases = propre.startsWith('.') ? [path.posix.join(path.posix.dirname(de), propre)] : propre.startsWith('*') ? [propre] : [];
    else bases = [path.posix.dirname(de), ...BASES].map(b => path.posix.join(b, propre.replace(/^\//, '')));
    // `path.join(dossier, '../nom.json')` : le dossier de départ est inconnu, le nom suffit
    const seul = propre.replace(/^(\.\.?\/)+/, ''), r = !imp && NOM_SEUL.test(seul) ? [...(noms.get(seul) ?? [])] : [];
    for (let b of bases) {
      if (ailleurs(b) || /^(client\/public|client|\.)?$/.test(b)) continue;
      if (b.includes('*')) {
        // un motif sans aucun nom fixe (`${a}/${b}`, `${n}-${i}`, `${n}.ts`) désignerait n'importe quoi : ignoré
        if (/[A-Za-z0-9_]{3}/.test(propre.replace(/\.\w+$/, ''))) r.push(...parMotif(b));
        continue;
      }
      if (!suivis.has(b) && suivis.has(b.replace(/\.js$/, '.ts'))) b = b.replace(/\.js$/, '.ts');
      const f = (mot ? [''] : SUITES).map(e => b + e).find(x => suivis.has(x));
      if (f) r.push(f); else r.push(...(dossiers.get(b) ?? []));
    }
    return r;
  };
  const voisins = new Map(), toujours = new Set(), nommes = new Map(), versions = new Set();
  const de = f => {
    let v = voisins.get(f);
    if (v) return v;
    v = new Set(); voisins.set(f, v);
    // une liste tenue dans un JSON nomme des fichiers que son essai ouvre (`"client/src/decor/sud.ts madeleine"`)
    if (f.endsWith('.json') && !SANS_LECTURE.test(f)) for (const [, c] of contenu(f).matchAll(DANS_JSON)) if (suivis.has(c)) v.add(c);
    if (!CODE.test(f)) return v;
    const texte = contenu(f), { imports, chaines } = lire(f, texte);
    for (const s of imports) for (const c of cibles(s, f, true)) v.add(c);
    if (SANS_LECTURE.test(f)) return v;
    if (VERSIONS.test(texte)) versions.add(f);
    if (LANCE.test(texte) || LIT_TOUT.test(texte)) toujours.add(f);
    const parcourt = PARCOURT.test(texte);
    const lus = new Set(chaines.flatMap(accolades).flatMap(s => cibles(s, f, false, parcourt)));
    nommes.set(f, lus);
    for (const c of lus) v.add(c);
    return v;
  };
  const essais = new Map();
  for (const e of fichiers.filter(f => ESSAI.test(f))) {
    const vus = new Set([e]), pile = [e];
    let retenu = false, python = false, lit = false;
    const chemins = new Set();
    while (pile.length) {
      const f = pile.pop();
      for (const g of de(f)) if (!vus.has(g)) { vus.add(g); pile.push(g); }
      if (toujours.has(f)) retenu = true;
      if (versions.has(f)) lit = true;
      for (const g of nommes.get(f) ?? []) chemins.add(g);
      if (f.endsWith('.py') && !python) { python = true; for (const g of fichiers) if (AVEC_PYTHON.test(g)) vus.add(g); }
    }
    // `nomme` : ce qu'une chaîne désigne (et non un import) ; `versions` : peut lire une version du catalogue
    essais.set(e, { fichiers: vus, toujours: retenu, nomme: chemins, versions: lit || python });
  }
  return essais;
}

/** `changes` : [{ etat: 'A' | 'M' | 'D'…, fichier, paquets? }] (un renommage : D puis A ; `paquets` : voir `versionsSeules`). Rend les essais à lancer, et `tout` avec sa raison quand
 * on lance tout. `avant` : le graphe où les fichiers supprimés figurent encore, pour savoir qui lisait leur chemin. */
export function choisir(changes, essais, avant = essais) {
  const tous = [...essais.keys()], entier = raison => ({ tout: true, raison, essais: tous });
  if (!changes.length) return entier('aucun changement lu');
  for (const { etat, fichier } of changes) {
    if (TOUT.test(fichier)) return entier(`${fichier} décide de ce qui tourne`);
    if (!['A', 'M', 'D'].includes(etat)) return entier(`${fichier} : changement « ${etat} »`);
  }
  const choisis = new Set(), aJuger = [];
  for (const c of changes) {
    if (!c.paquets) { aJuger.push(c); continue; }
    // seules des versions changent : les lecteurs des paquets concernés, plus les essais qui lisent le catalogue en texte ou ses versions
    aJuger.push(...c.paquets);
    for (const e of tous) { const x = essais.get(e); if (x.nomme.has(c.fichier) || (x.versions && x.fichiers.has(c.fichier))) choisis.add(e); }
  }
  for (const { etat, fichier } of aJuger) {
    const g = etat === 'D' ? avant : essais, lecteurs = tous.filter(e => g.get(e)?.fichiers.has(fichier));
    // un essai supprimé ne tourne plus : ceux qui listent son dossier sont déjà pris
    if (!lecteurs.length && !DOCUMENT.test(fichier) && !HORS_ESSAIS.test(fichier) && !(etat === 'D' && ESSAI.test(fichier))) return entier(`aucun essai connu ne lit ${fichier}`);
    for (const e of lecteurs) choisis.add(e);
  }
  // ceux qui lancent un sous-processus ou lisent tout le dépôt tournent à chaque changement, documents compris
  for (const e of tous) if (essais.get(e).toujours) choisis.add(e);
  if (choisis.size > PART_TOUT * tous.length) return entier(`${choisis.size} essais sur ${tous.length} concernés`);
  const docs = changes.every(c => DOCUMENT.test(c.fichier));
  return { tout: false, raison: docs ? 'documents seuls' : `${changes.length} fichier(s) changé(s)`, essais: tous.filter(e => choisis.has(e)) };
}

const git = (...a) => execFileSync('git', a, { cwd: RACINE, encoding: 'utf8', maxBuffer: 1e9 }).split('\0').filter(Boolean);
export const suivis = () => git('ls-files', '-z').filter(f => fs.existsSync(path.join(RACINE, f))).sort();
/** Le choix pour HEAD contre `base` ; une erreur (base absente, fichier illisible) est levée. */
function calculer(base, fichiers) {
  const d = git('diff', '--name-status', '--no-renames', '-z', base, 'HEAD', '--');
  const changes = [];
  for (let i = 0; i < d.length; i += 2) changes.push({ etat: d[i], fichier: d[i + 1] });
  const partis = changes.filter(c => c.etat === 'D').map(c => c.fichier), la = new Set(fichiers);
  const essais = graphe(fichiers), avant = partis.length ? graphe([...fichiers, ...partis].sort(), f => (la.has(f) ? lireFichier(f) : '')) : essais;
  for (const c of changes.filter(x => x.etat === 'M' && CATALOGUE.test(x.fichier))) {
    const paquets = versionsSeules(c.fichier, execFileSync('git', ['show', `${base}:${c.fichier}`], { cwd: RACINE, encoding: 'utf8', maxBuffer: 1e9 }), lireFichier(c.fichier));
    if (paquets) c.paquets = paquets;
  }
  return choisir(changes, essais, avant);
}

/** Le choix sur une seule machine (le Mac) : dans le doute, une erreur lance tout. */
export function selection(base) {
  const fichiers = suivis();
  try {
    return calculer(base, fichiers);
  } catch (e) {
    return { tout: true, raison: `choix impossible : ${String(e.message).split('\n')[0]}`, essais: fichiers.filter(f => ESSAI.test(f)) };
  }
}

/** T1205 : le choix d'un lot. Les seize lots d'un passage le font chacun de leur côté : un lot qui lancerait « tout » seul partagerait une
 * autre liste que les autres, et un essai pourrait ne tourner nulle part. Après quelques reprises (un raté passager de Git), il échoue. */
export async function selectionDuLot(base, { essayer = b => calculer(b, suivis()), pauses = [1000, 2000] } = {}) {
  for (let k = 0; ; k++) {
    try {
      return essayer(base);
    } catch (e) {
      if (k >= pauses.length) throw new Error(`choix des essais impossible (${String(e.message).split('\n')[0]}) : le lot s'arrête plutôt que de partager seul, à relancer`);
      await new Promise(r => setTimeout(r, pauses[k]));
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = selection(process.argv[2] ?? 'origin/main');
  console.log(r.essais.join('\n'));
  console.log(`${r.tout ? 'tout' : 'choix'} : ${r.essais.length} essais (${r.raison})`);
}
