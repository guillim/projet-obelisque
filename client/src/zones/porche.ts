// T1055 (docs/lieux/moteur.md, « What a façade with a porch hides ») : ce qu'une longue façade percée d'un seul passage cache des lieux
// d'en face. Règle pure, sans rendu. Deux questions, une seule géométrie : au chantier, quels triangles aucun œil de la région `yeux` ne
// peut voir (ils sortent du dessin tant que la caméra y est) ; à chaque image, quelle boîte la caméra du moment ne peut pas voir. Le doute
// garde toujours : l'image ne change pas (au plus quelques dizaines de pixels d'arête isolés), rien n'apparaît donc au passage d'un seuil.
// Repère de la porte du lieu (`profondeurDe`, `traversDe`) : `s` vers la place, `t` en travers, `z` la hauteur ; trois nombres par point.
import type { ZoneCat } from '@shared/zones';

export type Porche = NonNullable<ZoneCat['porche']>;
type Mur = Porche['murs'][number];

/** Les huit coins de la région des yeux. */
export const coinsYeux = (p: Porche): number[] => { const y = p.yeux, r: number[] = []; for (let k = 0; k < 8; k++) r.push(y[k & 1], y[2 + (k >> 1 & 1)], y[4 + (k >> 2)]); return r; };
/** L'œil (s, t, z) est-il devant la façade à une hauteur connue (`large` : même au-delà des bouts de la région) ? */
export const devantPorche = (p: Porche, s: number, t: number, z: number, large = false): boolean =>
  s >= p.yeux[0] && s <= p.yeux[1] && z >= p.yeux[4] && z <= p.yeux[5] && (large || (t >= p.yeux[2] && t <= p.yeux[3]));

/** Tous les points sont-ils derrière le mur, et tout regard d'un des `yeux` vers eux passe-t-il sous son sommet (et entre ses bouts) ? La
 *  projection d'un convexe est convexe : les coins de la région et ceux du triangle suffisent. */
function derriereMur(m: Mur, yeux: readonly number[], pts: readonly number[], n: number): boolean {
  for (let i = 0; i < n; i += 3) {
    if (pts[i] >= m.face) return false;
    for (let e = 0; e < yeux.length; e += 3) {
      const k = (m.face - yeux[e]) / (pts[i] - yeux[e]);
      if (yeux[e + 2] + k * (pts[i + 2] - yeux[e + 2]) >= m.sommet) return false;
      if (m.bouts) { const t = yeux[e + 1] + k * (pts[i + 1] - yeux[e + 1]); if (t <= m.bouts[0] || t >= m.bouts[1]) return false; }
    }
  }
  return true;
}
/** Aucun regard passant par les deux bouts du passage n'atteint les points, d'où qu'il vienne devant lui, plus haut que `bas`, à `pres` au moins. */
function horsPassage(m: Mur, pres: number, bas: number, pts: readonly number[], n: number): boolean {
  const k = 2 * m.demi / (m.face - m.fond), kz = (m.haut - bas) / (pres - m.fond);
  let g = true, d = true, h = true;
  for (let i = 0; i < n; i += 3) {
    const loin = Math.max(0, m.fond - pts[i]), bord = m.demi + k * loin;
    if (pts[i + 1] <= bord) g = false; if (pts[i + 1] >= -bord) d = false; if (pts[i + 2] <= m.haut + kz * loin) h = false;
  }
  return g || d || h;
}
/** La même chose pour un seul œil : ce qu'il voit au travers des deux bouts, reporté sur le plan de la façade (du seul premier bout, dès qu'un
 *  point est dans l'épaisseur du mur). */
function horsVue(m: Mur, s: number, t: number, z: number, pts: readonly number[], n: number): boolean {
  let t1 = m.demi, t0 = -m.demi, h1 = m.haut, derriere = true;
  for (let i = 0; i < n; i += 3) if (pts[i] > m.fond) derriere = false;
  if (derriere) { const f = (m.face - s) / (m.fond - s); t1 = Math.min(t1, t + f * (t1 - t)); t0 = Math.max(t0, t + f * (t0 - t)); h1 = Math.min(h1, z + f * (h1 - z)); if (t0 >= t1) return true; }
  let g = true, d = true, h = true;
  for (let i = 0; i < n; i += 3) {
    const k = (m.face - s) / (pts[i] - s), x = t + k * (pts[i + 1] - t);
    if (x <= t1) g = false; if (x >= t0) d = false; if (z + k * (pts[i + 2] - z) <= h1) h = false;
  }
  return g || d || h;
}
/** Vrai si aucun œil de la région ne voit rien du convexe `pts` : le premier mur le cache tout entier, et le passage de l'un des murs ne le
 *  montre pas (un mur du fond n'est vu que par le passage du premier : ses bouts sont hors de ce champ, vérifié par l'essai). */
