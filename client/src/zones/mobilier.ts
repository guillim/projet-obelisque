// T1070, T1111 : mobilier commun des lieux (docs/lieux/moteur.md, « Mobilier commun »). Les pièces simples d'une rue sont cuites dans ses grands
// maillages `vcFlat`, ou posées en copies (`i-potelet`…) ; on les y retrouve par leur place et leur dessin, sans refaire le paquet. Près du joueur,
// la pièce simple sort du dessin (triangles dégénérés dans l'index, copie sautée) et le modèle détaillé (mobilier-modeles.ts) entre dans la
// réserve : deux maillages pour tous les lieux ouverts, de taille fixe, donc deux appels de dessin, et un nombre de triangles borné (`servir`).
import * as THREE from 'three';
import type { SolidShape } from '@shared/world';
import type { PaquetZone } from './paquet';
import { bruit, MODELES, ouvertureRue, type Genre, type Modele } from './mobilier-modeles';

/** Lieux sans pièce au dessin commun (raisons : moteur.md) ; tous les autres, et les futurs, passent par la bibliothèque. */
export const SANS_MOBILIER: readonly string[] = ['tuileries', 'carrousel', 'louvre', 'carree', 'rivoli', 'rohan', 'lazare', 'invalides', 'cardinet'];
/** Triangles ajoutés près du joueur, au plus : modèles entrés moins pièces simples sorties, plus les platanes proches ; tous lieux confondus. */
export const PLAFOND = 10000;
/** Seuil (m) de l'échange, et sa marge de part et d'autre. `LOIN` : plus loin pour les genres dont l'échange se voyait à 20 m (couleurs et enseigne du
 *  métro, affiches du kiosque, grille sans version simple) ; peu nombreux ou légers, ils tiennent dans les 10 000 triangles. */
export const SEUIL = 20, MARGE = 1.5, LOIN: Partial<Record<Genre, number>> = { metro: 45, kiosque: 50, grille: 30 };
export const estPres = (d: number, avant: boolean, genre: Genre): boolean => d < (LOIN[genre] ?? SEUIL) + (avant ? MARGE : -MARGE);

/** La pièce simple d'un genre : où sont ses sommets ([hauteur, rayon autour du pied jusqu'à cette hauteur], du bas vers le haut) ; ses triangles, au
 *  moins (le découpage du paquet en ajoute, ses faces cachées en manquent), et leur aire (m², bornes), qui dit le dessin ; la teinte (linéaire,
 *  rouge) de ses faces au soleil. */
interface Simple { profil: [number, number][]; tri: number; aire: [number, number]; ton?: number }
export const SIMPLES: Record<Exclude<Genre, 'grille'>, Simple> = {
  borne: { profil: [[9, 0.3]], tri: 22, aire: [0.6, 0.67], ton: 0.4 }, potelet: { profil: [[9, 0.2]], tri: 12, aire: [0.3, 0.37], ton: 0.042 },
  feu: { profil: [[9, 0.46]], tri: 30, aire: [2.7, 5], ton: 0.034 }, mat: { profil: [[6.8, 0.3], [9, 0.85]], tri: 25, aire: [3, 4.3], ton: 0.063 },
  candelabre: { profil: [[3.9, 0.3], [9, 0.95]], tri: 68, aire: [4.9, 5.2], ton: 0.021 }, kiosque: { profil: [[9, 2]], tri: 216, aire: [52, 52.6] },
  metro: { profil: [], tri: 135, aire: [19.4, 20.6] }, corbeille: { profil: [[9, 0.31]], tri: 41, aire: [1.4, 1.5], ton: 0.7 },
};
/** Modèles de copies qui peuvent porter le dessin commun, et le tour du modèle détaillé. */
const COPIES: Record<string, [Exclude<Genre, 'grille'>, number]> = { potelet: ['potelet', 0], borne: ['borne', 0], corbeille: ['corbeille', 0], reverbere: ['candelabre', Math.PI / 2] };
export interface Piece { genre: Genre; x: number; y: number; /** cap du modèle (sim) */ cap: number; /** part du soleil, 0 à 1 */ jour: number; /** [rang du maillage, premier indice du triangle] */ tris: [number, number][]; /** pièce simple posée en copie : rangs du lot et de la copie */ lot?: [number, number]; /** triangles de la pièce simple */ simple: number; pres: boolean }
/** Un maillage cuit du lieu ; `fixe` : ses indices au-delà bougent (une annexe les réécrit). */
export interface Cuite { g: THREE.BufferGeometry; fixe: number }

