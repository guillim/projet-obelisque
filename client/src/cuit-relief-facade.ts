// T1470 (essai) : les façades de la rue Royale en relief, de près, derrière `?relief`. Ce fichier ne fait que de la géométrie, sans rendu :
// 42 m de rue (onze travées, y de 243,8 à 286), les deux côtés. Repère d'une façade : `s` le long de la rue (le y du jeu), `z` la hauteur, `d` ce
// qui dépasse du mur vers la rue (négatif : en creux).
// Chaque sommet porte DEUX places : celle du relief, et celle de départ, où la façade est exactement celle d'aujourd'hui (mur plat, images peintes)
// ou cachée derrière. Le shader va de l'une à l'autre avec la distance : rien n'apparaît d'un coup.
//  - lot `mur` : ce qui lit l'image peinte de la façade, projetée de face (murs à refends, tableaux, chambranles, menuiseries, portes) ;
//  - lot `taille` : ce qui enveloppe les dalles de pierre du paquet (corniches, bandeaux, balcons) et le fer, en couleurs de sommet.
import type { MailleZone } from './zones/paquet';

export type V = [s: number, z: number, d: number];
/** Une façade : son maillage du paquet, l'abscisse du mur, le sens de la rue. */
export interface Cote { nom: string; maille: string; mat: string; x: number; sens: 1 | -1 }
export const COTES: readonly Cote[] = [{ nom: 'o', maille: 'royale-murs-dos', mat: 'z-mur-dos', x: -13.9, sens: 1 }, { nom: 'e', maille: 'royale-murs', mat: 'z-mur', x: 14.4, sens: -1 }];
/** Onze travées de 23/6 m, calées sur celles du paquet (`tools/map/zones_royale_facades.py`). */
export const PAS = 23 / 6, PREMIERE = 12, TRAVEES = 11, HAUT = 16, /** Fond des arcades du paquet. */ RETRAIT = 0.42;
const BORD = 199.5 - 1.683;
export const debut = (i: number): number => BORD + i * PAS;
export const S0 = debut(PREMIERE), S1 = debut(PREMIERE + TRAVEES);

/** Un tas de triangles, rangés par travée. `dep` : place de départ moins place finale ; `dtex` : de même pour l'image. */
export interface Lot { pos: number[]; dep: number[]; nor: number[]; tex: number[]; dtex: number[]; coul: number[]; idx: number[]; /** Rang du premier indice de chaque travée, puis la fin. */ bornes: number[] }
const lotNeuf = (): Lot => ({ pos: [], dep: [], nor: [], tex: [], dtex: [], coul: [], idx: [], bornes: [] });
interface Facade { mur: Lot; taille: Lot }

const image = (s: number, z: number): [number, number] => [(1.683 + s - 199.5) / 23, (24 + z) / 46];
type Image = (v: V) => [number, number];
const DE_FACE: Image = v => image(v[0], v[1]);
const fixe = (s: number, z: number): Image => { const t = image(s, z); return () => t; };
type Coul = [number, number, number];
/** Teintes de la pierre taillée du paquet, selon que la face regarde le ciel, la rue ou le sol. */
const DESSUS: Coul = [1.78, 1.37, 0.9], FRONT: Coul = [1.38, 1.1, 0.77], DESSOUS: Coul = [0.39, 0.35, 0.29], FER: Coul = [0.035, 0.035, 0.038];
const pierre = (nz: number): Coul => { const a = nz > 0 ? DESSUS : DESSOUS, k = Math.abs(nz); return [0, 1, 2].map(i => FRONT[i] + (a[i] - FRONT[i]) * k) as Coul; };

/** Départ d'une pièce sortie du mur : derrière lui. */
const derriere = (v: V): V => [v[0], v[1], Math.min(v[2], 0) - 0.012];

function quad(l: Lot, p: V[], q: V[], vers: V, im: Image = DE_FACE, im0: Image = im, coul?: Coul): void {
  const a = p[0], b = p[1], c = p[2], e = p[3] ?? p[2], u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [e[0] - b[0], e[1] - b[1], e[2] - b[2]];
  const f = p.length === 3 ? [b[0] - a[0], b[1] - a[1], b[2] - a[2]] : u, g = p.length === 3 ? u : w;
  let n: V = [f[1] * g[2] - f[2] * g[1], f[2] * g[0] - f[0] * g[2], f[0] * g[1] - f[1] * g[0]]; const t = Math.hypot(...n); if (t < 1e-8) return;
  const envers = n[0] * vers[0] + n[1] * vers[1] + n[2] * vers[2] < 0; n = n.map(x => x / t * (envers ? -1 : 1)) as V;
  const o = l.pos.length / 3, C = coul ?? pierre(n[1]);
  for (let i = 0; i < p.length; i++) {
    const v = p[i], d = q[i], t1 = im(v), t0 = im0(d); l.pos.push(...v); l.dep.push(d[0] - v[0], d[1] - v[1], d[2] - v[2]); l.nor.push(...n); l.tex.push(...t1); l.dtex.push(t0[0] - t1[0], t0[1] - t1[1]); l.coul.push(...C);
  }
  const tri = (i: number, j: number, k: number) => { if (envers) l.idx.push(o + i, o + k, o + j); else l.idx.push(o + i, o + j, o + k); };
  tri(0, 1, 2); if (p.length > 3) tri(0, 2, 3);
}
const poly = (l: Lot, p: V[], vers: V, dep: (v: V) => V, im?: Image, coul?: Coul): void => quad(l, p, p.map(dep), vers, im, im, coul);

