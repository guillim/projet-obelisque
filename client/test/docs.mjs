// Contrôle des documents et du code (T58), sans navigateur. Échoue si :
//  1. une ligne du tableau « Next » de PLAN.md est finie (statut done, merged ou dropped) ou son ID est déjà dans PLAN-archive.md ;
//  2. un fichier .ts de client/src ou de shared/ (hors tests) manque à la carte du dépôt (CLAUDE.md §5), ou §5 nomme un .ts disparu ;
//  3. un commentaire `//` avale des instructions écrites après lui sur la même ligne (trois tests désactivés ainsi en déc.) ;
//  4. un nom interdit (CLAUDE.md §3) paraît dans un fichier suivi, un nom de branche ou un message de commit depuis --depuis
//     (défaut : merge-base avec origin/claude/great-faraday-lhth7x). Les noms ne sont pas écrits ici : seules les empreintes
//     SHA-256 de leur forme normalisée (minuscules, sans accents) le sont ; on compare celles des mots et des paires de mots.
// Usage : node test/docs.mjs [--depuis=<rév. git>]
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TOP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const opt = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const git = (...a) => execFileSync('git', a, { cwd: TOP, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const lire = f => fs.readFileSync(path.join(TOP, f), 'utf8');
let fails = 0; const check = (n, ok, d = '') => { console.log(ok ? 'ok  ' : 'ÉCHEC', n, d); if (!ok) fails++; };

// fichiers générés (données) : exclus des contrôles de code
const GENERES = /(^|\/)(humans|anim|crowd|far|map|marks|furniture)-data\.ts$/;

// ---- 1. PLAN.md « Next »
{ const plan = lire('PLAN.md').split('\n'), s = plan.findIndex(l => /^## Next\b/.test(l)), e = plan.findIndex((l, i) => i > s && /^## /.test(l));
  const archives = new Set([...lire('PLAN-archive.md').matchAll(/^\| (T\w+) \|/gm)].map(m => m[1])), mauvais = [];
  for (const l of plan.slice(s, e)) { const m = l.match(/^\| (T\w+) \|/); if (!m) continue;
    const statut = l.split('|')[3].trim().toLowerCase();
    if (/^(done|merged|dropped)/.test(statut)) mauvais.push(`${m[1]} (${statut.slice(0, 20)})`); else if (archives.has(m[1])) mauvais.push(`${m[1]} (déjà archivée)`); }
  check('PLAN.md « Next » sans tâche finie ni archivée', s >= 0 && mauvais.length === 0, mauvais.join(', ')); }

// ---- 2. CLAUDE.md §5 ↔ fichiers .ts
{ const claude = lire('CLAUDE.md'), s5 = claude.slice(claude.indexOf('\n## 5.'), claude.indexOf('\n## 6.'));
  const nommes = new Set([...s5.matchAll(/`([\w.-]+\.ts)`/g)].map(m => m[1]));
  const reels = [...git('ls-files', 'client/src', 'shared').split('\n')].filter(f => /^(client\/src|shared)\/[^/]+\.ts$/.test(f) && !/\.(test|d)\.ts$/.test(f)).map(f => path.basename(f));
  const tous = new Set(git('ls-files', '*.ts').split('\n').map(f => path.basename(f)));
  const manquants = reels.filter(f => !nommes.has(f)), disparus = [...nommes].filter(f => !tous.has(f));
  check('CLAUDE.md §5 nomme chaque fichier .ts de client/src et shared/', manquants.length === 0, manquants.join(', '));
  check('CLAUDE.md §5 ne nomme aucun fichier .ts disparu', disparus.length === 0, disparus.join(', ')); }

// ---- 3. instructions avalées par un commentaire `//`
// Seuls les commentaires de fin de ligne (du code avant `//`) comptent : c'est ainsi qu'une instruction ajoutée en bout de ligne
// disparaît. Le commentaire commence au premier `//` hors chaîne ('…', "…", `…`) et hors adresse (`://`). Il « avale du code » s'il contient
// une instruction JavaScript reconnaissable : mot-clé de déclaration ou de contrôle suivi de code, appel suivi de `;`, accès
// `window.`/`document.`/`await`, ou `p.`, `g.` suivi d'un appel. Zéro faux positif sur le dépôt (vérifié à l'écriture de T58).
const CODE = [
  /(^|;\s*)(await|const|let|var|return|throw)\s+[\w$[{(.]/,
  /(^|;\s*)(if|for|while)\s*\(.*\)\s*[{\w]/,
  /\b(window|document|process)\.\w+(\.\w+)*\s*\(/,
  /[\w$\]]\(.*\);/,
  /\bawait\s+[\w$.]+\(/,
  /\b[\w$]+(\.[\w$]+)+\s*=\s*[^=>\s][^;]*\S;/,
];
function commentaire(l) {
  let q = null;
  for (let i = 0; i < l.length; i++) { const c = l[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/' && l[i + 1] === '/' && l[i - 1] !== ':') return l.slice(0, i).trim() ? l.slice(i + 2) : null;   // commentaire de fin de ligne seulement
    if (c === '/' && l[i + 1] === '*') { const f = l.indexOf('*/', i + 2); if (f < 0) return null; i = f + 1; } }
  return null;
}
const avale = l => { const c = commentaire(l); return c !== null && CODE.some(r => r.test(c.trim())); };
// les deux cas réels de décembre (anim.mjs, a834d60 ; but.mjs, 56d0178) doivent être pris, sinon l'heuristique est trop lâche
const CAS = ["await p.goto('file://' + f + '#test');   // page à mesurer en argument (avant/après) await p.waitForFunction(() => window.__game);",
  'const G2 = await p.evaluate(() => { const g = window.__game; g.goals.cd[0] = 600;   // pas de selfie (T43) en cours L.st.x = 14; L.st.y = -30; L.wait = 40;'];
check('l\'heuristique prend les deux cas réels de décembre', CAS.every(avale));
{ const fichiers = git('ls-files', '*.ts', '*.mjs', '*.js').split('\n').filter(f => f && !GENERES.test(f) && !f.includes('node_modules/'));
  const prises = [];
  for (const f of fichiers) lire(f).split('\n').forEach((l, i) => { if (avale(l)) prises.push(`${f}:${i + 1}: //${commentaire(l).slice(0, 90)}`); });
  check(`aucune instruction après un commentaire // sur la même ligne (${fichiers.length} fichiers)`, prises.length === 0, prises.length ? '\n  ' + prises.join('\n  ') : ''); }

// ---- 4. noms interdits (empreintes seulement)
const INTERDITS = new Set(['77f17d47f27689ddd99039090ef9005b1d164e0e1a6448609cc759921ab98a88', '0f47dd87cde8f88e26dc1933266d37efc303a84dc0445df2fff3cafe7b13a091',
  '3e4b14cfb2680be2408cef912f69cf55612ac7b07a58cd54c913bc3587c3c922']);
const vus = new Map(), h = s => { let r = vus.get(s); if (r === undefined) { r = INTERDITS.has(crypto.createHash('sha256').update(s).digest('hex')); vus.set(s, r); } return r; };
function interdit(texte) {
  const mots = texte.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = 0; i < mots.length; i++) if (mots[i].length < 40 && (h(mots[i]) || (i + 1 < mots.length && h(mots[i] + ' ' + mots[i + 1])))) return true;
  return false;
}
{ const touches = [];
  for (const f of git('ls-files').split('\n').filter(Boolean)) {
    if (interdit(f)) { touches.push(f + ' (nom)'); continue; }
    if (GENERES.test(f) || f.endsWith('.ktx2.txt')) continue;   // données encodées (base64) : des mots de 3 lettres y tombent au hasard
    let buf; try { buf = fs.readFileSync(path.join(TOP, f)); } catch { continue; }
    if (buf.length > 4e6 || buf.subarray(0, 8000).includes(0)) continue;   // binaires et grosses données encodées
    if (interdit(buf.toString('utf8'))) touches.push(f);
  }
  check('aucun nom interdit dans les fichiers suivis', touches.length === 0, touches.join(', '));
  const branches = git('branch', '-a', '--format=%(refname:short)').split('\n').filter(b => b && interdit(b));
  check('aucun nom interdit dans les noms de branche', branches.length === 0, branches.join(', '));
  const depuis = typeof opt.depuis === 'string' ? opt.depuis : git('merge-base', 'HEAD', 'origin/claude/great-faraday-lhth7x');
  const commits = git('log', '--format=%H%x00%B%x01', `${depuis}..HEAD`).split('\x01').map(c => c.trim()).filter(Boolean).filter(c => interdit(c.split('\0')[1] ?? '')).map(c => c.slice(0, 7));
  check(`aucun nom interdit dans les messages de commit depuis ${depuis.slice(0, 12)}`, commits.length === 0, commits.join(', ')); }

process.exit(fails ? 1 : 0);