/** Triangles lus et comparaisons triangle × pièce entre deux pauses d'`isoler`. */
export const PAS = 4000;
const NOMS = ['position', 'normal', 'color', 'uv'];
const angle = (s?: SolidShape) => (s?.kind === 'box' ? Math.atan2(s.sa ?? 0, s.ca ?? 1) : 0);
type Lue = Piece & { ca: number; sa: number };
/** Les pièces d'un lieu, d'après sa vie et ses solides ; `tris` encore vides, `ca` et `sa` : le repère de la pièce cuite. */
function recenser(p: PaquetZone): Lue[] {
  const l: Lue[] = [], S = p.sim.solides, P = (genre: Genre, x: number, y: number, a = 0, cap = a) => { l.push({ genre, x, y, cap, jour: 1, tris: [], simple: 0, pres: false, ca: Math.cos(a), sa: Math.sin(a) }); };
  for (const m of p.vie.mobilier) {
    const [g, x, y] = m as [string, number, number];
    if (g === 'reverbere') {
      // les bras d'un candélabre sont en travers de son solide ; la crosse d'un mât, le long (`isoler` dit de quel côté)
      const s = S.find(s => s.tag === 'zone-reverbere' && Math.hypot(s.x - x, s.y - y) < 0.05), a = angle(s), haut = s && s.z! > 6; P(haut ? 'mat' : 'candelabre', x, y, a, haut ? a : a + Math.PI / 2);
    }
    else if (g in SIMPLES && g !== 'feu') P(g as Genre, x, y);
  }
  for (const s of S) {
    if (s.tag === 'zone-arbre') P('grille', s.x, s.y, angle(s));
    // tous n'ont pas de ligne de vie (magenta.py) ; `isoler` lit leur cap
    if (s.tag === 'zone-feu') P('feu', s.x, s.y, 0, NaN);
    // solide de 1,1 m de haut et son mât, à (-1 ; 2,25) de lui dans le repère de la pièce : une bouche de métro (voirie.py), qui descend vers son -y
    const m = s.tag === 'zone-borne' && s.z === 1.1 && S.find(q => q.z === 3 && Math.abs(Math.hypot(q.x - s.x, q.y - s.y) - 2.462) < 0.02);
    if (m) { const a = Math.atan2(m.y - s.y, m.x - s.x) - 1.989; P('metro', s.x - 0.05 * Math.sin(a), s.y + 0.05 * Math.cos(a), a, a - Math.PI / 2); }
  }
  return l;
}
function dans(q: Lue, dx: number, dy: number, h: number): boolean {
  // au pied d'un arbre : ce que le lieu y dessine déjà (sa propre grille, une bordure, un bac)
  if (q.genre === 'grille') return h > 0.105 && h < 0.5 && Math.hypot(dx, dy) < 1.1;
  if (q.genre === 'metro') { const u = dx * q.ca + dy * q.sa, v = dy * q.ca - dx * q.sa; return (Math.abs(u) < 0.92 && Math.abs(v) < 2.07) || Math.hypot(u + 1, v - 2.2) < 0.25; }
  return Math.hypot(dx, dy) < (SIMPLES[q.genre].profil.find(([z]) => h < z)?.[1] ?? 0);
}
/** Dit si la grille d'un arbre tiendrait tout entière sur des dalles de trottoir : le dessus du sol à 10 cm, et « dalles » dans le masque des matières
 *  du lieu (`sol-m`, second canal), au centre et à trois coins au moins (le bord d'un trottoir a parfois sa bande). Terre, sable, gazon et enrobé n'en ont pas. */