/** Moulure droite le long de la rue : profil [d, z] de bas en haut. `bouts` : fermer à gauche, à droite. */
function moulure(l: Lot, prof: [number, number][], a: number, b: number, bouts: [boolean, boolean] = [false, false], dep = derriere): void {
  for (let i = 1; i < prof.length; i++) { const [d0, z0] = prof[i - 1], [d1, z1] = prof[i]; poly(l, [[a, z0, d0], [b, z0, d0], [b, z1, d1], [a, z1, d1]], [0, d0 - d1, z1 - z0], dep); }
  for (const [k, s, v] of [[0, a, -1], [1, b, 1]] as const) if (bouts[k]) for (let i = 1; i < prof.length; i++) poly(l, [[s, prof[i - 1][1], 0], [s, prof[i - 1][1], prof[i - 1][0]], [s, prof[i][1], prof[i][0]], [s, prof[i][1], 0]], [v, 0, 0], dep);
}
/** Petite corniche ou dalle avec ses retours : chaque point du profil [d, z] fait le tour de la pièce ; elle déborde de côté comme de face. */
function tablette(l: Lot, prof: [number, number][], a: number, b: number, dep = derriere): void {
  const base = Math.min(...prof.filter(p => p[0] > 0).map(p => p[0])), e = (d: number) => Math.max(d - base, 0) * 0.8;
  for (let i = 1; i < prof.length; i++) {
    const [d0, z0] = prof[i - 1], [d1, z1] = prof[i], e0 = e(d0), e1 = e(d1), v: V = [0, d0 - d1, z1 - z0];
    poly(l, [[a - e0, z0, d0], [b + e0, z0, d0], [b + e1, z1, d1], [a - e1, z1, d1]], v, dep);
    poly(l, [[a - e0, z0, 0], [a - e0, z0, d0], [a - e1, z1, d1], [a - e1, z1, 0]], [e0 - e1 - (z1 - z0), e0 - e1, 0], dep);
    poly(l, [[b + e0, z0, 0], [b + e0, z0, d0], [b + e1, z1, d1], [b + e1, z1, 0]], [z1 - z0 + e1 - e0, e0 - e1, 0], dep);
  }
}
/** Un encadrement le long d'un chemin [s, z, normale sortante (s, z)] : profil [écart vers l'extérieur, d]. `dalle` : le paquet a déjà cet
 *  encadrement, tout plat, épais d'autant ; il en part, rentré de 2 mm pour laisser voir les champs de pierre du paquet ; son champ
 *  du dehors, que le paquet laisse ouvert, se déplie depuis le devant. */
type Chemin = [number, number, number, number][];
function cadre(l: Lot, ch: Chemin, prof: [number, number][], dep: ((v: V) => V) | number, im?: Image): void {
  const W = Math.max(...prof.map(p => p[0])), P0 = (c: Chemin[number], [w, d]: [number, number], e: number): V => P(c, [Math.min(Math.max(w, 0.002), W - 0.008), d > 0.05 || w === W ? e : Math.min(d, 0)]);
  const P = (c: Chemin[number], [w, d]: [number, number]): V => [c[0] + c[2] * w, c[1] + c[3] * w, d];
  for (let j = 1; j < ch.length; j++) for (let i = 1; i < prof.length; i++) {
    const a = ch[j - 1], b = ch[j], p = prof[i - 1], q = prof[i], ns = (a[2] + b[2]) / 2, nz = (a[3] + b[3]) / 2, dw = q[0] - p[0], dd = q[1] - p[1], f = [P(a, p), P(b, p), P(b, q), P(a, q)], v: V = [-dd * ns, -dd * nz, dw];
    // le champ du dedans et son arête lisent la pierre 4 cm plus loin : au bord de l'ouverture, l'image porte déjà son noir
    const m = im ?? (Math.min(p[0], q[0]) < 0.02 ? (x: V) => DE_FACE([x[0] + ns * 0.04, x[1] + nz * 0.04, x[2]]) : DE_FACE);
    if (typeof dep === 'number') quad(l, f, [P0(a, p, dep), P0(b, p, dep), P0(b, q, dep), P0(a, q, dep)], v, m); else poly(l, f, v, dep, m);
  }
}
/** Trois côtés d'une ouverture (jambages et linteau), ou quatre. */
const baie = (a: number, b: number, z0: number, z1: number, ferme = false): Chemin => {
  const r: Chemin = [[a, z0, -1, ferme ? -1 : 0], [a, z1, -1, 1], [b, z1, 1, 1], [b, z0, 1, ferme ? -1 : 0]]; if (ferme) r.push(r[0]); return r;
};
/** Boîte sans dos, de `d0` à `d1`. */
function boite(l: Lot, a: number, b: number, z0: number, z1: number, d0: number, d1: number, dep: (v: V) => V, im?: Image, coul?: Coul): void {
  const f = (p: V[], v: V) => poly(l, p, v, dep, im, coul);
  f([[a, z0, d1], [b, z0, d1], [b, z1, d1], [a, z1, d1]], [0, 0, 1]);
  f([[a, z0, d0], [a, z0, d1], [a, z1, d1], [a, z1, d0]], [-1, 0, 0]); f([[b, z0, d0], [b, z0, d1], [b, z1, d1], [b, z1, d0]], [1, 0, 0]);
  f([[a, z1, d0], [b, z1, d0], [b, z1, d1], [a, z1, d1]], [0, 1, 0]); f([[a, z0, d0], [b, z0, d0], [b, z0, d1], [a, z0, d1]], [0, -1, 0]);
}
/** Console ou agrafe : un profil [d, z] de haut en bas, large de `w0` en haut et `w1` en bas, flancs fermés jusqu'au mur. */
function console_(l: Lot, s: number, w0: number, w1: number, prof: [number, number][], im?: Image): void {
  const n = prof.length - 1, w = (i: number) => (w0 + (w1 - w0) * i / n) / 2;
  for (let i = 1; i <= n; i++) {
    const [d0, z0] = prof[i - 1], [d1, z1] = prof[i], a = w(i - 1), b = w(i);
    poly(l, [[s - a, z0, d0], [s + a, z0, d0], [s + b, z1, d1], [s - b, z1, d1]], [0, d1 - d0, z0 - z1], derriere, im);
    for (const k of [-1, 1]) poly(l, [[s + k * a, z0, 0], [s + k * a, z0, d0], [s + k * b, z1, d1], [s + k * b, z1, 0]], [k, 0, 0], derriere, im);
  }
}
/** Fer rond ou carré le long d'un tracé [s, z, d] : il s'épaissit depuis rien. */
function fer(l: Lot, tr: V[], r: number, cotes = 4): void {
  const an: V[][] = tr.map((p, i) => {
    const a = tr[Math.max(i - 1, 0)], b = tr[Math.min(i + 1, tr.length - 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.hypot(...t) || 1, T = t.map(x => x / n);
    // deux axes en travers : celui qui sort du plan, et l'autre
    const U = Math.abs(T[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], W = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]];
    return Array.from({ length: cotes }, (_, k): V => { const g = (k + 0.5) / cotes * 2 * Math.PI, c = Math.cos(g) * r * 1.3, e = Math.sin(g) * r * 1.3; return [p[0] + U[0] * c + W[0] * e, p[1] + U[1] * c + W[1] * e, p[2] + U[2] * c + W[2] * e]; });
  });
  for (let i = 1; i < tr.length; i++) for (let k = 0; k < cotes; k++) {
    const k2 = (k + 1) % cotes, p = [an[i - 1][k], an[i - 1][k2], an[i][k2], an[i][k]], m = [0, 1, 2].map(c => (p[0][c] + p[1][c] + p[2][c] + p[3][c]) / 4 - (tr[i - 1][c] + tr[i][c]) / 2) as V;
    quad(l, p, [tr[i - 1], tr[i - 1], tr[i], tr[i]], m, undefined, undefined, FER);
  }
}

// ---------------------------------------------------------------- le mur d'aujourd'hui

/** Sommet du paquet dans le repère de la façade : s, z, d, puis ses autres attributs (normale, image, `aFen`), que les coupes interpolent. */
type Som = number[];
const entre = (a: Som, b: Som, t: number): Som => a.map((x, i) => x + (b[i] - x) * t);
/** La part d'un polygone où `signe × (coordonnée − borne)` est positif. */
function couper(p: Som[], axe: 0 | 1, borne: number, signe: 1 | -1): Som[] {
  const r: Som[] = [];
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], x = signe * (a[axe] - borne), y = signe * (b[axe] - borne); if (x >= 0) r.push(a); if (x > 0 && y < 0 || x < 0 && y > 0) r.push(entre(a, b, x / (x - y))); }
  return r;
}
const aire = (p: Som[]): number => { let a = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; a += u[0] * v[1] - v[0] * u[1]; } return Math.abs(a) / 2; };
const bande = (p: Som[], axe: 0 | 1, a: number, b: number): Som[] => { const q = couper(couper(p, axe, a, 1), axe, b, -1); return q.length > 2 && aire(q) > 1e-7 ? q : []; };

