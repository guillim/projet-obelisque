/** T1285 : un lieu rangé tout autour d'un monument où l'on grimpe (docs/lieux/moteur.md). Ses grands maillages font le tour de la place :
 *  leur boîte est toujours à l'image, et tout était dessiné, même dans le dos. Leurs triangles sont donc rangés une fois, au chantier, par
 *  secteurs autour du monument ; à l'image, on ne trace que la suite de secteurs qui se voient. En hauteur s'y ajoute ce que le monument,
 *  tout près de l'œil, cache en entier. Quand rien ou presque ne part, c'est l'ordre du paquet qui est tracé : l'ordre par secteurs, à
 *  triangles égaux, coûtait 5 % d'image. Rien n'apparaît à l'écran : ce qui part est hors du champ ou derrière la pierre. Sans allocation à l'image. */
import { Box3, type Vector3 } from 'three';
import { ARC } from '@shared/arc';

/** Boîte pleine [x0, y0, z0, x1, y1, z1], dans le repère du rendu (y vers le haut, z = -nord). */
export type Plein = readonly [number, number, number, number, number, number];
export interface Monument { x: number; y: number; pleins: readonly Plein[] }
/** Retrait (m) des pleins sous le nu des murs : panneaux et refends creusés dans la pierre. */
const RETRAIT = 0.6;
/** Les pleins de l'Arc : quatre piles entre ses deux passages, ce qui surmonte les petites arches, puis tout au-dessus de la grande (cotes de `arc_etoile.py`). */
function pleinsDeLArc(): Plein[] {
  const L = ARC.demiY - RETRAIT, P = ARC.demiX - RETRAIT, G = 7.31 + RETRAIT, K = 4.22 + RETRAIT, HAUT = 48, l: Plein[] = [];
  const plein = (x0: number, y0: number, z0: number, x1: number, y1: number) => { l.push([ARC.x + x0, z0, -ARC.y - y1, ARC.x + x1, HAUT, -ARC.y - y0]); };
  plein(-P, -L, 29.19 + RETRAIT, P, L);
  for (const [y0, y1] of [[-L, -G], [G, L]]) { plein(-P, y0, 18.68 + RETRAIT, P, y1); plein(-P, y0, 0, -K, y1); plein(K, y0, 0, P, y1); }
  return l;
}
export const MONUMENTS: ReadonlyMap<string, Monument> = new Map([['etoile', { x: ARC.x, y: ARC.y, pleins: pleinsDeLArc() }]]);

/** Part d'un maillage à écarter pour quitter l'ordre du paquet : en dessous, la copie rangée coûterait plus qu'elle ne retire (part choisie, non mesurée). */
export const GAGNE = 0.1;
/** Places d'un triangle dans les nouveaux indices : celle du paquet, puis quatre au plus dans les copies rangées. */
export const PLACES = 5;
/** Secteurs autour du monument, et triangles d'un maillage au moins pour être rangé. */
export const SECTEURS = 24, TOUR_MIN = 900;
interface Secteur { debut: number; nb: number; boite: Box3 }
/** `tout` : les secteurs de tout le maillage ; `peu` : ceux de ses `fin` premiers indices (hauteur.ts). */
export interface Tour { tout: Secteur[]; peu: Secteur[] | null }
/** Les nouveaux indices, et les places du triangle `t` dedans (PLACES au plus, -1 : aucune). */
interface Range { tour: Tour; idx: Uint16Array | Uint32Array; ou: Int32Array }