export function jamaisVu(p: Porche, yeux: readonly number[], pts: readonly number[], n = pts.length): boolean {
  return derriereMur(p.murs[0], yeux, pts, n) && p.murs.some((m, i) => horsPassage(m, p.yeux[0], p.yeux[4], pts, n) && (!i || derriereMur(m, yeux, pts, n)));
}
const OEIL = [0, 0, 0];
/** Vrai si l'œil (s, t, z), devant la façade, ne voit rien du convexe `pts`. */
export function pasVu(p: Porche, s: number, t: number, z: number, pts: readonly number[], n = pts.length): boolean {
  OEIL[0] = s; OEIL[1] = t; OEIL[2] = z;
  return derriereMur(p.murs[0], OEIL, pts, n) && p.murs.some((m, i) => horsVue(m, s, t, z, pts, n) && (!i || derriereMur(m, OEIL, pts, n)));
}

/** Une part des triangles vus d'un maillage, d'un seul tenant dans ses indices : son début, leur nombre, les huit coins de sa boîte dans le repère de la porte. */
export interface Tranche { debut: number; nb: number; coins: number[] }
/** Tranches d'un maillage au plus, et triangles d'une tranche au moins. */
const TRANCHES = 12, TRANCHE_MIN = 24;
/** Les triangles que la région peut voir (`null` : tous). Rangés de gauche à droite par tranches (`ranger`, sauf le transparent, dont l'ordre se
 *  voit) : par le porche, un œil n'en voit que quelques-unes qui se suivent. `pos` : positions du rendu (x, hauteur, -y). */
export function vusDuPorche(c: ZoneCat, pos: ArrayLike<number>, idx: Uint16Array | Uint32Array, ranger = true): { idx: Uint16Array | Uint32Array; tranches: Tranche[] } | null {
  const p = c.porche!, yeux = coinsYeux(p), P = new Array<number>(9), nb = pos.length / 3, S = new Float32Array(nb), T = new Float32Array(nb), gardes: number[] = [];
  for (let i = 0; i < nb; i++) { const x = pos[i * 3] - c.x, y = -pos[i * 3 + 2] - c.y; S[i] = x * c.nx + y * c.ny; T[i] = y * c.nx - x * c.ny; }
  for (let i = 0; i < idx.length; i += 3) {
    for (let k = 0; k < 3; k++) { const j = idx[i + k]; P[k * 3] = S[j]; P[k * 3 + 1] = T[j]; P[k * 3 + 2] = pos[j * 3 + 1]; }
    if (!jamaisVu(p, yeux, P)) gardes.push(i);
  }
  if (gardes.length * 3 === idx.length) return null;
  const parts = ranger ? Math.max(1, Math.min(TRANCHES, Math.floor(gardes.length / TRANCHE_MIN))) : 1, milieu = (i: number) => T[idx[i]] + T[idx[i + 1]] + T[idx[i + 2]];
  if (parts > 1) gardes.sort((a, b) => milieu(a) - milieu(b));
  // la part vue est ajoutée au bout des mêmes indices : ni tampon ni état de rendu de plus quand la caméra passe devant la façade
  const tout = new (idx.constructor as Uint16ArrayConstructor)(idx.length + gardes.length * 3), tranches: Tranche[] = []; tout.set(idx);
  for (let n = 0, j = idx.length; n < parts && gardes.length; n++) {
    const debut = j, b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity], coins: number[] = [];
    // dans une tranche, l'ordre du dessin est gardé
    for (const i of gardes.slice(Math.floor(n * gardes.length / parts), Math.floor((n + 1) * gardes.length / parts)).sort((x, y) => x - y)) for (let k = 0; k < 3; k++) {
      const v = tout[j++] = idx[i + k]; [S[v], T[v], pos[v * 3 + 1]].forEach((q, e) => { b[e * 2] = Math.min(b[e * 2], q); b[e * 2 + 1] = Math.max(b[e * 2 + 1], q); });
    }
    for (let k = 0; k < 8; k++) coins.push(b[k & 1], b[2 + (k >> 1 & 1)], b[4 + (k >> 2)]);
    tranches.push({ debut, nb: j - debut, coins });
  }
  return { idx: tout, tranches };
}
/** De la première à la dernière tranche que voit l'œil (s, t, z) : [début, nombre] d'indices, nombre nul s'il n'en voit aucune. */
export function plageVue(p: Porche, s: number, t: number, z: number, l: readonly Tranche[], r: [number, number]): [number, number] {
  let a = 0, b = l.length - 1; while (a <= b && pasVu(p, s, t, z, l[a].coins)) a++; while (b > a && pasVu(p, s, t, z, l[b].coins)) b--;
  r[0] = a <= b ? l[a].debut : 0; r[1] = a <= b ? l[b].debut + l[b].nb - l[a].debut : 0; return r;
}