/** Ce que le relief remplace, travée par travée : les triangles du plan du mur, et s'il y a une arcade. */
export interface Ancien { plan: Som[][][]; arcade: boolean[]; /** Le paquet porte une lumière cuite (`?cuit`). */ cuit: boolean }
const cleDe = (c: Cote, i: number): string => `relief/${c.nom}${PREMIERE + i}`;
export const clesDe = (c: Cote): string[] => Array.from({ length: TRAVEES }, (_, i) => cleDe(c, i));

/** Met à part, dans le maillage des murs, ce que le relief remplace : un bout par travée (`coupes`, comme les annexes d'un lieu), les grands
 *  panneaux coupés aux bords du tronçon. Le maillage dessine exactement la même chose tant qu'aucun bout n'est caché. */
export function detacher(m: MailleZone, c: Cote): Ancien {
  const noms = ['normal', 'uv', 'aFen'] as const, P = m.att.position, T = noms.map(n => m.att[n]);
  const som = (i: number): Som => [-P.a[3 * i + 2], P.a[3 * i + 1], (P.a[3 * i] - c.x) * c.sens, ...T.flatMap(({ a, t }) => Array.from({ length: t }, (_, k) => a[t * i + k]))];
  const tete: number[] = [], bouts: number[][] = Array.from({ length: TRAVEES }, () => []), plan: Som[][][] = Array.from({ length: TRAVEES }, () => []), arcade = new Array<boolean>(TRAVEES).fill(false), neufs: Som[] = []; let n = P.a.length / 3;
  const poser = (dest: number[], p: Som[]) => { const o = n; for (const v of p) { neufs.push(v); n++; } for (let i = 2; i < p.length; i++) dest.push(o, o + i - 1, o + i); };
  for (let t = 0; t < m.idx.length; t += 3) {
    const I = [m.idx[t], m.idx[t + 1], m.idx[t + 2]], p = I.map(som), lo = Math.min(...p.map(v => v[0])), hi = Math.max(...p.map(v => v[0])), d = p[0][2], plat = p.every(v => Math.abs(v[2] - d) < 1e-3) && p[0][3] * c.sens > 0.9;
    const mur = plat && Math.abs(d) < 0.005, saillie = plat && (Math.abs(d - 0.09) < 0.005 || Math.abs(d - 0.12) < 0.005);
    if (hi <= S0 + 1e-3 || lo >= S1 - 1e-3 || !mur && !saillie) { tete.push(...I); continue; }
    if (saillie) { const i = Math.min(Math.max(Math.floor(((lo + hi) / 2 - S0) / PAS), 0), TRAVEES - 1); bouts[i].push(...I); if (d > 0.1) arcade[i] = true; continue; }
    for (const q of [couper(p, 0, S0, -1), couper(p, 0, S1, 1)]) if (q.length > 2 && aire(q) > 1e-6) poser(tete, q);
    for (let i = 0; i < TRAVEES; i++) { const q = bande(p, 0, debut(PREMIERE + i), debut(PREMIERE + i + 1)); if (q.length) { plan[i].push(q); poser(bouts[i], q); } }
  }
  const allonger = (a: Float32Array, v: (s: Som) => number[]) => { const r = new Float32Array(a.length + neufs.length * v(neufs[0]).length); r.set(a); let o = a.length; for (const s of neufs) for (const x of v(s)) r[o++] = x; return r; };
  if (neufs.length) {
    P.a = allonger(P.a as Float32Array, s => [c.x + s[2] * c.sens, s[1], -s[0]]); let o = 3;
    for (const A of T) { const de = o; A.a = allonger(A.a as Float32Array, s => s.slice(de, de + A.t)); o += A.t; }
  }
  m.idx = new Uint16Array([...tete, ...bouts.flat()]); m.coupes = [...m.coupes ?? [], ...bouts.map((b, i): [string, number] => [cleDe(c, i), b.length / 3])];
  return { plan, arcade, cuit: T[2].a.some(x => x < 0) };
}