function dallage(p: PaquetZone, masque: Uint8Array): (q: Lue) => boolean {
  const m = p.mailles.find(m => m.nom === `${p.nom}-sol`), t = p.tex.find(t => t.nom === 'sol-m'); if (!m || !t || !masque.length) return () => false;
  const P = m.att.position.a, U = m.att.uv.a, I = m.idx, pli = (v: number, n: number) => Math.floor((v - Math.floor(v)) * n);
  return s => {
    const c = s.ca * 0.74, d = s.sa * 0.74, pts = [[0, 0], [c - d, d + c], [-c - d, c - d], [d - c, -d - c], [c + d, d - c]].map(([x, y]) => [s.x + x, -s.y - y, -1, 0]);
    for (let i = 0; i < I.length; i += 3) {
      const A = I[i] * 3, B = I[i + 1] * 3, C = I[i + 2] * 3;
      if (Math.min(P[A], P[B], P[C]) > s.x + 1.1 || Math.max(P[A], P[B], P[C]) < s.x - 1.1 || Math.min(P[A + 2], P[B + 2], P[C + 2]) > 1.1 - s.y || Math.max(P[A + 2], P[B + 2], P[C + 2]) < -1.1 - s.y) continue;
      for (const q of pts) {
        const f = (u: number, v: number) => (P[v] - P[u]) * (q[1] - P[u + 2]) - (P[v + 2] - P[u + 2]) * (q[0] - P[u]), c = f(A, B), a = f(B, C), b = f(C, A), S = a + b + c;
        if (!S || a / S < 0 || b / S < 0 || c / S < 0) continue;
        const L = (g: ArrayLike<number>, n: number, k: number) => (a * g[A / 3 * n + k] + b * g[B / 3 * n + k] + c * g[C / 3 * n + k]) / S, h = L(P, 3, 1);
        if (h > q[2]) { q[2] = h; q[3] = masque[(pli(L(U, 2, 1), t.h) * t.l + pli(L(U, 2, 0), t.l)) * t.c + 1]; }
      }
    }
    return pts.every(q => q[2] > 0.09 && q[2] < 0.105) && pts[0][3] > 190 && pts.filter(q => q[3] > 190).length > 3;
  };
}
/** Attribue à chaque pièce les triangles cuits dont les trois sommets sont chez elle ; ne garde que celles qui ont le dessin de leur modèle. `masque` : les octets de `sol-m`,
 *  que le chantier du lieu lâche une fois envoyés. */
