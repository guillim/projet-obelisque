// La foire des Tuileries (Paul, 25 déc.) : grande roue, autos tamponneuses et grand huit, sur l'esplanade des Feuillants. Ici, ce qui ne se
// dessine pas : l'implantation, les obstacles, le mouvement de la roue, du train et des autos. La voie du grand huit : foire-rail.ts.
// Docs : docs/domaines/zones.md. Repère du jeu (x est, y nord, z haut).
import * as det from './maths';
import type { BoxShape } from './world';
import { GARE, laVoie, PAS_VOIE, V_AIR, V_NOIR, V_CATAPULTE, type Voie } from './foire-rail';

const TOUR = 2 * Math.PI;
/** Où l'on embarque : à moins de `PORTEE` m, le bouton MONTER est offert. */
export const M_ROUE = 0, M_AUTOS = 1, M_HUIT = 2, PORTEE = 4.5;
export const QUAIS: readonly { x: number; y: number; h: number; nom: string }[] = [
  { x: 331, y: 141.2, h: Math.PI / 2, nom: 'GRANDE ROUE' }, { x: 367, y: 135.6, h: Math.PI / 2, nom: 'TAMPONNEUSES' }, { x: GARE.x + 7, y: 133.6, h: Math.PI / 2, nom: 'GRAND HUIT' },
];
export function quaiProche(x: number, y: number): number {
  let b = -1, d = PORTEE; for (let i = 0; i < QUAIS.length; i++) { const e = det.hypot(QUAIS[i].x - x, QUAIS[i].y - y); if (e < d) { d = e; b = i; } }
  return b;
}

// ---- Grande roue : plan est-ouest, un tour en `tour` s
export const ROUE = { x: 331, y: 147.5, z: 23.2, r: 20, n: 20, tour: 80, pend: 2.35 };
export const angleRoue = (t: number): number => (t / ROUE.tour * TOUR) % TOUR;
/** Plancher de la nacelle k quand la roue a tourné de `a` : [x, z]. */
export function nacelle(k: number, a: number, out: [number, number]): [number, number] {
  const b = a + k * TOUR / ROUE.n; out[0] = ROUE.x + ROUE.r * det.sin(b); out[1] = ROUE.z - ROUE.r * det.cos(b) - ROUE.pend; return out;
}
/** La nacelle la plus basse. */
export function nacelleBasse(a: number): number { return ((Math.round(-a / TOUR * ROUE.n) % ROUE.n) + ROUE.n) % ROUE.n; }