/** `aFen` du mur d'aujourd'hui au point (s, z) d'une travée : les coordonnées de la lumière cuite, prolongées depuis le panneau le plus proche. */
export function fenDe(tris: Som[][], s: number, z: number): number[] {
  let mieux = Infinity, r = [0, 0, 0, 0];
  for (const p of tris) for (let k = 2; k < p.length; k++) {
    const a = p[0], b = p[k - 1], c = p[k], D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-9) continue;
    const u = ((s - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (z - a[1])) / D, v = ((b[0] - a[0]) * (z - a[1]) - (s - a[0]) * (b[1] - a[1])) / D, hors = Math.max(-u, -v, u + v - 1, 0);
    if (hors < mieux) { mieux = hors; r = [8, 9, 10, 11].map(i => a[i] + (b[i] - a[i]) * u + (c[i] - a[i]) * v); if (!hors) return r; }
  }
  return r;
}

// ---------------------------------------------------------------- les pièces d'une travée

/** Joints creux du rez-de-chaussée : mêmes hauteurs que les refends peints. */
const REFEND = { z0: 1.1, pas: 0.44, haut: 6.6, creux: 0.03, trait: 0.024, chanfrein: 0.022 };
const refends = (): number[] => { const r: number[] = []; for (let z = REFEND.z0; z < REFEND.haut; z += REFEND.pas) r.push(z); return r; };
/** L'image d'une bande de joint se lit un peu plus haut : le trait sombre peint ferait double emploi avec le vrai creux. */
const sansTrait: Image = v => image(v[0], v[1] + 0.11);
/** Profondeur du mur à refends : les joints se referment aux deux bouts du tronçon, où le mur d'à côté est plat. */
const creux = (s: number, z: number): number => {
  const R = REFEND; let p = 0;
  for (const j of refends()) { const e = z < j ? j - z : z > j + R.trait ? z - j - R.trait : 0; p = Math.max(p, 1 - e / R.chanfrein); }
  return p <= 1e-6 ? 0 : -R.creux * p * Math.min(1, Math.max(0, Math.min(s - S0, S1 - s) / 0.05));
};
const BANDEAU = 6.7;
/** Fenêtres d'une travée, mesures de l'image peinte : demi-largeur, bas, haut, fond du tableau ; `vu` : la part du vitrage que les ombres peintes laissent libre ; carreaux. */
interface Fenetre { l: number; z0: number; z1: number; fond: number; vu: [number, number, number, number]; col: number; rang: number }
const NOBLE: Fenetre = { l: 0.7, z0: 7.5, z1: 10.6, fond: 0.34, vu: [-0.52, 0.6, 7.6, 10.43], col: 2, rang: 5 };
const ETAGE: Fenetre = { l: 0.65, z0: 12.15, z1: 14.15, fond: 0.3, vu: [-0.47, 0.57, 12.27, 14.06], col: 2, rang: 3 };
const ENTRESOL: Fenetre = { l: 0.49, z0: 4.15, z1: 5.2, fond: 0.28, vu: [-0.42, 0.45, 4.25, 5.1], col: 2, rang: 2 };
/** Un brin de bois clair de l'image : la menuiserie le lit partout. */
const BOIS = fixe(debut(13) + PAS / 2, 9.05);
const alea = (n: number): number => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** `leger` : la moitié des triangles (moulures à moins de pans, fer carré sans volutes, pas de denticules ni de lames). */
interface Finesse { leger: boolean }

