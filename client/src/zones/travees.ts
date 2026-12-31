// T1170 : barrières de trottoir, bornes à lisse et lanternes sur pied des lieux (docs/lieux/moteur.md, « Mobilier commun »). Rien ne les déclare dans un
// paquet : on les lit dans les triangles cuits, à leurs hauteurs. Leurs lisses courent d'un bout à l'autre de la rangée ; elles sont coupées ici à chaque
// poteau, avant que le lieu ne se monte, pour que chaque travée soit une pièce que `servir` prend ou laisse seule.
import { finTete } from './annexes';
import type { MailleZone, PaquetZone } from './paquet';

interface Point { x: number; y: number }
/** `s` dans le repère de `q` tourné de `a`. */
export const repere = (q: Point, s: Point, a: number) => { const dx = s.x - q.x, dy = s.y - q.y, c = Math.cos(a), t = Math.sin(a); return [dx * c + dy * t, dy * c - dx * t]; };
export const loin = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** Allonge un attribut (`t` nombres par sommet) des sommets de `S`, où il commence au rang `o`. */
export function allonger(a: ArrayLike<number>, S: number[][], o: number, t: number): Float32Array {
  // T1201 : écrit droit dans le tableau final, sans recopier l'attribut en liste
  const r = new Float32Array(a.length + S.length * t); r.set(a);
  let k = a.length; for (let i = 0; i < S.length; i++) for (let j = o; j < o + t; j++) r[k++] = S[i][j];
  return r;
}
/** Coupe un polygone convexe par `f` = 0 : rend ce qui est du côté positif, ajoute à `S` les triangles du reste ; un sommet est la liste de ses nombres. */
export function couper(S: number[][], poly: number[][], f: (p: number[]) => number) {
  const dedans: number[][] = [], dehors: number[][] = [];
  poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length], u = f(a), v = f(b); (u >= 0 ? dedans : dehors).push(a); if (u * v < 0) { const m = a.map((q, j) => q + (b[j] - q) * u / (u - v)); dedans.push(m); dehors.push(m); } });
  for (let k = 2; k < dehors.length; k++) S.push(dehors[0], dehors[k - 1], dehors[k]);
  return dedans;
}
/** Le dessus d'un poteau : `n` sommets vus, sa place `u` le long de la lisse en cours ; `seul` : une lisse le dépasse et n'en trouve pas d'autre. */
interface Poteau extends Point { n?: number; u?: number; seul?: boolean }
/** Une travée va du poteau `a` au suivant, `b` (`x`, `y` : son milieu ; `long`) et garde le premier ; la dernière de la rangée (`fin`) garde les deux. */
export interface Trouvee extends Point { genre: 'travee' | 'chaine'; a: Poteau; b: Poteau; cap: number; long: number; suite?: Trouvee; fin?: boolean; /** a une travée avant elle */ apres?: boolean; /** jamais détaillée */ doute?: boolean }
/** Hauteur du dessus d'un poteau, puis du milieu de ses lisses, hautes de 7 cm : barrière (gare.py), bornes à lisse (garnier_tour.py). */
const RANGS = [[1.05, 0.255, 0.955], [0.9, 0.675]];
/** Relève ces pièces dans les maillages `vcFlat` de `p` (`p.rangs`) et y coupe les lisses, un maillage par étape. */
export function* relever(p: PaquetZone): Generator<void, void, void> {
  const R: Trouvee[] = p.rangs = [], pieds: Poteau[][] = [[], []], lisses: [MailleZone, [number, number, (Point & { w: number })[]][]][] = [];
  for (const m of p.mailles) if (m.mat === 'vcFlat' && !m.modele && !m.annexe) {
    const P = m.att.position.a, l: (typeof lisses)[0][1] = []; lisses.push([m, l]);
    for (let i = 0; i < finTete(m); i += 3) {
      const V = [0, 1, 2].map(c => { const w = m.idx[i + c], v = w * 3; return { x: P[v], y: -P[v + 2], h: P[v + 1], w }; }), vers = (z: number, e: number) => V.every(v => Math.abs(v.h - z) < e);
      RANGS.forEach(([z, ...L], k) => {
        // `x`, `y` : le centre des `n` sommets déjà vus de ce dessus
        if (vers(z, 0.004)) for (const v of V) { let q = pieds[k].find(q => loin(q, v) < 0.15); if (!q) pieds[k].push(q = { ...v, n: 0 }); q.n!++; q.x += (v.x - q.x) / q.n!; q.y += (v.y - q.y) / q.n!; }
        if (L.some(z => vers(z, 0.039))) l.push([i, k, V]);
      });
    }
    yield;
  }
  for (const [m, L] of lisses) {
    const S: number[][] = [], A = Object.values(m.att), n = m.att.position.a.length / 3;
    for (const [i, k, V] of L) {
      const droite = (a: Point, b: Point) => ({ a, b, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, cap: Math.atan2(b.y - a.y, b.x - a.x), long: loin(a, b) });
      // une lisse a ses sommets à ses deux bouts : sa diagonale donne son milieu `c` et sa demi-longueur `l`, l'arête d'après sa direction, toujours dans le même sens
      const [c, d] = V.map((v, j) => droite(v, V[(j + 1) % 3])).sort((p, q) => q.long - p.long), l = c.long / 2, cap = Math.sin(d.cap + 2) < 0 ? d.cap + Math.PI : d.cap;
      // les poteaux de sa ligne ; elle fait une travée de chaque écart qu'elle couvre au tiers, le reste rogné par un mur ou un autre objet
      const U = pieds[k].filter(q => { const [u, v] = repere(c, q, cap); q.u = u; return Math.abs(v) < 0.07; }).sort((p, q) => p.u! - q.u!);
      // un poteau au bout de la lisse n'a rien à couper ; un sommet : [le long de la rangée, puis tous ses attributs à la suite] ; le triangle d'origine reste, sans aire
      let reste = V.map(v => [repere(c, v, cap)[0], ...A.flatMap(({ a, t }) => [...a.subarray(v.w * t, v.w * t + t)])]), coupee = false;
      U.forEach((q, j) => {
        const o = U[j - 1], u = q.u!; if (o && Math.min(u, l) - Math.max(o.u!, -l) > (u - o.u!) / 3 && !R.some(r => r.a === o && r.b === q)) R.push({ genre: k ? 'chaine' : 'travee', ...droite(o, q) });
        if (Math.abs(u) < l - 0.1) { reste = couper(S, reste, s => s[0] - u); coupee = true; }
        if (Math.abs(u) < l + 0.1 && (!o && u > 0.5 - l || !U[j + 1] && u < l - 0.5)) q.seul = true;
      });
      if (coupee) { couper(S, reste, () => -1); m.idx.fill(V[0].w, i, i + 3); }
    }
    if (!S.length) continue;
    let o = 1;
    for (const q of A) { q.a = allonger(q.a, S, o, q.t); o += q.t; }
    // devant : les bouts qu'une annexe remplace se comptent depuis la fin
    m.idx = new (m.idx.constructor as Uint16ArrayConstructor)([...S.map((_, j) => n + j), ...m.idx]); yield;
  }
  for (const r of R) { r.suite = R.find(q => q.a === r.b); if (r.suite) r.suite.apres = true; else r.fin = true; }
  // rien n'est sûr quand deux travées partent du même poteau ou y finissent (un poteau d'une autre rangée s'en mêle), ni quand une lisse continue sans poteau
  for (const r of R) r.doute = r.fin && r.b.seul || !r.apres && r.a.seul || R.some(q => q !== r && (q.a === r.a || q.b === r.b));
}
