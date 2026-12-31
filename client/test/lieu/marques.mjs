// T722 : les noms des commerces. La table unique des marques (`docs/lieux/commerces.md`, « Les marques ») et la règle du propriétaire :
// une marque à une ou deux lettres du vrai nom, ou un jeu de mots en italique ; un petit indépendant sous son vrai nom, marqué « (réel) ».
import fs from 'node:fs';

const racine = new URL('../../../', import.meta.url), lire = f => fs.readFileSync(new URL(f, racine), 'utf8');
export const nu = s => s.normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toLowerCase();
/** Nombre de lettres à changer, ajouter ou ôter pour passer de l'un à l'autre. */
export const ecart = (a, b) => { let L = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const M = [i]; for (let j = 1; j <= b.length; j++) M[j] = Math.min(L[j] + 1, M[j - 1] + 1, L[j - 1] + (a[i - 1] !== b[j - 1])); L = M; } return L[b.length]; };
export const MARQUE = / (✓|\(métier\)|\(repris\)|\(réel\))$/;
const sansParenthese = s => s.replace(/\([^)]*\)/g, '').trim(), cases = l => l.split('|').slice(1, -1).map(t => t.trim());
/** [{ vrai, jeu, pun }] : la table unique, trois paires par ligne. */
export function marques() {
  const md = lire('docs/lieux/commerces.md'), a = md.indexOf('## Les marques : table unique'), sec = md.slice(a, md.indexOf('\n## ', a + 5));
  return sec.split('\n').filter(l => l.startsWith('| ') && !/^\| Réel/.test(l)).flatMap(l => { const c = cases(l); return [0, 2, 4].map(i => [c[i], c[i + 1]]); })
    .filter(([v]) => v).map(([v, j]) => ({ vrai: sansParenthese(v), entier: v.replace(/[()]/g, ''), jeu: j.replaceAll('*', ''), pun: /^\*.+\*$/.test(j) }));
}
/** La règle d'une marque : null si elle tient, sinon la raison. */
export const faute = ({ vrai, jeu, pun }) => { const e = ecart(nu(vrai), nu(jeu)); return e === 0 ? 'identique' : e > 2 && !pun ? `${e} lettres d'écart` : null; };
const PAR = new Map(marques().flatMap(m => [[nu(m.vrai), m], [nu(m.entier), m]]));
export const marqueDe = vrai => PAR.get(nu(vrai)) ?? PAR.get(nu(sansParenthese(vrai)));
/** Les mots qui disent eux-mêmes qu'un commerce n'est pas un petit indépendant. */
const CHAINE = /(?<![\p{L}])(chaîne|franchise|réseau)s?(?![\p{L}])/iu;
/** Une ligne de tableau (réel, jeu avec sa marque, ligne entière) : null si elle suit la règle, sinon la raison. */
export function fauteLigne(vrai, jeuMarque, ligne = '') {
  const reel = / \(réel\)$/.test(jeuMarque), jeu = jeuMarque.replace(MARQUE, ''), v = nu(sansParenthese(vrai)) || nu(vrai), j = nu(jeu), m = marqueDe(vrai) ?? marques().find(q => sansParenthese(vrai).startsWith(q.vrai + ' ') && j.includes(nu(q.jeu)));
  if (!j || /^[(—«]/.test(jeu) || /^[(—«]/.test(vrai) || /^voir /.test(jeu)) return null;
  if (m) return reel ? 'marque sous son vrai nom' : j.includes(nu(m.jeu)) || nu(m.jeu).includes(j) && j.length > 6 ? null : `la table dit « ${m.jeu} »`;
  // plusieurs noms dans une case (« Éphèse, ERA ») : chaque marque de la table doit y porter son nom du jeu
  const noms = vrai.split(/ ?[,;/] | et /), cachee = noms.length > 1 && noms.map(marqueDe).find(q => q && !jeu.split(/ ?[,;/] | et /).some(t => nu(t).includes(nu(q.jeu))));
  if (cachee) return `une marque parmi plusieurs noms : la table dit « ${cachee.jeu} »`;
  if (reel && CHAINE.test(ligne)) return 'dit (réel), mais la ligne parle de chaîne';
  if (reel) return j.includes(v) || v.includes(j) ? null : 'dit (réel), diffère du vrai nom';
  // un nom de métier est le même des deux côtés (« Cordonnier ») ; un nom inventé s'écarte d'au moins deux lettres
  return / \(métier\)$/.test(jeuMarque) || j === v && METIERS.has(j) || ecart(nu(vrai), j) >= 2 ? null : 'ni marque, ni (réel), et trop près du vrai nom';
}
/** Le vrai nom écrit en entier dans un texte, pas au milieu d'un mot (« Mûre » n'est pas dans « Mûres »). */
export const cite = (texte, vrai) => new RegExp(`(?<![\\p{L}\\d])${vrai.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'iu').test(texte);
/** T1041 : un fichier Python sans ses commentaires ni ses textes de documentation (un numéro y dit ce qui est vraiment sur la rue), et ses chaînes. */
export function chaines(python) {
  const textes = [];
  const code = python.replace(/"""[\s\S]*?"""|'''[\s\S]*?'''|(['"])((?:\\.|(?!\1)[^\\\n])*)\1|#.*/g, (tout, q, c) => (q ? (textes.push(c), tout) : ''));
  return { code, textes };
}
/** Les marques écrites sous leur vrai nom dans un numéro. Un nom court ou courant (« Orange ») n'est cherché que seul dans une chaîne à capitale :
 *  « orange » est aussi une clef, une couleur, un fruit. */
export function marquesPeintes(python, M = marques()) {
  const { code, textes } = chaines(python), peints = new Set(textes.filter(t => /\p{Lu}/u.test(t)).map(nu));
  return M.filter(m => peints.has(nu(m.vrai)) || m.vrai.length > 6 && cite(code, m.vrai)).map(m => m.vrai);
}
const METIERS = new Set(['Sans objet', 'Théâtre des Mathurins', 'Serrurerie', 'Cordonnier'].map(nu));
/** Toutes les lignes Réel / Jeu des documents : [{ fichier, vrai, jeu, ligne }], `ligne` étant la ligne entière du tableau. */
export function lignes() {
  const R = new Set(['réel', 'vrai nom', 'nom réel', 'nom relevé', 'vrai', 'enseigne réelle', 'réel (osm, date)']), J = new Set(['jeu', 'nom du jeu', 'nom de jeu', 'en jeu', 'dans le jeu']), L = [];
  for (const f of ['docs/', 'docs/lieux/'].flatMap(d => fs.readdirSync(new URL(d, racine)).filter(n => d === 'docs/lieux/' ? n.endsWith('.md') : /^details-.*\.md$/.test(n)).map(n => d + n))) {
    let T = null, table = false;
    for (const l of lire(f).split('\n')) {
      if (/^##? /.test(l)) table = l.includes('Les marques : table unique');
      if (!l.startsWith('|')) { T = null; continue; }
      const c = l.split('|'), b = c.map(t => t.trim().toLowerCase().replaceAll('*', ''));
      if (b.some(t => R.has(t)) && b.some(t => J.has(t))) { T = [b.flatMap((t, i) => R.has(t) ? [i] : []), b.flatMap((t, i) => J.has(t) ? [i] : [])]; continue; }
      if (!T || table || /^\|[\s:|-]+$/.test(l)) continue;
      T[0].forEach((r, i) => { const v = (c[r] ?? '').trim().split(' ; '), j = (c[T[1][i]] ?? '').trim().split(' ; '); (v.length === j.length ? v.map((t, k) => [t, j[k]]) : [[v.join(' ; '), j.join(' ; ')]]).forEach(([a, z]) => a && z && L.push({ fichier: f, vrai: a.replaceAll('*', '').trim(), jeu: z.replaceAll('*', '').trim(), ligne: l })); });
    }
  }
  return L;
}