function fenetre(l: Lot, c: number, f: Fenetre, { leger }: Finesse, n: number, persienne: 'non' | 'pliee' | 'close'): void {
  const a = c - f.l, b = c + f.l, d = -f.fond, plat = (v: V): V => [v[0], v[1], 0], V_ = f.vu;
  // le vitrage recule ; l'ombre peinte de ses bords laisse la place aux vrais tableaux
  const vu: Image = v => image(c + V_[0] + (v[0] - a) / (b - a) * (V_[1] - V_[0]), V_[2] + (v[1] - f.z0) / (f.z1 - f.z0) * (V_[3] - V_[2])), q: V[] = [[a, f.z0, d], [b, f.z0, d], [b, f.z1, d], [a, f.z1, d]];
  quad(l, q, q.map(plat), [0, 0, 1], vu, DE_FACE);
  // tableaux : la pierre claire du chambranle, repliée
  for (const [s, v] of [[a, 1], [b, -1]] as const) poly(l, [[s, f.z0, 0.02], [s, f.z1, 0.02], [s, f.z1, d], [s, f.z0, d]], [v, 0, 0], plat, p => image(s - v * (0.03 + 0.3 * Math.abs(p[2])), p[1]));
  poly(l, [[a, f.z1, 0.02], [b, f.z1, 0.02], [b, f.z1, d], [a, f.z1, d]], [0, -1, 0], plat, p => image(p[0], f.z1 + 0.02 + 0.3 * Math.abs(p[2])));
  poly(l, [[a, f.z0, 0.02], [b, f.z0, 0.02], [b, f.z0 + 0.02, d], [a, f.z0 + 0.02, d]], [0, 1, 0], plat, p => image(p[0], f.z0 - 0.05 - 0.2 * Math.abs(p[2])));
  // menuiserie : dormant, deux vantaux, petits-bois ; chaque brin s'épaissit depuis son axe
  const brin = (s0: number, s1: number, z0: number, z1: number, e: number) => { const droit = s1 - s0 < z1 - z0, m = droit ? (s0 + s1) / 2 : (z0 + z1) / 2; boite(l, s0, s1, z0, z1, d - 0.005, d + e, v => (droit ? [m, v[1], 0] : [v[0], m, 0]), BOIS); };
  const h = f.z1 - f.z0;
  brin(a, a + 0.05, f.z0, f.z1, 0.06); brin(b - 0.05, b, f.z0, f.z1, 0.06); brin(a + 0.05, b - 0.05, f.z1 - 0.05, f.z1, 0.06); brin(a + 0.05, b - 0.05, f.z0, f.z0 + 0.09, 0.07);
  brin(c - 0.045, c + 0.045, f.z0 + 0.09, f.z1 - 0.05, 0.065); if (!leger) brin(c - 0.018, c + 0.018, f.z0 + 0.09, f.z1 - 0.05, 0.085);
  for (const k of [-1, 1]) {
    const x0 = k < 0 ? a + 0.05 : c + 0.045, x1 = k < 0 ? c - 0.045 : b - 0.05, zb = f.z0 + 0.09, zh = f.z1 - 0.05;
    if (!leger) { brin(x0, x0 + 0.04, zb, zh, 0.045); brin(x1 - 0.04, x1, zb, zh, 0.045); brin(x0 + 0.04, x1 - 0.04, zb, zb + 0.06, 0.045); brin(x0 + 0.04, x1 - 0.04, zh - 0.045, zh, 0.045); }
    for (let j = 1; j < f.col; j++) { const m = x0 + (x1 - x0) * j / f.col; brin(m - 0.013, m + 0.013, zb, zh, 0.03); }
    for (let j = 1; j < f.rang; j++) { const z = f.z0 + h * j / f.rang; brin(x0, x1, z - 0.013, z + 0.013, 0.032); }
  }
  // persiennes de fer : pliées dans le tableau, ou closes ; chaque lame s'ouvre depuis un trait
  if (persienne === 'non') return;
  const zb = f.z0 + 0.03, zh = f.z1 - 0.02, lames = leger ? 0 : Math.round((zh - zb) / 0.07);
  const vantail = (p: [number, number], q2: [number, number], clos: boolean) => {
    const t = Math.hypot(q2[0] - p[0], q2[1] - p[1]), u = [(q2[0] - p[0]) / t, (q2[1] - p[1]) / t], no = u[0] < 0 ? [u[1], -u[0]] : [-u[1], u[0]], S = (x: number, e: number): [number, number] => [p[0] + u[0] * x + no[0] * e, p[1] + u[1] * x + no[1] * e];
    const face = (x0: number, x1: number, z0: number, z1: number, e0: number, e1: number, zm = (z0 + z1) / 2) => { const A = S(x0, e0), B = S(x1, e0), C = S(x1, e1), D = S(x0, e1);
      poly(l, [[A[0], z0, A[1]], [B[0], z0, B[1]], [C[0], z1, C[1]], [D[0], z1, D[1]]], [no[0], 0.01, no[1]], v => (clos ? [v[0], zm, v[2]] : [p[0], v[1], 0]), BOIS); };
    for (const [x0, x1] of [[0, 0.03], [t - 0.03, t]]) face(x0, x1, zb, zh, 0.012, 0.012);
    face(0.03, t - 0.03, zb, zb + 0.06, 0.012, 0.012); face(0.03, t - 0.03, zh - 0.05, zh, 0.012, 0.012);
    for (let j = 0; j < lames; j++) { const z = zb + 0.06 + (zh - zb - 0.11) * j / lames, e = (zh - zb - 0.11) / lames; face(0.03, t - 0.03, z, z + e * 0.72, 0.014, -0.012); face(0.03, t - 0.03, z + e * 0.72, z + e, -0.012, 0.014); }
    if (!lames) face(0.03, t - 0.03, zb + 0.06, zh - 0.05, 0, 0);
  };
  for (const k of [-1, 1]) {
    const e = k < 0 ? a : b, w = f.l / 2;
    if (persienne === 'close') { const x = k < 0 ? 0 : 1; for (const j of [0, 1]) vantail([a + (x * 2 + j) * w, -0.13], [a + (x * 2 + j + 1) * w, -0.13], true); continue; }
    vantail([e - k * 0.012, -0.03], [e - k * (0.05 + 0.03 * alea(n + k)), -0.24], false); vantail([e - k * 0.085, -0.24], [e - k * 0.07, -0.03], false);
  }
}

const CHAMBRANLE: [number, number][] = [[-0.003, 0.02], [-0.003, 0.085], [0.012, 0.1], [0.03, 0.1], [0.042, 0.082], [0.1, 0.082], [0.108, 0.1], [0.13, 0.108], [0.15, 0.132], [0.172, 0.138], [0.182, 0.125], [0.182, 0]];
const CHAMBRANLE_L: [number, number][] = [[-0.003, 0.02], [-0.003, 0.098], [0.1, 0.082], [0.15, 0.132], [0.182, 0.125], [0.182, 0]];
const plan0 = (v: V): V => [v[0], v[1], 0];
const arrondi = (n: number, f: (t: number) => [number, number]): [number, number][] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** Volute de console : de haut en bas, grosse en haut, petite en bas. */
const volute = (n: number, d0: number, d1: number, z0: number, z1: number): [number, number][] => arrondi(n, t => [d1 + (d0 - d1) * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, t * 1.15))) + 0.028 * Math.sin(t * Math.PI * 3), z0 + (z1 - z0) * t]);