// ---- Autos tamponneuses
export const PISTE = { x: 367, y: 146.4, hw: 13, hh: 8.2, r: 0.98 };
export const AUTO = { v: 7.2, acc: 9, vire: 2.9, adhere: 5, rebond: 0.8, n: 10 };
export interface Auto { x: number; y: number; h: number; vx: number; vy: number; w: number; /** cap de vue, choc de ce pas (m/s) */ choc: number; but: number; bx: number; by: number; recule: number }
/** Tirage déterministe porté par la piste. */
export interface Manege { autos: Auto[]; g: number }
const tire = (m: Manege): number => { m.g = (Math.imul(m.g, 1664525) + 1013904223) >>> 0; return m.g / 4294967296; };
export function manegeNeuf(graine = 7): Manege {
  const m: Manege = { autos: [], g: graine };
  for (let i = 0; i < AUTO.n; i++) m.autos.push({ x: PISTE.x - 10 + (i % 5) * 5, y: PISTE.y + (i < 5 ? -3.6 : 3.6), h: i < 5 ? Math.PI / 2 : -Math.PI / 2, vx: 0, vy: 0, w: 0, choc: 0, but: 0, bx: PISTE.x, by: PISTE.y, recule: 0 });
  return m;
}
/** Un pas. `moi` : rang de l'auto que je conduis (−1 : aucune), `dir` (gauche +) et `gaz` de −1 à 1. */
export function pasManege(m: Manege, moi: number, dir: number, gaz: number, dt: number): void {
  const A = m.autos;
  for (let i = 0; i < A.length; i++) {
    const a = A[i]; a.choc = 0; let d = dir, g = gaz;
    if (i !== moi) {
      // les mannequins : un but au hasard, ou quelqu'un à emboutir ; coincés, ils reculent
      a.but -= dt; if (a.but <= 0) { a.but = 1.2 + 2.4 * tire(m); const c = tire(m), v = c < 0.3 && moi >= 0 ? A[moi] : c < 0.75 ? A[Math.floor(tire(m) * A.length)] : null;
        a.bx = v ? v.x + v.vx * 0.5 : PISTE.x + (tire(m) * 2 - 1) * (PISTE.hw - 2); a.by = v ? v.y + v.vy * 0.5 : PISTE.y + (tire(m) * 2 - 1) * (PISTE.hh - 2); }
      const e = ecart(det.atan2(a.by - a.y, a.bx - a.x), a.h), v = det.hypot(a.vx, a.vy);
      if (a.recule > 0) { a.recule -= dt; d = e > 0 ? -1 : 1; g = -0.8; } else { d = Math.max(-1, Math.min(1, e * 1.8)); g = Math.abs(e) > 1.6 ? 0.45 : 0.82; if (v < 0.35 && tire(m) < dt * 1.6) a.recule = 0.7 + 0.5 * tire(m); }
    }
    const fx = det.cos(a.h), fy = det.sin(a.h); let vf = a.vx * fx + a.vy * fy, vl = -a.vx * fy + a.vy * fx;
    vf += (g * AUTO.v * (g < 0 ? 0.6 : 1) - vf) * Math.min(1, dt * AUTO.acc / AUTO.v * 1.6); vl *= Math.max(0, 1 - dt * AUTO.adhere);
    a.vx = vf * fx - vl * fy; a.vy = vf * fy + vl * fx;
    // on tourne sur place aussi, comme les vraies (roue motrice qui pivote) ; en marche arrière le volant s'inverse
    const but = d * AUTO.vire * (0.35 + 0.65 * Math.min(1, Math.abs(vf) / 3)) * (vf < -0.4 ? -1 : 1); a.w += (but - a.w) * Math.min(1, dt * 7);
    a.h += a.w * dt; a.x += a.vx * dt; a.y += a.vy * dt;
    const lx = PISTE.hw - PISTE.r, ly = PISTE.hh - PISTE.r, k = 1 + AUTO.rebond;
    if (a.x > PISTE.x + lx) { a.x = PISTE.x + lx; if (a.vx > 0) { a.choc = Math.max(a.choc, a.vx); a.vx -= k * a.vx; } } else if (a.x < PISTE.x - lx) { a.x = PISTE.x - lx; if (a.vx < 0) { a.choc = Math.max(a.choc, -a.vx); a.vx -= k * a.vx; } }
    if (a.y > PISTE.y + ly) { a.y = PISTE.y + ly; if (a.vy > 0) { a.choc = Math.max(a.choc, a.vy); a.vy -= k * a.vy; } } else if (a.y < PISTE.y - ly) { a.y = PISTE.y - ly; if (a.vy < 0) { a.choc = Math.max(a.choc, -a.vy); a.vy -= k * a.vy; } }
  }
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
    const a = A[i], b = A[j], dx = b.x - a.x, dy = b.y - a.y, d = det.hypot(dx, dy), D = 2 * PISTE.r; if (d >= D || d < 1e-6) continue;
    const nx = dx / d, ny = dy / d, p = (D - d) / 2; a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p;
    const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (v <= 0) continue;
    // un choc franc renvoie un peu plus que l'élan reçu : c'est la foire
    const q = v * (1 + AUTO.rebond) / 2 + 0.5; a.vx -= q * nx; a.vy -= q * ny; b.vx += q * nx; b.vy += q * ny;
    const s = nx * (a.vy + b.vy) - ny * (a.vx + b.vx); a.w += s * 0.35; b.w -= s * 0.35; a.choc = Math.max(a.choc, v); b.choc = Math.max(b.choc, v);
  }
}
export function ecart(a: number, b: number): number { let d = (a - b) % TOUR; if (d > Math.PI) d -= TOUR; if (d < -Math.PI) d += TOUR; return d; }