export function* isoler(p: PaquetZone, cuites: readonly Cuite[], masque = p.tex.find(t => t.nom === 'sol-m')?.data ?? new Uint8Array(0)): Generator<void, Piece[], void> {
  // `T` : de quel côté penche la tête d'un mât ; clarté cuite des faces du pied au soleil ; de quel côté est ce qui dépasse 1 m (le poteau d'une corbeille : il change avec la rue)
  const l: Lue[] = [], sur = dallage(p, masque), sol = p.mailles.find(m => m.nom === `${p.nom}-sol`)?.tri ?? 0;
  let fait = 0;
  for (const q of recenser(p)) { if (q.genre !== 'grille') l.push(q); else { if (sur(q)) l.push(q); if ((fait += sol) > PAS) { fait = 0; yield; } } }
  // `T` : de quel côté penche la tête d'un mât ; clarté cuite des faces du pied au soleil ; de quel côté est ce qui dépasse 1 m (le poteau d'une corbeille : il change avec la rue) ; aire
  const tete = l.map(() => [0, 0, 0, 0, 0]);
  // les pièces rangées par case : un triangle n'est comparé qu'à celles qui sont à moins de 3 m (la plus grande, le métro, tient dans 2,8 m)
  const cases = new Map<number, number[]>(), cle = (x: number, y: number) => Math.floor(x / 6) * 1e4 + Math.floor(y / 6);
  l.forEach((q, k) => { for (const c of new Set([-3, 3].flatMap(u => [-3, 3].map(v => cle(q.x + u, q.y + v))))) cases.set(c, [...cases.get(c) ?? [], k]); });
  for (let m = 0; m < cuites.length; m++) {
    const { g, fixe } = cuites[m], [pos, nor, coul] = NOMS.map(n => g.attributes[n]?.array), idx = g.index!.array;
    for (let i = 0; i < fixe; i += 3) {
      const a = idx[i] * 3, ici = cases.get(cle(pos[a], -pos[a + 2])) ?? [];
      // une étape de montage : `PAS` triangles et comparaisons au plus, à une case près
      if ((fait += 1 + ici.length) > PAS) { fait = 0; yield; }
      for (const k of ici) {
        const q = l[k], S = [0, 1, 2].map(c => { const v = idx[i + c] * 3; return [pos[v] - q.x, -pos[v + 2] - q.y, pos[v + 1]]; }); if (!S.every(v => dans(q, v[0], v[1], v[2]))) continue;
        // le disque « sens interdit » accroché à un feu reste au lieu
        if (q.genre === 'feu' && S.every(v => v[2] > 1.95 && v[2] < 2.5) && S.some(v => Math.abs(v[2] - S[0][2]) > 0.01)) continue;
        q.tris.push([m, i]); const T = tete[k]; T[4] += aire(S); if (q.genre === 'grille') continue;
        const s = SIMPLES[q.genre];
        for (const [x, y, h] of S) { if (h > 6.8) T[0] += x * q.ca + y * q.sa; if (h > 1) { T[2] += x; T[3] += y; } }
        // un feu regarde du côté de sa lentille verte, la seule allumée ; sans elle, son cap reste inconnu et il reste simple
        if (q.genre === 'feu' && coul[a + 1] > 0.2 && coul[a + 1] > 3 * coul[a]) q.cap = Math.atan2(-nor[a + 2], nor[a]);
        // la face d'un pied tournée vers le soleil : sa teinte cuite dit si un immeuble la couvre
        if (s.ton && pos[a + 1] < 1 && nor[a + 1] < 0.5 && nor[a] * SOLEIL[0] + nor[a + 1] * SOLEIL[1] + nor[a + 2] * SOLEIL[2] > 0.3) T[1] = Math.max(T[1], coul[a] / s.ton);
      }
    }
  }
  l.forEach((q, k) => { const [d, t, x, y] = tete[k]; if (d < 0) q.cap += Math.PI; if (q.genre === 'corbeille') q.cap = Math.atan2(y, x); if (t) q.jour = Math.min(1, Math.max(0.27, t)); q.simple = q.tris.length; });
  const L: Piece[] = l.filter((q, k) => (q.genre === 'grille' ? !q.simple : q.cap === q.cap && commun(q.genre, q.simple, tete[k][4])));
  // les pièces posées en copies : le modèle du lot dit une fois pour toutes si son dessin est le commun ; elles sont peintes en plein soleil
  p.inst.forEach((d, k) => {
    const c = COPIES[d.modele], m = c && p.mailles.find(m => m.modele && m.nom === d.modele); if (!m) return;
    const P = m.att.position.a; let s = 0; for (let i = 0; i < m.idx.length; i += 3) s += aire([0, 1, 2].map(j => { const v = m.idx[i + j] * 3; return [P[v], P[v + 1], P[v + 2]]; }));
    if (commun(c[0], m.tri, s)) for (let i = 0, a = d.poses; i < a.length / 5; i++) if (!a[i * 5 + 1] && a[i * 5 + 4] === 1) L.push({ genre: c[0], x: a[i * 5], y: -a[i * 5 + 2], cap: a[i * 5 + 3] + c[1], jour: 1, tris: [], lot: [k, i], simple: m.tri, pres: false });
  });
  return L;
}
const aire = ([a, b, c]: number[][]) => { const u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
const commun = (g: Exclude<Genre, 'grille'>, n: number, a: number) => { const s = SIMPLES[g]; return n >= s.tri && a > s.aire[0] && a < s.aire[1]; };
/** Vers le soleil, repère du rendu (`VERS_SOLEIL` de tools/map/zones_outils.py). */
const SOLEIL = [-0.794, 0.507, 0.336];

const attr = (g: THREE.BufferGeometry, nom: string, a: Float32Array, n: number) => g.setAttribute(nom, new THREE.BufferAttribute(a, n));
/** Une géométrie simple percée d'un rectangle (centre, axe, étendues) dans ses faces à plat du trottoir : trémie du métro. */
export function percer(g: THREE.BufferGeometry, x: number, y: number, cap: number, [x0, x1, w]: readonly [number, number, number]): void {
  // un sommet : [le long, en travers, puis tous ses attributs à la suite]
  const A = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], ix = g.index!.array, c = Math.cos(cap), s = Math.sin(cap), garde: number[] = [], neufs: number[][] = [];
  const P = g.attributes.position.array, lire = (v: number) => { const dx = P[v * 3] - x, dy = -P[v * 3 + 2] - y; return [dx * c + dy * s, dy * c - dx * s, ...A.flatMap(([, a]) => Array.from(a.array.slice(v * a.itemSize, (v + 1) * a.itemSize)))]; };
  const demi = [(p: number[]) => p[0] - x0, (p: number[]) => x1 - p[0], (p: number[]) => p[1] + w, (p: number[]) => w - p[1]];
  for (let i = 0; i < ix.length; i += 3) {
    const t = [ix[i], ix[i + 1], ix[i + 2]]; let reste = t.map(lire);
    if (t.some(v => P[v * 3 + 1] > 0.3) || demi.some(f => reste.every(p => f(p) <= 0))) { garde.push(...t); continue; }
    for (const f of demi) {
      const dedans: number[][] = [], dehors: number[][] = [];
      reste.forEach((a, k) => { const b = reste[(k + 1) % reste.length], u = f(a), v = f(b); (u >= 0 ? dedans : dehors).push(a); if (u * v < 0) { const m = a.map((q, j) => q + (b[j] - q) * u / (u - v)); dedans.push(m); dehors.push(m); } });
      for (let k = 2; k < dehors.length; k++) neufs.push(dehors[0], dehors[k - 1], dehors[k]);
      reste = dedans;
    }
  }
  if (!neufs.length) return;
  const n0 = P.length / 3; let o = 2;
  for (const [nom, a] of A) { const n = a.itemSize; attr(g, nom, new Float32Array([...a.array, ...neufs.flatMap(q => q.slice(o, o + n))]), n); o += n; }
  neufs.forEach((_, j) => garde.push(n0 + j)); g.setIndex(garde);
}