/** Le garde-corps d'un balcon : lisses, barreaux, frise d'anneaux, deux volutes en C par panneau. */
function gardeCorps(l: Lot, c: number, f: Finesse): void {
  const D = 0.3, a = c - 0.94, b = c + 0.94, zb = 7.525, zh = 8.37, zf = 8.13;
  const tour = (z: number, r: number) => { fer(l, [[a, z, 0.02], [a, z, D]], r); fer(l, [[a, z, D], [b, z, D]], r); fer(l, [[b, z, D], [b, z, 0.02]], r); };
  boite(l, a - 0.03, b + 0.03, zh, zh + 0.035, D - 0.03, D + 0.03, v => [v[0], zh, D], undefined, FER); for (const s of [a, b]) boite(l, s - 0.025, s + 0.025, zh, zh + 0.03, 0, D, v => [s, zh, v[2]], undefined, FER);
  tour(zb, 0.016); tour(zf, 0.011);
  for (const s of [a, b]) fer(l, [[s, 7.44, D], [s, zh, D]], 0.02, 6);
  const n = f.leger ? 9 : 17, pas = (b - a) / n;
  for (let i = 1; i < n; i++) { const s = a + i * pas, milieu = !f.leger && Math.abs(i - n / 2) < 2; if (!milieu) fer(l, [[s, zb, D], [s, zf, D]], 0.0085); }
  for (const s of [a, b]) fer(l, [[s, zb, 0.15], [s, zf, 0.15]], 0.0085);
  if (f.leger) return;
  const rond = (s: number, z: number, r: number, t0: number, t1: number, k: number) => { const P: V[] = []; for (let i = 0; i <= k; i++) { const g = t0 + (t1 - t0) * i / k; P.push([s + Math.cos(g) * r, z + Math.sin(g) * r, D]); } fer(l, P, 0.0085); };
  const m = Math.round((b - a) / 0.235), p2 = (b - a) / m, rf = (zh - zf) / 2 - 0.012; for (let i = 0; i < m; i++) rond(a + (i + 0.5) * p2, (zh + zf) / 2, rf, 0, 2 * Math.PI, 12);
  // médaillon du milieu : deux C adossés, un anneau
  const zm = (zb + zf) / 2, sp = (k: number, v: number) => { const P: V[] = []; for (let i = 0; i <= 16; i++) { const t = i / 16, g = -0.5 * Math.PI + t * 2.6 * Math.PI, r = 0.115 * (1 - 0.72 * t); P.push([c + k * (0.03 + 0.115 + Math.cos(g) * r * 1.0), zm + v * (0.145 + Math.sin(g) * r), D]); } fer(l, P, 0.009); };
  for (const k of [-1, 1]) for (const v of [-1, 1]) sp(k, v); rond(c, zm, 0.045, 0, 2 * Math.PI, 10); fer(l, [[c, zb, D], [c, zm - 0.045, D]], 0.0085); fer(l, [[c, zm + 0.045, D], [c, zf, D]], 0.0085);
}

/** Vantaux de porte cochère, sur le fond de l'arcade : mêmes panneaux que l'image. */
function porte(l: Lot, c: number, f: Finesse): void {
  const D = -RETRAIT + 0.01, dep = (v: V): V => [v[0], v[1], -RETRAIT - 0.01], pr: [number, number][] = f.leger ? [[-0.07, 0], [-0.045, 0.05], [0, 0.03]] : [[-0.085, 0], [-0.07, 0.035], [-0.05, 0.05], [-0.035, 0.05], [-0.02, 0.03], [0, 0.03], [0.012, 0.012]];
  const P = pr.map(([w, d]): [number, number] => [w, D + d]);
  poly(l, [[c - 1.3, 0, D], [c + 1.3, 0, D], [c + 1.3, 4.5, D], [c - 1.3, 4.5, D]], [0, 0, 1], dep);
  for (const k of [-1, 1]) for (const [z0, z1] of [[0.19, 1.05], [1.3, 2.2], [2.34, 3.24], [3.41, 4.29]]) { const a = k < 0 ? c - 1.09 : c + 0.09, b = a + 1; cadre(l, baie(a, b, z0, z1, true), P, dep); if (!f.leger) cadre(l, baie(a + 0.22, b - 0.22, z0 + 0.22, z1 - 0.22, true), [[0.05, D], [0.02, D + 0.025], [-0.01, D + 0.03]], dep); }
  boite(l, c - 0.035, c + 0.035, 0.05, 4.45, D, D + 0.055, dep); boite(l, c - 1.28, c + 1.28, 0.02, 0.14, D, D + 0.04, dep);
  for (const k of [-1, 1]) fer(l, arrondi(8, t => [0, 0]).map((_, i): V => [c + k * 0.15 + Math.cos(i * Math.PI / 4) * 0.055, 1.28 + Math.sin(i * Math.PI / 4) * 0.055, D + 0.06]), 0.011);
}
/** L'imposte en éventail d'une arcade, et son linteau de bois. */
function imposte(l: Lot, c: number, f: Finesse): void {
  const D = -RETRAIT, z = 4.59, e = 0.045, dep = (v: V): V => [v[0], v[1], D - 0.01];
  boite(l, c - 1.28, c + 1.28, 4.44, z, D, D + 0.07, dep); boite(l, c - 1.29, c + 1.29, 4.49, 4.54, D, D + 0.1, dep);
  for (const g of [35, 73, 107, 145].map(x => x * Math.PI / 180)) {
    const u = [Math.cos(g), Math.sin(g)], n = [-u[1] * 0.02, u[0] * 0.02], r = 1.17, q = (t: number, k: number, d: number): V => [c + u[0] * t + n[0] * k, z + u[1] * t + n[1] * k, d];
    poly(l, [q(0.1, -1, D + e), q(r, -1, D + e), q(r, 1, D + e), q(0.1, 1, D + e)], [0, 0, 1], dep); for (const k of [-1, 1]) poly(l, [q(0.1, k, D), q(r, k, D), q(r, k, D + e), q(0.1, k, D + e)], [n[0] * k, n[1] * k, 0], dep);
  }
  const N = f.leger ? 10 : 24, arc = (r: number): Chemin => arrondi(N, t => [0, t]).map(([, t]) => { const g = Math.PI * (1 - t); return [c + Math.cos(g) * r, 4.5 + Math.sin(g) * r, Math.cos(g), Math.sin(g)]; });
  cadre(l, arc(1.23), [[-0.03, D], [-0.02, D + 0.06], [0.06, D + 0.07]], dep);
}

/** Le haut plein de la travée, percé de ses deux fenêtres. */
function murHaut(l: Lot, a: number, b: number, c: number): void {
  const pan = (s0: number, s1: number, z0: number, z1: number) => poly(l, [[s0, z0, 0], [s1, z0, 0], [s1, z1, 0], [s0, z1, 0]], [0, 0, 1], plan0);
  let z = BANDEAU; for (const f of [NOBLE, ETAGE]) { pan(a, b, z, f.z0); pan(a, c - f.l, f.z0, f.z1); pan(c + f.l, b, f.z0, f.z1); z = f.z1; } pan(a, b, z, HAUT);
}
/** Le rez-de-chaussée et l'entresol : les panneaux du paquet, ouvertures comprises, recoupés à chaque arête de joint. `ombre` : côté sans
 *  soleil, le joint garde le trait sombre peint et presque la normale du mur ; sinon le ciel le teinte en bleu et le sol en ocre. */