/** L'ordre du paquet d'abord, puis les triangles rangés par secteur : un seul tampon, donc rien à envoyer en passant de l'un à l'autre. Chaque suite est écrite deux fois : celle qui passe par la couture reste d'un seul tenant, en un seul appel. */
export function parSecteurs(pos: ArrayLike<number>, idx: Uint16Array | Uint32Array, m: Monument, fin = 0): Range {
  const n = idx.length / 3, sect = new Uint8Array(n), ou = new Int32Array(n * PLACES).fill(-1), places = new Uint8Array(n).fill(1);
  for (let t = 0; t < n; t++) {
    let x = 0, z = 0; for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k] * 3; x += pos[v]; z += pos[v + 2]; }
    ou[t * PLACES] = t * 3; sect[t] = Math.min(SECTEURS - 1, Math.floor((Math.atan2(-z / 3 - m.y, x / 3 - m.x) / (2 * Math.PI) + 0.5) * SECTEURS));
  }
  const s = new (idx.constructor as Uint16ArrayConstructor)(3 * idx.length + 2 * fin); s.set(idx); let j = idx.length;
  const serie = (nt: number): Secteur[] => {
    const l: Secteur[] = [];
    for (let tour = 0; tour < 2; tour++) for (let q = 0; q < SECTEURS; q++) {
      const debut = j;
      for (let t = 0; t < nt; t++) if (sect[t] === q) { ou[t * PLACES + places[t]++] = j; for (let k = 0; k < 3; k++) s[j++] = idx[t * 3 + k]; }
      if (tour) continue;
      const b = new Box3(); for (let i = debut; i < j; i++) { const v = s[i] * 3; b.min.x = Math.min(b.min.x, pos[v]); b.min.y = Math.min(b.min.y, pos[v + 1]); b.min.z = Math.min(b.min.z, pos[v + 2]); b.max.x = Math.max(b.max.x, pos[v]); b.max.y = Math.max(b.max.y, pos[v + 1]); b.max.z = Math.max(b.max.z, pos[v + 2]); }
      l.push({ debut, nb: j - debut, boite: b });
    }
    return l;
  };
  return { tour: { tout: serie(n), peu: fin ? serie(fin / 3) : null }, idx: s, ou };
}

const CACHES = new Uint8Array(SECTEURS);
/** Écrit dans `r` [début, nombre] d'indices : tout le tour moins sa plus longue suite de secteurs que `cache` écarte, ou tout dans l'ordre du paquet si c'est trop peu ; nombre nul si rien ne se voit. */
export function plageDuTour(l: readonly Secteur[], cache: (b: Box3) => boolean, r: [number, number]): [number, number] {
  let total = 0; for (let k = 0; k < SECTEURS; k++) { CACHES[k] = +(!l[k].nb || cache(l[k].boite)); total += l[k].nb; }
  let long = 0, suite = 0, bout = -1; for (let k = 0; k < 2 * SECTEURS && suite < SECTEURS; k++) if (CACHES[k % SECTEURS]) { if (++suite > long) { long = suite; bout = k; } } else suite = 0;
  let nb = total; for (let k = 0; k < long; k++) nb -= l[(bout - k) % SECTEURS].nb;
  if (nb > total * (1 - GAGNE)) { r[0] = 0; r[1] = total; return r; }
  r[0] = l[(bout + 1) % SECTEURS].debut; r[1] = nb; return r;
}

/** Le segment de l'œil au point (x, y, z) traverse-t-il le plein ? */
function traverse(p: Plein, o: Vector3, x: number, y: number, z: number): boolean {
  let a = 0, b = 1;
  for (let k = 0; k < 3; k++) {
    const e = k === 0 ? o.x : k === 1 ? o.y : o.z, d = (k === 0 ? x : k === 1 ? y : z) - e;
    if (Math.abs(d) < 1e-6) { if (e < p[k] || e > p[k + 3]) return false; continue; }
    const u = (p[k] - e) / d, v = (p[k + 3] - e) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); if (a > b) return false;
  }
  // un œil dans la pierre (jamais voulu) ne cache rien
  return a > 0;
}
/** La boîte est tout entière dans l'ombre d'un même plein, vue de `o` : l'ombre d'un convexe est convexe, ses huit coins suffisent. */
export function derrierePlein(m: Monument, o: Vector3, b: Box3): boolean {
  for (let i = 0; i < m.pleins.length; i++) {
    let c = 0; while (c < 8 && traverse(m.pleins[i], o, c & 1 ? b.max.x : b.min.x, c & 2 ? b.max.y : b.min.y, c & 4 ? b.max.z : b.min.z)) c++;
    if (c === 8) return true;
  }
  return false;
}