// ---------- Réserve ----------
/** Sommets et triangles de la réserve : métal, puis images. Rien d'autre ne grandit avec le nombre de pièces d'un lieu. */
const TAILLE = [[14000, 12500], [2600, 1100]] as const;
/** Sacs différents : une corbeille prend l'un d'eux d'après sa place. */
const SACS = 6;
const MOULES = new Map<string, Modele>();
const moule = (q: Piece): Modele => {
  const n = q.genre === 'corbeille' ? Math.floor(bruit(q.x, q.y) * SACS) : 0, c = q.genre + n; let m = MOULES.get(c);
  if (!m) MOULES.set(c, m = q.genre === 'corbeille' ? MODELES.corbeille((n + 0.5) / SACS) : MODELES[q.genre]()); return m;
};
const parts = (q: Piece) => { const m = moule(q); return [m.metal, m.images].map(g => (g ? [g.attributes.position.count, g.index!.count / 3] : [0, 0])); };
/** Triangles qu'une pièce ajoute en entrant. */
export const surplus = (q: Piece) => parts(q).reduce((n, [, t]) => n + t, -q.simple);

/** Écrit un modèle dans les tampons de la réserve : place, puis lumière cuite comme celle des pièces simples (dos au soleil : renvoi chaud de la
 *  rue ; face au soleil : ombre de l'immeuble), écart de ton de la copie. */