function murBas(l: Lot, plan: Som[][], c: number, entresol: boolean, ombre: boolean): void {
  const R = REFEND, zs = [0, ...refends().flatMap(j => [j - R.chanfrein, j, j + R.trait, j + R.trait + R.chanfrein]), BANDEAU], f = ENTRESOL;
  if (entresol) zs.push(f.z0, f.z1); zs.sort((a, b) => a - b);
  const ss = [S0, S0 + 0.05, S1 - 0.05, S1]; if (entresol) ss.push(c - f.l, c + f.l); ss.sort((a, b) => a - b);
  for (const p of plan) for (let j = 1; j < zs.length; j++) { const q = bande(p, 1, zs[j - 1], zs[j]); if (!q.length) continue;
    for (let k = 1; k < ss.length; k++) { const r = bande(q, 0, ss[k - 1], ss[k]); if (!r.length) continue;
      if (entresol && zs[j] <= f.z1 + 1e-6 && zs[j - 1] >= f.z0 - 1e-6 && ss[k] <= c + f.l + 1e-6 && ss[k - 1] >= c - f.l - 1e-6) continue;
      const P = r.map((v): V => [v[0], v[1], creux(v[0], v[1])]), zm = (zs[j - 1] + zs[j]) / 2, joint = creux((S0 + S1) / 2, zm) < 0; for (let i = 2; i < P.length; i++) { const t = [P[0], P[i - 1], P[i]]; quad(l, t, t.map(plan0), [0, 0, 1], joint && !ombre ? sansTrait : DE_FACE, DE_FACE);
        if (joint && ombre) for (let o = l.nor.length - 9; o < l.nor.length; o += 3) { const z = l.nor[o + 1] * 0.12, e = Math.hypot(l.nor[o], z, l.nor[o + 2]); l.nor[o] /= e; l.nor[o + 1] = z / e; l.nor[o + 2] /= e; } } } }
}
/** Les pleins du mur à une hauteur : [début, fin] le long de la rue, dans une travée. */
export function pleins(plan: Som[][], z: number): [number, number][] {
  const r: [number, number][] = [];
  for (const p of plan) { const x: number[] = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if ((a[1] - z) * (b[1] - z) < 0) x.push(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1])); } if (x.length > 1) r.push([Math.min(...x), Math.max(...x)]); }
  r.sort((a, b) => a[0] - b[0]); const u: [number, number][] = []; for (const q of r) { const d = u[u.length - 1]; if (d && q[0] < d[1] + 1e-3) d[1] = Math.max(d[1], q[1]); else u.push([...q]); }
  return u;
}