// ---- Grand huit : le train
export const TRAIN = { wagons: 4, pas: 2.7, siege: 0.18, gare: 13, attente: 2.2 };
export interface Point { x: number; y: number; z: number; f: [number, number, number]; u: [number, number, number]; v: number; genre: number }
export const pointNeuf = (): Point => ({ x: 0, y: 0, z: 0, f: [1, 0, 0], u: [0, 0, 1], v: 0, genre: 0 });
/** La voie à l'abscisse s (m), qui boucle. */
export function surVoie(s: number, o: Point, v: Voie = laVoie()): Point {
  const L = v.n - 1, q = (((s / PAS_VOIE) % L) + L) % L, i = Math.floor(q), k = q - i, j = i + 1, a = 3 * i, b = 3 * j;
  o.x = v.p[a] + (v.p[b] - v.p[a]) * k; o.y = v.p[a + 1] + (v.p[b + 1] - v.p[a + 1]) * k; o.z = v.p[a + 2] + (v.p[b + 2] - v.p[a + 2]) * k;
  for (let c = 0; c < 3; c++) { o.f[c] = v.f[a + c] + (v.f[b + c] - v.f[a + c]) * k; o.u[c] = v.u[a + c] + (v.u[b + c] - v.u[a + c]) * k; }
  o.v = v.v[i] + (v.v[j] - v.v[i]) * k; o.genre = v.genre[i]; return o;
}
/** Le train : abscisse du wagon de tête, attente en gare. */
export interface Train { s: number; arret: number; tours: number }
export const trainNeuf = (): Train => ({ s: TRAIN.gare, arret: TRAIN.attente, tours: 0 });
const pt = pointNeuf();
/** Avance le train de dt ; il ralentit l'horloge au sommet d'un vol pour qu'on le savoure. Rend la vitesse montrée (m/s). */
export function pasTrain(t: Train, dt: number): number {
  if (t.arret > 0) { t.arret -= dt; return 0; }
  const L = laVoie().long; surVoie(t.s, pt); let v = pt.v;
  // en gare : il s'arrête à sa place, puis repart doucement
  const reste = TRAIN.gare - t.s + (t.s > TRAIN.gare ? L : 0); if (reste < 14 && t.tours >= 0) v = Math.min(v, Math.max(0.25, reste * 0.6));
  const d = Math.min(v * dt, reste <= 1e-6 ? Infinity : reste); t.s += d;
  if (t.s >= L) t.s -= L;
  if (reste > 1e-6 && d >= reste) { t.s = TRAIN.gare; t.arret = TRAIN.attente; t.tours++; t.s += 1e-3; }
  return v;
}
/** Tronçon noir : du premier au dernier point du tunnel [s0, s1]. */
export function tunnel(): [number, number] {
  const g = laVoie().genre; let a = -1, b = 0; for (let i = 0; i < g.length; i++) if (g[i] === V_NOIR || g[i] === V_CATAPULTE) { if (a < 0) a = i; b = i; }
  return [a * PAS_VOIE, b * PAS_VOIE];
}
/** Les vols d'un rail à l'autre : [départ, arrivée] en m. */
export function vols(): [number, number][] {
  const g = laVoie().genre, o: [number, number][] = []; for (let i = 1; i < g.length; i++) if (g[i] === V_AIR && g[i - 1] !== V_AIR) { let j = i; while (g[j] === V_AIR) j++; o.push([(i - 1) * PAS_VOIE, (j - 1) * PAS_VOIE]); }
  return o;
}
/** Le bâtiment du tunnel, le bassin de la chute d'eau et le quai : rectangles [x0, x1, y0, y1]. */
export const NOIR = { x0: 473, x1: 543.5, y0: 145.4, y1: 154.8, z: 7.5 }, BASSIN = { x0: 393, x1: 416, y0: 149.2, y1: 155.4, z: 0.7 }, QUAI = { x0: GARE.x - 1, x1: GARE.x + 14, y0: 135.6, y1: 137.2, z: 1.45 };
/** Pieds de la voie : [x, y, z du dessous de la voie]. Jamais à travers un autre bout de voie, ni dans le bâtiment. */
let pieds: [number, number, number][] | null = null;
export function piedsVoie(): [number, number, number][] {
  if (pieds) return pieds; pieds = []; const v = laVoie(); let depuis = 99;
  for (let i = 0; i < v.n; i++) {
    depuis += PAS_VOIE; const x = v.p[3 * i], y = v.p[3 * i + 1], z = v.p[3 * i + 2]; if (v.genre[i] !== V_AIR && (v.genre[i + 1] === V_AIR || (i > 0 && v.genre[i - 1] === V_AIR))) depuis = 99;   // au bord d'un vol, toujours un pied
    if (v.genre[i] === V_AIR || z < 2.4 || v.u[3 * i + 2] < 0.45 || depuis < 9 || (x > NOIR.x0 - 0.6 && x < NOIR.x1 + 0.6 && y > NOIR.y0 - 0.6 && z < NOIR.z + 1)) continue;
    let libre = true; for (let j = 0; j < v.n && libre; j += 2) if (Math.abs(j - i) > 12 && v.p[3 * j + 2] < z + 1 && Math.abs(v.p[3 * j] - x) < 2 && Math.abs(v.p[3 * j + 1] - y) < 1.7) libre = false;
    if (libre) { pieds.push([x, y, z - 0.9]); depuis = 0; }
  }
  return pieds;
}
/** Baraques (T930) : centre, largeur, profondeur ; ouvertes au sud. `caisse` est ronde (diamètre l). */
export const STANDS = [
  { nom: 'caisse', x: 320, y: 139.5, l: 2.6, p: 2.6 }, { nom: 'gaufres', x: 347, y: 142.4, l: 4.6, p: 2.8 }, { nom: 'barbe', x: 436.6, y: 141.6, l: 5.2, p: 3 }, { nom: 'canards', x: 447.4, y: 141.6, l: 6.8, p: 3.2 }, { nom: 'loterie', x: 459, y: 141.6, l: 7.4, p: 3.2 },
] as const;
/** Arche d'entrée en travers de l'allée (deux mâts), et mâts des guirlandes : [x, y]. */
export const ARCHE = { x: 292, y0: 130, y1: 137.4, r: 0.4 };
export const POTEAUX: readonly (readonly [number, number])[] = [304, 316, 328, 340, 350, 360, 374, 386, 397.4, 413.6, 427, 440.9, 453.3, 466].map(x => [x, 135.2] as const);
const rect = (x0: number, x1: number, y0: number, y1: number, z: number, tag: string): BoxShape => ({ kind: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2, tag, z }) as BoxShape;
/** Tout ce qu'on heurte à pied. */
export function solidesFoire(): (BoxShape | { kind: 'circle'; x: number; y: number; r: number; tag: string; z: number })[] {
  const o: ReturnType<typeof solidesFoire> = [];
  o.push(rect(NOIR.x0, NOIR.x1, NOIR.y0, NOIR.y1, NOIR.z, 'foire-mur'), rect(BASSIN.x0, BASSIN.x1, BASSIN.y0, BASSIN.y1, BASSIN.z, 'foire'), rect(QUAI.x0, QUAI.x1, QUAI.y1, 139.7, QUAI.z, 'foire'));
  // T1295 : on monte à pied sur le quai du grand huit par son escalier ; rambardes et bouts du quai arrêtent, les marches n'arrêtent que les autres
  { const { x0, x1, y0, y1, z } = QUAI, xm = (x0 + x1) / 2, e = 0.06, m = 1.7;
    o.push(rect(x0, x1, y0, y1, z, 'foire-marches'), rect(xm - m, xm + m, y0 - 1.43, y0, z, 'foire-marches'));
    o.push(rect(x0, xm - m, y0, y0 + 2 * e, z + 0.95, 'foire'), rect(xm + m, x1, y0, y0 + 2 * e, z + 0.95, 'foire'), rect(x0, x0 + 2 * e, y0, y1, z + 0.95, 'foire'), rect(x1 - 2 * e, x1, y0, y1, z + 0.95, 'foire'));
    for (const s of [-1, 1]) o.push(rect(xm + s * m - e, xm + s * m + e, y0 - 1.2, y0, z + 0.95, 'foire'));
    for (let k = 0; k <= 3; k++) o.push({ kind: 'circle', x: x0 + 0.3 + k * (x1 - x0 - 0.6) / 3, y: y0 + 0.2, r: 0.1, tag: 'foire', z: 4.5 }); }
  o.push(rect(PISTE.x - PISTE.hw - 0.4, PISTE.x + PISTE.hw + 0.4, PISTE.y - PISTE.hh - 0.4, PISTE.y + PISTE.hh + 0.4, 0.8, 'foire'));
  for (const c of [-1, 1]) for (const d of [-1, 1]) o.push(rect(ROUE.x + c * 9 - 0.7, ROUE.x + c * 9 + 0.7, ROUE.y + d * 3 - 0.7, ROUE.y + d * 3 + 0.7, 6, 'foire'));
  o.push(rect(ROUE.x - 5, ROUE.x + 5, ROUE.y - 1.9, ROUE.y + 1.9, 1, 'foire'));
  // la voie basse, par tronçons de 2 m
  const v = laVoie(); for (let i = 0; i < v.n; i += 8) { const x = v.p[3 * i], y = v.p[3 * i + 1], z = v.p[3 * i + 2]; if (z > 2.7 || v.genre[i] === V_AIR || (x > NOIR.x0 && x < NOIR.x1 && y > NOIR.y0) || (x > BASSIN.x0 && x < BASSIN.x1 && y > BASSIN.y0) || (x > QUAI.x0 && x < QUAI.x1 && y < 139.7)) continue; o.push({ kind: 'circle', x, y, r: 1, tag: 'foire', z }); }
  for (const s of STANDS) o.push(s.nom === 'caisse' ? { kind: 'circle', x: s.x, y: s.y, r: s.l / 2, tag: 'foire', z: 3.5 } : rect(s.x - s.l / 2, s.x + s.l / 2, s.y - s.p / 2, s.y + s.p / 2, 3.5, 'foire'));
  for (const y of [ARCHE.y0, ARCHE.y1]) o.push({ kind: 'circle', x: ARCHE.x, y, r: ARCHE.r, tag: 'foire', z: 4.5 });
  for (const [x, y] of POTEAUX) o.push({ kind: 'circle', x, y, r: 0.2, tag: 'foire', z: 4.5 });
  // rochers derrière le bassin, poteaux du fond de la gare, gencives et arche du tunnel
  o.push(rect(BASSIN.x0 - 0.3, BASSIN.x1 + 0.8, BASSIN.y1, BASSIN.y1 + 2.2, 1.5, 'foire')); for (let k = 0; k <= 3; k++) o.push({ kind: 'circle', x: QUAI.x0 + 0.3 + k * (QUAI.x1 - QUAI.x0 - 0.6) / 3, y: 140.6, r: 0.15, tag: 'foire', z: 4.5 });
  for (const s of [-1, 1]) o.push({ kind: 'circle', x: NOIR.x1 + 0.7, y: 152.5 + s * 2.9, r: 1.1, tag: 'foire', z: 6 });
  o.push({ kind: 'circle', x: NOIR.x0 - 0.1, y: NOIR.y1 + 0.7, r: 0.6, tag: 'foire', z: 3 });
  for (const [x, y, z] of piedsVoie()) o.push({ kind: 'circle', x, y, r: 0.4, tag: 'foire', z: Math.min(z, 6) });
  return o;
}