function poser(r: THREE.BufferGeometry, o: number, q: Piece, g: THREE.BufferGeometry): void {
  const [p, m, k, u] = NOMS.map(n => g.attributes[n]?.array), A = NOMS.map(n => r.attributes[n] as THREE.BufferAttribute | undefined), [P, N, C] = A.map(a => a?.array as Float32Array), c = Math.cos(q.cap), s = Math.sin(q.cap), ton = u ? 1 : 0.86 + 0.28 * bruit(q.x, q.y);
  for (let i = 0, j = 0, a = o * 3, b = o * 4; i < p.length; i += 3, j += 4, a += 3, b += 4) {
    const x = p[i], y = p[i + 1], z = p[i + 2], X = m[i] * c + m[i + 2] * s, Z = m[i + 2] * c - m[i] * s;
    const dos = Math.min(1, Math.max(0, 0.4 - (X * SOLEIL[0] + m[i + 1] * SOLEIL[1] + Z * SOLEIL[2]) * 3.3)), f = (r: number) => ton * ((u ? y < 0.1 : k[j + 3] > 0.9 && q.genre !== 'corbeille') ? 1 : q.jour + (r - q.jour) * dos);
    P[a] = q.x + x * c + z * s; P[a + 1] = y; P[a + 2] = z * c - x * s - q.y; N[a] = X; N[a + 1] = m[i + 1]; N[a + 2] = Z; C[b] = k[j] * f(1.7); C[b + 1] = k[j + 1] * f(1.5); C[b + 2] = k[j + 2] * f(1.32); C[b + 3] = k[j + 3];
  }
  if (u) (A[3]!.array as Float32Array).set(u, o * 2);
  for (const a of A) if (a) { a.addUpdateRange(o * a.itemSize, p.length / 3 * a.itemSize); a.needsUpdate = true; }
}
/** Une pièce dans la réserve : son lieu, son premier sommet dans chaque maillage. */
interface Entree { q: Piece; lieu: Mobilier; o: number[]; n: number[][] }
export interface Reserve { mailles: THREE.Mesh[]; dedans: Entree[]; lieux: Mobilier[]; x: number; y: number; /** déjà dessinée une fois à taille nulle (chauffe) */ prete: boolean }
/** La réserve commune à tous les lieux ; `metal`, `images` : les matériaux de la place. */
export function reserveNeuve(metal: THREE.Material, images: THREE.Material): Reserve {
  const mailles = TAILLE.map(([n, t], k) => {
    const g = new THREE.BufferGeometry(); NOMS.slice(0, 3 + k).forEach((nom, i) => { const c = [3, 3, 4, 2][i]; attr(g, nom, new Float32Array(n * c), c); });
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(t * 3), 1)); g.setDrawRange(0, 0);
    const o = new THREE.Mesh(g, k ? images : metal); o.name = `zone-mobilier-${k}`; o.matrixAutoUpdate = o.visible = o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = -k; return o;
  });
  return { mailles, dedans: [], lieux: [], x: 1e9, y: 1e9, prete: false };
}
/** Premier trou de `n` sommets dans le maillage `k` ; -1 : la place y est, mais en morceaux. */
function trou(r: Reserve, k: number, n: number): number {
  let o = 0; for (const e of r.dedans.filter(e => e.n[k][0]).sort((a, b) => a.o[k] - b.o[k])) { if (e.o[k] - o >= n) return o; o = e.o[k] + e.n[k][0]; }
  return o + n <= TAILLE[k][0] ? o : -1;
}
const ecrire = (r: Reserve, { q, o }: Entree) => { const m = moule(q); [m.metal, m.images].forEach((g, k) => { if (g) poser(r.mailles[k].geometry, o[k], q, g); }); };
/** Sert les pièces proches de (x, y), de la plus proche à la plus lointaine, tous lieux confondus, jusqu'au `PLAFOND` ; la suivante et toutes celles
 *  d'après restent simples. Une pièce déjà là compte pour 3 m plus proche : ni le seuil ni le plafond ne la font clignoter. */