/** Les deux tas d'une façade, une travée par étape. */
export function* batir(c: Cote, ancien: Ancien, fin: Finesse): Generator<void, Facade, void> {
  const mur = lotNeuf(), taille = lotNeuf(), L = fin.leger;
  for (let i = 0; i < TRAVEES; i++) {
    const n = PREMIERE + i, a = debut(n), b = a + PAS, m = a + PAS / 2, impair = n % 2 === 1, arcade = ancien.arcade[i], seuls: [boolean, boolean] = [i === 0, i === TRAVEES - 1], g = n * 7 + (c.sens > 0 ? 0 : 100);
    mur.bornes.push(mur.idx.length); taille.bornes.push(taille.idx.length);
    murBas(mur, ancien.plan[i], m, impair, c.sens > 0); murHaut(mur, a, b, m);
    // soubassement, avec ses retours à chaque ouverture
    for (const [s0, s1] of pleins(ancien.plan[i], 0.33)) moulure(mur, [[0.045, 0], [0.045, 0.6], [0.035, 0.63], [0, 0.65]], s0, s1, [s0 > a + 0.01 || seuls[0], s1 < b - 0.01 || seuls[1]]);
    fenetre(mur, m, NOBLE, fin, g, 'non'); const clos = alea(g + 3); fenetre(mur, m, ETAGE, fin, g + 50, clos < 0.2 ? 'close' : 'pliee');
    for (const f of [NOBLE, ETAGE]) cadre(mur, baie(m - f.l, m + f.l, f.z0 - 0.02, f.z1), L ? CHAMBRANLE_L : CHAMBRANLE, 0.09);
    if (impair) { fenetre(mur, m, ENTRESOL, fin, g + 90, 'non'); cadre(mur, baie(m - 0.49, m + 0.49, 4.15, 5.2), (L ? CHAMBRANLE_L : CHAMBRANLE).map(([w, d]) => [w, d * 0.5]), v => [v[0], v[1], Math.min(v[2], 0)]); tablette(mur, [[0, 3.96], [0.07, 3.98], [0.08, 4.02], [0.1, 4.05], [0.1, 4.12], [0, 4.155]], m - 0.68, m + 0.68); }
    if (arcade) {
      const N = L ? 14 : 32, ch: Chemin = [[m - 1.3, 0.66, -1, 0], ...arrondi(N, t => [0, t]).map(([, t]): Chemin[number] => { const q = Math.PI * (1 - t); return [m + Math.cos(q) * 1.3, 4.5 + Math.sin(q) * 1.3, Math.cos(q), Math.sin(q)]; }), [m + 1.3, 0.66, 1, 0]];
      const prof: [number, number][] = L ? [[-0.002, 0], [-0.002, 0.135], [0.17, 0.122], [0.22, 0.165], [0.27, 0.15], [0.27, 0]] : [[-0.002, 0], [-0.002, 0.13], [0.012, 0.145], [0.03, 0.145], [0.04, 0.125], [0.15, 0.122], [0.158, 0.14], [0.178, 0.143], [0.198, 0.158], [0.215, 0.175], [0.25, 0.18], [0.27, 0.165], [0.27, 0]];
      cadre(mur, ch, prof, 0.12);
      // le tableau de l'arcade, avec la pierre de l'archivolte repliée ; il part de derrière celui du paquet
      const hors = (v: V, w: number): V => { const z = Math.max(v[1], 4.5), q = [v[0] - m, z === 4.5 ? 0 : v[1] - 4.5], t = Math.hypot(q[0], q[1]); return [v[0] + q[0] / t * w, v[1] + q[1] / t * w, v[2]]; };
      cadre(mur, [[m - 1.3, 0, -1, 0], ...ch.slice(1, -1), [m + 1.3, 0, 1, 0]], [[-0.004, -RETRAIT], [-0.004, 0.01]], v => hors(v, 0.02), v => DE_FACE(hors(v, 0.03 + 0.5 * Math.max(0, -v[2]))));
      // dés au pied de l'archivolte, agrafe à la clé
      for (const k of [-1, 1]) boite(mur, k < 0 ? m - 1.6 : m + 1.3, k < 0 ? m - 1.3 : m + 1.6, 0, 0.665, 0, 0.19, derriere);
      console_(mur, m, 0.42, 0.28, [[0, 6.56], [0.2, 6.56], [0.21, 6.5], [0.17, 6.48], ...volute(L ? 5 : 14, 0.3, 0.19, 6.46, 5.8), [0, 5.8]], v => image(v[0], Math.max(v[1], 5.92)));
      // l'arcade sans boutique : sa porte cochère et son imposte
      if (n === 14 || n === 20 && c.nom === 'e') porte(mur, m, fin); if (n === 14 || c.nom === 'e' && (n === 12 || n === 20)) imposte(mur, m, fin);
    }
    // descente d'eau peinte au début de chaque maison
    if (n % 6 === 0) { const R = 0.06, s = a + 0.17, k = L ? 5 : 9; for (const [r, z0, z1] of [[R, 0.05, 15.4], ...(L ? [] : [3, 6.4, 9.3, 12.2].map(z => [R + 0.018, z, z + 0.09]))]) for (let j = 1; j <= k; j++) { const p = (t: number, z: number): V => { const q = Math.PI * (t / k); return [s - Math.cos(q) * r, z, 0.03 + Math.sin(q) * r * 1.2]; }; const e = Math.PI * (j - 0.5) / k; poly(mur, [p(j - 1, z0), p(j, z0), p(j, z1), p(j - 1, z1)], [-Math.cos(e), 0, Math.sin(e)], derriere); } }
    // appui filant du second étage, peint aujourd'hui
    moulure(mur, [[0, 11.56], [0.035, 11.58], [0.05, 11.62], [0.05, 11.68], [0.075, 11.7], [0.075, 11.74], [0, 11.775]], a, b, seuls);
    moulure(mur, [[0, 14.88], [0.03, 14.9], [0.045, 14.93], [0.02, 14.965], [0, 14.97]], a, b, seuls);

    // --- pierre qui enveloppe celle du paquet
    moulure(taille, L ? [[0, 6.6], [0.08, 6.66], [0.18, 6.69], [0.18, 6.97], [0, 7.04]] : [[0, 6.56], [0.03, 6.57], [0.05, 6.62], [0.09, 6.655], [0.1, 6.68], [0.168, 6.69], [0.168, 6.83], [0.18, 6.84], [0.19, 6.88], [0.22, 6.92], [0.235, 6.93], [0.235, 6.965], [0, 7.02]], a, b, seuls);
    moulure(taille, L ? [[0, 15.28], [0.1, 15.36], [0.25, 15.44], [0.25, 15.61], [0.63, 15.61], [0.63, 15.84], [0.76, 15.98], [0.76, 16.035], [0, 16.07]] : [[0, 15.2], [0.03, 15.21], [0.045, 15.26], [0.09, 15.31], [0.16, 15.345], [0.2, 15.36], [0.2, 15.39], [0.245, 15.4], [0.245, 15.61], [0.56, 15.612], [0.56, 15.6], [0.615, 15.6], [0.615, 15.79], [0.63, 15.8], [0.64, 15.83], [0.68, 15.87], [0.72, 15.92], [0.745, 15.96], [0.76, 15.97], [0.76, 16.035], [0, 16.07]], a, b, seuls);
    if (!L) for (let k = 0, N = 19, p = PAS / N; k < N; k++) boite(taille, a + k * p + 0.045, a + k * p + 0.155, 15.44, 15.6, 0.24, 0.34, v => [v[0], v[1], 0.2]);
    // corniche du premier étage sur deux consoles
    tablette(taille, L ? [[0, 10.86], [0.2, 10.89], [0.31, 11], [0.34, 11.08], [0.34, 11.115], [0, 11.15]] : [[0, 10.8], [0.1, 10.81], [0.12, 10.85], [0.2, 10.88], [0.22, 10.9], [0.31, 10.9], [0.31, 11], [0.325, 11.01], [0.34, 11.05], [0.375, 11.08], [0.385, 11.09], [0.385, 11.12], [0, 11.17]], m - 1.0, m + 1.0);
    for (const k of [-1, 1]) console_(taille, m + k * 0.965, 0.15, 0.11, [[0, 10.885], [0.25, 10.885], [0.25, 10.85], [0.22, 10.84], ...volute(L ? 4 : 12, 0.24, 0.07, 10.83, 10.3), [0, 10.28]]);
    // dalle de balcon sur deux consoles, appui du second
    tablette(taille, L ? [[0, 7.22], [0.28, 7.25], [0.33, 7.3], [0.35, 7.43], [0, 7.435]] : [[0, 7.2], [0.24, 7.215], [0.26, 7.24], [0.3, 7.255], [0.33, 7.28], [0.34, 7.3], [0.34, 7.37], [0.355, 7.38], [0.365, 7.405], [0.355, 7.43], [0, 7.44]], m - 0.95, m + 0.95);
    for (const k of [-1, 1]) console_(taille, m + k * 0.72, 0.16, 0.12, [[0, 7.24], [0.3, 7.24], ...volute(L ? 4 : 10, 0.28, 0.1, 7.22, 6.99), [0, 6.97]]);
    tablette(taille, L ? [[0, 11.93], [0.16, 11.95], [0.21, 12], [0.22, 12.14], [0, 12.145]] : [[0, 11.9], [0.1, 11.91], [0.13, 11.94], [0.18, 11.95], [0.205, 11.97], [0.205, 12.06], [0.22, 12.07], [0.235, 12.1], [0.22, 12.14], [0, 12.15]], m - 0.915, m + 0.915);
    gardeCorps(taille, m, fin);
    yield;
  }
  mur.bornes.push(mur.idx.length); taille.bornes.push(taille.idx.length);
  return { mur, taille };
}
