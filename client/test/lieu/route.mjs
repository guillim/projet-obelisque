// Chemins des essais de traversée (T824, T825) : de repère en repère avec les vraies aires et les vrais solides, et la chaîne à ouvrir avant de partir.
import { staticGap } from '@shared/world';
import { lignee } from './index.mjs';
import { libre } from './passage.mjs';
import { cat, depuis } from '../porte-voiture.mjs';

// tas binaire : la case la moins chère en tête (un kilomètre de grille)
function entrer(t, e) { let i = t.push(e) - 1; while (i && t[(i - 1) >> 1][0] > e[0]) { t[i] = t[(i - 1) >> 1]; i = (i - 1) >> 1; } t[i] = e; }
function sortir(t) {
  const tete = t[0], e = t.pop();
  if (t.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= t.length) break; if (k + 1 < t.length && t[k + 1][0] < t[k][0]) k++; if (t[k][0] >= e[0]) break; t[i] = t[k]; i = k; } t[i] = e; }
  return tete;
}
/** De repère en repère, sur une grille d'un demi-mètre (A*, une case serrée coûte plus) : des points tous les 4 m ; lève s'il n'y a aucun passage. */
export function route(sims, reperes, pied) {
  // les solides sont repris ici : `libre` ne voit ni les boîtes (`staticGap` vaut 0 dedans, jamais moins) ni un long solide loin de son milieu (B1397)
  // T1201 : des clés en nombres plutôt qu'en chaînes, et les voisins et les huit directions dressés une fois
  const cle = (i, j) => i * 1e6 + j, cases = new Map(), ouvert = libre(sims.map(q => ({ ...q, solides: [] })), pied), bon = (x, y) => ouvert(x, y) && !(cases.get(cle(Math.floor(x / 10), Math.floor(y / 10))) ?? []).some(q => Math.abs(q.x - x) < (q.r ?? Math.hypot(q.hw, q.hh)) + 0.1 && Math.abs(q.y - y) < (q.r ?? Math.hypot(q.hw, q.hh)) + 0.1 && staticGap(q, x, y) < 0.05), r = pied ? 0.55 : 1.3, large = 2.6, vus = new Map();
  for (const q of sims.flatMap(s => s.solides)) {
    const e = (q.r ?? Math.hypot(q.hw, q.hh)) + 0.1;
    for (let i = Math.floor((q.x - e) / 10); i <= Math.floor((q.x + e) / 10); i++) for (let j = Math.floor((q.y - e) / 10); j <= Math.floor((q.y + e) / 10); j++) { const k = cle(i, j); if (!cases.has(k)) cases.set(k, []); cases.get(k).push(q); }
  }
  const huit = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]), pas8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const tient = (x, y, m) => bon(x, y) && huit.every(([c, s]) => bon(x + m * c, y + m * s));
  const prix = (i, j) => { const k = cle(i, j); if (!vus.has(k)) vus.set(k, !tient(i / 2, j / 2, r) ? 0 : tient(i / 2, j / 2, large) ? 1 : 3); return vus.get(k); };
  const tout = [];
  for (let n = 1; n < reperes.length; n++) {
    const [a, b] = [reperes[n - 1], reperes[n]].map(q => q.map(v => Math.round(v * 2))), h = (i, j) => Math.hypot(i - b[0], j - b[1]);
    for (const q of [a, b]) if (!prix(...q)) throw new Error(`repère dans un obstacle : (${q[0] / 2}, ${q[1] / 2})`);
    const de = new Map([[cle(...a), null]]), cout = new Map([[cle(...a), 0]]), tas = [[h(...a), ...a]];
    let fin = null;
    while (tas.length && !fin && de.size < 400_000) {
      const [, i, j] = sortir(tas);
      if (i === b[0] && j === b[1]) { fin = true; break; }
      for (const [u, v] of pas8) {
        const p = prix(i + u, j + v), k = cle(i + u, j + v), c = cout.get(cle(i, j)) + p * Math.hypot(u, v);
        if (p && !(cout.get(k) <= c)) { cout.set(k, c); de.set(k, [i, j]); entrer(tas, [c + h(i + u, j + v), i + u, j + v]); }
      }
    }
    if (!fin) throw new Error(`aucun passage ${pied ? 'à pied' : 'en voiture'} de (${reperes[n - 1]}) à (${reperes[n]})`);
    const bout = []; for (let q = b; q; q = de.get(cle(...q))) bout.push([q[0] / 2, q[1] / 2]);
    bout.reverse(); tout.push(...bout.slice(tout.length ? 1 : 0));
  }
  // lissé sur 2 m de part et d'autre
  const lisse = tout.map((_, i) => { const k = Math.min(4, i, tout.length - 1 - i), q = tout.slice(i - k, i + k + 1); return [0, 1].map(c => q.reduce((t, v) => t + v[c], 0) / q.length); });
  return lisse.filter((_, i) => i % 8 === 0 || i === lisse.length - 1);
}

const bout = z => z.aire.flatMap(([x, y, , h, a = 0]) => [1, -1].map(q => [x - q * (h - 4) * Math.sin(a * Math.PI / 180), y + q * (h - 4) * Math.cos(a * Math.PI / 180)])).reduce((m, q) => (Math.hypot(q[0] - z.x, q[1] - z.y) > Math.hypot(m[0] - z.x, m[1] - z.y) ? q : m));
/** Chaque lieu de la chaîne depuis la place, jusqu'à celui d'où l'on part. */
export const chaine = de => [...lignee(cat(de)).slice(0, -1).flatMap(z => [[...depuis(z.nom, 20, 0), z.nom], [...bout(z), z.nom, 26]]), de];