export function servir(r: Reserve, lieux: Mobilier[], x: number, y: number): void {
  if (Math.hypot(x - r.x, y - r.y) < 0.3 && lieux.length === r.lieux.length && lieux.every((l, k) => l === r.lieux[k])) return;
  r.x = x; r.y = y; r.lieux = lieux.slice();
  let reste = PLAFOND; const l: [number, Piece, Mobilier][] = [], prises = [[0, 0], [0, 0]], garde = new Map<Piece, Mobilier>(), sales = new Set<Mobilier>();
  for (const m of lieux) { reste -= m.arbres(); for (const q of m.pieces) { const d = Math.hypot(q.x - x, q.y - y); if (estPres(d, q.pres, q.genre)) l.push([d - (q.pres ? 2 * MARGE : 0), q, m]); } }
  l.sort((a, b) => a[0] - b[0]);
  for (const [, q, m] of l) {
    const n = parts(q); if ((reste -= surplus(q)) < 0 || n.some((c, k) => c.some((v, j) => prises[k][j] + v > TAILLE[k][j]))) break;
    n.forEach((c, k) => c.forEach((v, j) => { prises[k][j] += v; })); garde.set(q, m);
  }
  let change = false; const basculer = (q: Piece, m: Mobilier, pres: boolean) => { q.pres = pres; m.basculer(q); sales.add(m); change = true; };
  r.dedans = r.dedans.filter(e => garde.has(e.q) || (basculer(e.q, e.lieu, false), false));
  for (const [q, lieu] of garde) if (!q.pres) {
    const n = parts(q); let o = n.map((c, k) => trou(r, k, c[0]));
    // la place y est, en morceaux : tout est reposé bout à bout
    if (o.some(v => v < 0)) { o = [0, 0]; for (const e of r.dedans) { e.o = o.slice(); e.n.forEach((c, k) => { o[k] += c[0]; }); ecrire(r, e); } }
    const e = { q, lieu, o, n }; r.dedans.push(e); ecrire(r, e); basculer(q, lieu, true);
  }
  if (!change) return;
  for (const m of sales) m.ranger();
  r.mailles.forEach((o, k) => {
    const a = o.geometry.index!, I = a.array; let n = 0;
    for (const e of r.dedans) { const g = [moule(e.q).metal, moule(e.q).images][k]; if (g) for (const v of g.index!.array) I[n++] = v + e.o[k]; }
    o.geometry.setDrawRange(0, n); o.visible = n > 0; a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true;
  });
}

/** Les pièces d'un lieu. `basculer` : sort du dessin ou y remet la pièce simple de `q`, selon `q.pres` ; `ranger` : après un lot de bascules ;
 *  `arbres` : triangles ajoutés par les platanes proches dessinés ; `refaire` : l'index d'un maillage cuit vient d'être réécrit en entier, ses plages
 *  d'envoi vidées (annexes). */
export interface Mobilier { pieces: Piece[]; basculer: (q: Piece) => void; ranger: () => void; arbres: () => number; refaire: () => void }
/** Copies du lieu (inst.ts), vues d'ici. */
export interface Lots { cacher: (lot: number, i: number, oui: boolean) => void; ranger: () => void; proches: (lot: number) => number }

/** Monte le mobilier d'un lieu, un modèle ou une trémie par étape. `cuits` : maillages `vcFlat` du lieu ; `sols` : ses feuilles de sol, percées sous
 *  les bouches de métro ; `lots` : ses copies ; `platane` : triangles qu'un platane proche ajoute. Null si rien n'est à remplacer. */
export function* monterMobilier(p: PaquetZone, cuits: Cuite[], sols: THREE.BufferGeometry[], lots: Lots | null, platane = 0, masque?: Uint8Array): Generator<void, Mobilier | null, void> {
  const pieces = (yield* isoler(p, cuits, masque)).filter(q => !q.lot || lots), platanes = p.inst.flatMap((d, k) => (d.modele === 'platane' ? [k] : []));
  if (!pieces.length) return null;
  for (const q of pieces) { const n = MOULES.size; moule(q); if (MOULES.size > n) yield; }
  for (const q of pieces) if (q.genre === 'metro') for (const g of sols) { percer(g, q.x, q.y, q.cap, ouvertureRue()); yield; }
  const simples = cuits.map(({ g }) => g.index!), garde = new Map(pieces.map(q => [q, q.tris.map(([m, i]) => [0, 1, 2].map(c => simples[m].array[i + c]))]));
  const cuire = (q: Piece) => q.tris.forEach(([m, i], j) => {
    const a = simples[m], v = garde.get(q)![j]; for (let c = 0; c < 3; c++) a.array[i + c] = q.pres ? v[0] : v[c];
    a.addUpdateRange(i, 3); a.needsUpdate = true;
  });
  return { pieces, basculer: q => { if (q.lot) lots!.cacher(q.lot[0], q.lot[1], q.pres); else cuire(q); }, ranger: () => lots?.ranger(),
    arbres: () => (platane ? platanes.reduce((n, k) => n + (lots?.proches(k) ?? 0), 0) * platane : 0),
    refaire: () => {
      // sans plage, l'index entier attend son envoi : l'écrire en toutes lettres, sinon la plage du prochain échange le remplacerait
      for (const a of simples) if (!a.updateRanges.length) a.addUpdateRange(0, a.count);
      for (const q of pieces) if (q.pres && !q.lot) cuire(q);
    } };
}
