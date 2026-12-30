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
export const allonger = (a: ArrayLike<number> & Iterable<number>, S: number[][], o: number, t: number) => new Float32Array([...a, ...S.flatMap(s => s.slice(o, o + t))]);
/** Ajoute à `S` les triangles d'un polygone convexe. */
export const eventail = (S: number[][], f: number[][]) => { for (let k = 2; k < f.length; k++) S.push(f[0], f[k - 1], f[k]); };
/** Coupe un polygone par `f` = 0 : ce qui est du côté positif, puis le reste ; un sommet est la liste de ses nombres. */
export function couper(poly: number[][], f: (p: number[]) => number): [number[][], number[][]] {
  const dedans: number[][] = [], dehors: number[][] = [];
  poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length], u = f(a), v = f(b); (u >= 0 ? dedans : dehors).push(a); if (u * v < 0) { const m = a.map((q, j) => q + (b[j] - q) * u / (u - v)); dedans.push(m); dehors.push(m); } });
  return [dedans, dehors];
}
/** Une travée va d'un poteau au suivant (`x`, `y` : son milieu ; `long`) et garde le premier ; la dernière de la rangée (`fin`) garde les deux. */
export interface Trouvee extends Point { genre: 'travee' | 'chaine'; cap: number; long: number; fin: boolean }
/** Hauteur du dessus d'un poteau, puis du milieu de ses lisses, hautes de 7 cm : barrière (gare.py), bornes à lisse (garnier_tour.py). */
const RANGS = [[1.05, 0.255, 0.955], [0.9, 0.675]];
/** Relève ces pièces dans les maillages `vcFlat` de `p` (`p.rangs`) et y coupe les lisses, un maillage par étape. */
export function* relever(p: PaquetZone): Generator<void, void, void> {
  const R: Trouvee[] = p.rangs = [], M = p.mailles.filter(m => m.mat === 'vcFlat' && !m.modele && !m.annexe), pieds: (Point & { n: number; u?: number })[][] = [[], []], lisses: [MailleZone, number, number, (Point & { w: number })[]][] = [];
  for (const m of M) {
    const P = m.att.position.a;
    for (let i = 0; i < finTete(m); i += 3) {
      const V = [0, 1, 2].map(c => { const w = m.idx[i + c], v = w * 3; return { x: P[v], y: -P[v + 2], h: P[v + 1], w }; }), vers = (z: number, e: number) => V.every(v => Math.abs(v.h - z) < e);
      RANGS.forEach(([z, ...L], k) => {
        // `x`, `y` : le centre des `n` sommets déjà vus de ce dessus
        if (vers(z, 0.004)) for (const v of V) { let q = pieds[k].find(q => loin(q, v) < 0.15); if (!q) pieds[k].push(q = { ...v, n: 0 }); q.n++; q.x += (v.x - q.x) / q.n; q.y += (v.y - q.y) / q.n; }
        if (L.some(z => vers(z, 0.039))) lisses.push([m, i, k, V]);
      });
    }
    yield;
  }
  for (const m of M) {
    const S: number[][] = [], A = Object.values(m.att), n = m.att.position.a.length / 3;
    for (const [o, i, k, V] of lisses) if (o === m) {
      // une lisse a ses sommets à ses deux bouts : du premier au plus éloigné, la rangée ; `U` : ses poteaux, chacun à sa distance `u` du premier bout
      const vers = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x), [a, c, d] = V, b = loin(a, c) > loin(a, d) ? c : d, cap = vers(a, b), l = loin(a, b) / 2;
      const U = pieds[k].filter(q => { const [u, v] = repere(a, q, cap); q.u = u; return Math.abs(u - l) < l + 0.08 && Math.abs(v) < 0.05; }).sort((p, q) => p.u! - q.u!);
      if (!U[1]) continue;
      // un sommet : [le long de la rangée, puis tous ses attributs à la suite] ; le triangle d'origine reste, sans aire
      let reste = V.map(v => [repere(a, v, cap)[0], ...A.flatMap(({ a, t }) => [...a.subarray(v.w * t, v.w * t + t)])]);
      U.slice(1).forEach((q, j) => {
        const o = U[j], fin = !U[j + 2], x = (o.x + q.x) / 2, y = (o.y + q.y) / 2, [apres, f] = couper(reste, s => (fin ? -1 : s[0] - q.u!));
        if (!R.some(r => loin(r, { x, y }) < 0.2)) R.push({ genre: k ? 'chaine' : 'travee', x, y, cap: vers(o, q), long: q.u! - o.u!, fin });
        eventail(S, f); reste = apres;
      });
      m.idx.fill(V[0].w, i, i + 3);
    }
    if (!S.length) continue;
    const I = [...m.idx]; let o = 1;
    for (const q of A) { q.a = allonger(q.a, S, o, q.t); o += q.t; }
    I.splice(finTete(m), 0, ...S.map((_, j) => n + j)); m.idx = new (m.idx.constructor as Uint16ArrayConstructor)(I); yield;
  }
}
