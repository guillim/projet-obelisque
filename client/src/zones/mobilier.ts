// T1070, T1111 : mobilier commun des lieux (docs/lieux/moteur.md, « Mobilier commun »). Les pièces simples d'une rue sont cuites dans ses grands
// maillages `vcFlat`, ou posées en copies (`i-potelet`…) ; on les y retrouve par leur place et leur dessin, sans refaire le paquet. Près du joueur,
// la pièce simple sort du dessin (triangles dégénérés dans l'index, copie sautée) et le modèle détaillé (mobilier-modeles.ts) entre dans la
// réserve : deux maillages pour tous les lieux ouverts, de taille fixe, donc deux appels de dessin, et un nombre de triangles borné (`servir`).
import * as THREE from 'three';
import type { SolidShape } from '@shared/world';
import type { PaquetZone } from './paquet';
import { couper, type Trouvee } from './travees';
import { aire, bruit, F, MODELES, ouvertureRue, part, type Genre, type Modele } from './mobilier-modeles';

/** Triangles ajoutés près du joueur, au plus : modèles entrés moins copies sorties, plus les platanes proches ; tous lieux confondus.
 *  Il reste 1 000 triangles des 10 000 permis pour le sol découpé autour des bouches de métro. */
export const PLAFOND = 9000;
/** Seuil (m) de l'échange, et sa marge de part et d'autre. `LOIN` : plus loin pour les genres dont l'échange se voyait à 20 m (couleurs et enseigne du
 *  métro, affiches du kiosque, grille sans version simple) ; peu nombreux ou légers, ils tiennent dans les 10 000 triangles. */
export const SEUIL = 20, MARGE = 1.5, LOIN: Partial<Record<Genre, number>> = { metro: 45, kiosque: 50, grille: 30 };
/** Une pièce qui vient d'entrer ou de sortir n'en bouge plus tant que le joueur n'est pas à cette distance (m) de là où il était : ni le seuil ni le
 *  plafond ne peuvent la faire clignoter. */
export const REPOS = 3.2;
export const estPres = (d: number, avant: boolean, genre: Genre): boolean => d < (LOIN[genre] ?? SEUIL) + (avant ? MARGE : -MARGE);

/** La pièce simple d'un genre : où sont ses sommets ([hauteur, rayon autour du pied jusqu'à cette hauteur], du bas vers le haut) ; ses triangles, au
 *  moins (le découpage du paquet en ajoute, ses faces cachées en manquent), et leur aire (m², bornes), qui dit le dessin ; la teinte (linéaire,
 *  rouge) de ses faces au soleil. */
type Simple = [profil: [number, number][], tri: number, min: number, max: number, ton?: number];
export const SIMPLES: Record<Exclude<Genre, 'grille' | Trouvee['genre']>, Simple> = {
  borne: [[[9, 0.3]], 22, 0.6, 0.67, 0.4], potelet: [[[9, 0.2]], 12, 0.3, 0.37, 0.042], feu: [[[9, 0.46]], 30, 2.7, 5, 0.034], mat: [[[6.8, 0.3], [9, 0.85]], 25, 3, 4.3, 0.063],
  candelabre: [[[3.9, 0.3], [9, 0.95]], 68, 4.9, 5.2, 0.021], kiosque: [[[9, 2]], 216, 52, 52.6], metro: [[], 135, 19.4, 20.6], corbeille: [[[9, 0.31]], 41, 1.4, 1.5, 0.7],
};
/** Les pièces lues par `relever` : l'aire (m²) de chaque dessin admis, d'après la longueur et le nombre de poteaux gardés (barrière à deux faces, à une
 *  seule), puis la teinte au soleil, comme dans `SIMPLES`. */
export const AIRES: Record<Trouvee['genre'], [aires: (l: number, n: number) => number[], ton: number]> = {
  travee: [(l, n) => [0.52 * l + 0.43 * n, 0.32 * l + 0.115 * n], 0.047], chaine: [(l, n) => [0.14 * l + 0.323 * n], 0.027], lanterne: [() => [1.885], 0.027],
};
export interface Piece { genre: Genre; /** travée : longueur, et si elle garde ses deux poteaux */ long?: number; fin?: boolean; x: number; y: number; /** cap du modèle (sim) */ cap: number; /** part du soleil, 0 à 1 */ jour: number; /** [rang du maillage, premier indice du triangle] */ tris: [number, number][]; /** pièce simple posée en copie : rangs du lot et de la copie */ lot?: [number, number]; /** triangles que la pièce simple rend en sortant : ceux d'une copie ; une pièce cuite laisse les siens, dégénérés, à la carte graphique */ simple: number; pres: boolean; /** place du joueur au dernier échange, tant qu'il n'en est pas à `REPOS` mètres */ bx?: number; by?: number }
/** Un maillage cuit du lieu ; `fixe` : ses indices au-delà bougent (une annexe les réécrit). */
export interface Cuite { g: THREE.BufferGeometry; fixe: number }

/** Triangles lus et comparaisons triangle × pièce entre deux pauses d'`isoler`. */
export const PAS = 4000;
/** Rayon (m) de l'emprise d'une travée autour de sa rangée. */
const EPAIS = 0.056;
const rang = (g: Genre): g is Trouvee['genre'] => g in AIRES;
const NOMS = ['position', 'normal', 'color', 'uv'];
const angle = (s?: SolidShape) => (s?.kind === 'box' ? Math.atan2(s.sa ?? 0, s.ca ?? 1) : 0);
type Lue = Piece & { ca: number; sa: number };
/** Les pièces d'un lieu, d'après sa vie et ses solides ; `tris` encore vides, `ca` et `sa` : le repère de la pièce cuite. */
function recenser(p: PaquetZone): Lue[] {
  const l: Lue[] = [], S = p.sim.solides, P = (genre: Genre, x: number, y: number, a = 0, cap = a) => { l.push({ genre, x, y, cap, jour: 1, tris: [], simple: 0, pres: false, ca: Math.cos(a), sa: Math.sin(a) }); };
  for (const m of p.vie.mobilier) {
    const [g, x, y] = m as [string, number, number];
    if (g === 'reverbere') {
      const s = S.find(s => s.tag === 'zone-reverbere' && Math.hypot(s.x - x, s.y - y) < 0.05); P(s && s.z! > 6 ? 'mat' : 'candelabre', x, y);
    }
    else if (g !== 'feu' && g in SIMPLES) P(g as Genre, x, y);
  }
  for (const s of S) {
    if (s.tag === 'zone-arbre') P('grille', s.x, s.y, angle(s));
    // tous n'ont pas de ligne de vie (magenta.py) ; `isoler` lit leur cap
    if (s.tag === 'zone-feu') P('feu', s.x, s.y, 0, NaN);
    // solide de 1,1 m de haut et son mât, à (-1 ; 2,25) de lui dans le repère de la pièce : une bouche de métro (voirie.py), qui descend vers son -y
    const m = s.tag === 'zone-borne' && s.z === 1.1 && S.find(q => q.z === 3 && Math.abs(Math.hypot(q.x - s.x, q.y - s.y) - 2.462) < 0.02);
    if (m) { const a = Math.atan2(m.y - s.y, m.x - s.x) - 1.989; P('metro', s.x - 0.05 * Math.sin(a), s.y + 0.05 * Math.cos(a), a, a - Math.PI / 2); }
  }
  for (const r of p.rangs ?? []) { P(r.genre, r.x, r.y, r.cap); Object.assign(l[l.length - 1], { long: r.long, fin: r.fin }); }
  return l;
}
/** `s` dans le repère de `q` tourné de `a`. */
const repere = (q: { x: number; y: number }, s: { x: number; y: number }, a: number) => { const dx = s.x - q.x, dy = s.y - q.y, c = Math.cos(a), t = Math.sin(a); return [dx * c + dy * t, dy * c - dx * t]; };
/** Où sont les pieds d'une pièce lue par `relever`. */
export const piedsDe = (r: { x: number; y: number; cap: number; long?: number }) => [-1, 1].map(s => ({ x: r.x + s * (r.long ?? 0) / 2 * Math.cos(r.cap), y: r.y + s * (r.long ?? 0) / 2 * Math.sin(r.cap) }));
function dans(q: Lue, dx: number, dy: number, h: number): boolean {
  // au pied d'un arbre : ce que le lieu y dessine déjà (sa propre grille, une bordure, un bac)
  if (q.genre === 'grille') return h > 0.105 && h < 0.5 && Math.hypot(dx, dy) < 1.1;
  if (q.genre === 'metro') { const u = dx * q.ca + dy * q.sa, v = dy * q.ca - dx * q.sa; return (Math.abs(u) < 0.92 && Math.abs(v) < 2.07) || Math.hypot(u + 1, v - 2.2) < 0.25; }
  if (q.genre === 'lanterne') return Math.hypot(dx, dy) < (h < 0.41 ? 0.2 : h < 3.2 ? 0.07 : h < 4 ? 0.28 : 0);
  if (q.genre === 'travee' || q.genre === 'chaine') {
    const u = dx * q.ca + dy * q.sa, v = Math.abs(dy * q.ca - dx * q.sa), l = q.long! / 2;
    // au bout qui n'est pas le sien, le poteau est à la travée suivante : elle n'y prend que ses lisses, plus minces que lui
    return h < 1.06 && v < EPAIS && u > -l - EPAIS && (q.fin ? u < l + EPAIS : u < l + 0.015 && (v < 0.041 || u < l - 0.06));
  }
  return Math.hypot(dx, dy) < (SIMPLES[q.genre][0].find(([z]) => h < z)?.[1] ?? 0);
}
/** Dit si la grille d'un arbre tiendrait tout entière sur des dalles de trottoir : le dessus du sol à 10 cm, et « dalles » dans le masque des matières
 *  du lieu (`sol-m`, second canal), en quatre points au moins sur cinq, le centre et les coins (le bord d'un trottoir a parfois sa bande). Terre, sable, gazon et enrobé n'en ont pas. */
function dallage(p: PaquetZone, lu?: Uint8Array): (q: Lue) => boolean {
  const m = p.mailles.find(m => m.nom === `${p.nom}-sol`), t = p.tex.find(t => t.nom === 'sol-m'); if (!m || !t) return () => false;
  const P = m.att.position.a, U = m.att.uv.a, I = m.idx, A = new THREE.BufferAttribute(P, 3), B = new THREE.Vector3(), O = new THREE.Vector3();
  // les faces à plat au niveau du trottoir ou juste au-dessus
  const lire = (i: number) => aire(A, I, i), plats = [...I.keys()].filter(i => { const h = P[I[i] * 3 + 1]; return i % 3 < 1 && h > 0.09 && h < 0.5 && P[I[i + 1] * 3 + 1] === h && P[I[i + 2] * 3 + 1] === h && lire(i); });
  return s => {
    let n = false;
    for (const i of plats) {
      const h = P[I[i] * 3 + 1], situer = (x: number, y: number) => F.getBarycoord(O.set(s.x + (x * s.ca - y * s.sa) * 0.74, h, -s.y - (x * s.sa + y * s.ca) * 0.74), B);
      lire(i); situer(0, 0);
      if (Math.min(B.x, B.y, B.z) < 0) continue;
      // une seconde feuille est posée sur les dalles
      if (h > 0.105) return false;
      // la feuille est plaquée d'un bloc : même hors de ce triangle, il donne le bon point du masque
      const dalle = ([x, y]: number[]) => {
        situer(x, y); const L = (k: number, n: number) => ((B.x * U[I[i] * 2 + k] + B.y * U[I[i + 1] * 2 + k] + B.z * U[I[i + 2] * 2 + k]) % 1 + 1) % 1 * n | 0;
        return (lu ?? t.data)[(L(1, t.h) * t.l + L(0, t.l)) * t.c + 1] > 190;
      };
      n = [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].filter(dalle).length > 3;
    }
    return n;
  };
}
/** Attribue à chaque pièce les triangles cuits dont les trois sommets sont chez elle ; ne garde que celles qui ont le dessin de leur modèle. `masque` : les octets de `sol-m`,
 *  que le chantier du lieu lâche une fois envoyés. */
export function* isoler(p: PaquetZone, cuites: readonly Cuite[], masque?: Uint8Array): Generator<void, Piece[], void> {
  const l: Lue[] = [], sur = dallage(p, masque), pieds = (p.rangs ?? []).flatMap(piedsDe); let fait = 0;
  for (const q of recenser(p)) { if (q.genre !== 'grille') l.push(q); else { 
    // ni sous le pied d'un autre objet : 0,74 m du tronc au bord de la grille, 0,26 m pour ce pied (candélabre : 0,2 à 0,3 m)
    if (sur(q) && !p.sim.solides.some(s => s.tag !== 'zone-arbre' && repere(q, s, q.cap).every(u => Math.abs(u) < 1)) && !pieds.some(s => repere(q, s, q.cap).every(u => Math.abs(u) < 0.82))) l.push(q); yield; } }
  // `T` : clarté cuite des faces du pied au soleil ; de quel côté est ce qui dépasse 1 m (6,8 m pour un mât) : crosse, poteau d'une corbeille, et
  // l'axe des bras d'un candélabre (angle doublé). Ni le solide ni la rue ne le disent partout.
  const tete = l.map(() => [0, 0, 0]);
  // les pièces rangées par case : un triangle n'est comparé qu'à celles qui sont à moins de 3 m (le métro tient dans 2,8 m), ou de sa demi-longueur
  const cases = new Map<number, number[]>(), cle = (x: number, y: number) => Math.floor(x / 6) * 1e4 + Math.floor(y / 6);
  l.forEach((q, k) => { const r = Math.max(3, (q.long ?? 0) / 2 + 0.1), R = [-r, 0, r]; for (const c of new Set(R.flatMap(u => R.map(v => cle(q.x + u, q.y + v))))) cases.set(c, [...cases.get(c) ?? [], k]); });
  for (let m = 0; m < cuites.length; m++) {
    const { g, fixe } = cuites[m], [pos, nor, coul] = NOMS.map(n => g.attributes[n]?.array), idx = g.index!.array;
    for (let i = 0; i < fixe; i += 3) {
      const a = idx[i] * 3, ici = cases.get(cle(pos[a], -pos[a + 2])) ?? [];
      // une étape de montage : `PAS` triangles et comparaisons au plus, à une case près
      if ((fait += 1 + ici.length) > PAS) { fait = 0; yield; }
      for (const k of ici) {
        const q = l[k], S = [0, 1, 2].map(c => { const v = idx[i + c] * 3; return [pos[v] - q.x, -pos[v + 2] - q.y, pos[v + 1]]; }); if (!S.every(v => dans(q, v[0], v[1], v[2]))) continue;
        // le disque « sens interdit » accroché à un feu reste au lieu
        if (q.genre === 'feu' && S.every(v => v[2] > 1.95 && v[2] < 2.5) && S.some(v => v[2] !== S[0][2])) continue;
        q.tris.push([m, i]); const T = tete[k]; if (q.genre === 'grille') continue;
        const ton = rang(q.genre) ? AIRES[q.genre][1] : SIMPLES[q.genre][4], bras = q.genre === 'candelabre';
        for (const [x, y, h] of S) if (h > (q.genre === 'mat' ? 6.8 : 1)) { T[1] += bras ? x * x - y * y : x; T[2] += bras ? 2 * x * y : y; }
        // un feu regarde du côté de sa lentille verte, la seule allumée ; sans elle, son cap reste inconnu et il reste simple
        if (q.genre === 'feu' && coul[a + 1] > 0.2 && coul[a + 1] > 3 * coul[a]) q.cap = Math.atan2(-nor[a + 2], nor[a]);
        // la face d'un pied tournée vers le soleil : sa teinte cuite dit si un immeuble la couvre
        if (ton && pos[a + 1] < 1 && nor[a + 1] < 0.5 && nor[a] * SOLEIL[0] + nor[a + 1] * SOLEIL[1] + nor[a + 2] * SOLEIL[2] > 0.3) T[0] = Math.max(T[0], coul[a] / ton);
      }
    }
  }
  l.forEach((q, k) => { const [t, x, y] = tete[k], a = Math.atan2(y, x); if (/^ca|^co|^mat/.test(q.genre)) q.cap = q.genre === 'candelabre' ? a / 2 : a; if (t) q.jour = Math.max(0.27, part(t)); });
  // un triangle n'a qu'une pièce, la première au bon dessin ; `recenser` met les feux après potelets et mâts, sur lesquels leur large profil mord
  const pris = new Set<number>(), L: Piece[] = [];
  for (const q of l) {
    const t = q.tris = q.tris.filter(([m, i]) => !pris.has(i * 1000 + m)); if (q.genre === 'grille') { if (!t.length) L.push(q); continue; }
    if ((fait += 3 * t.length) > PAS) { fait = 0; yield; }
    if (q.cap !== q.cap || !commun(q, t.length, t.reduce((n, [m, i]) => n + aire(cuites[m].g.attributes.position as THREE.BufferAttribute, cuites[m].g.index!.array, i), 0))) continue;
    for (const [m, i] of t) pris.add(i * 1000 + m);
    L.push(q);
  }
  // les pièces posées en copies : le modèle du lot dit une fois pour toutes si son dessin est le commun ; elles sont peintes en plein soleil
  p.inst.forEach((d, k) => {
    const genre = d.modele.replace('reverbere', 'candelabre') as keyof typeof SIMPLES, m = genre in SIMPLES && p.mailles.find(m => m.modele && m.nom === d.modele); if (!m) return;
    const P = new THREE.BufferAttribute(m.att.position.a, 3), I = m.idx; let s = 0;
    for (let i = 0; i < I.length; i += 3) s += aire(P, I, i);
    if (commun({ genre }, m.tri, s)) for (let i = 0; i < d.poses.length / 5; i++) { const [x, , z, r] = d.poses.subarray(i * 5); L.push({ genre, x, y: -z, cap: genre === 'candelabre' ? r + Math.PI / 2 : r, jour: 1, tris: [], lot: [k, i], simple: m.tri, pres: false }); }
  });
  return L;
}
const commun = ({ genre: g, long = 0, fin }: Pick<Piece, 'genre' | 'long' | 'fin'>, n: number, a: number) => {
  if (rang(g)) return AIRES[g][0](long, fin ? 2 : 1).some(v => Math.abs(a / v - 1) < 0.04);
  const [, tri, min, max] = SIMPLES[g as keyof typeof SIMPLES]; return n >= tri && a > min && a < max;
};
/** Vers le soleil, repère du rendu (`VERS_SOLEIL` de tools/map/zones_outils.py). */
const SOLEIL = [-0.794, 0.507, 0.336];

const attr = (g: THREE.BufferGeometry, nom: string, a: Float32Array, n: number) => g.setAttribute(nom, new THREE.BufferAttribute(a, n));
/** Une géométrie simple percée d'un rectangle (centre, axe, étendues) dans ses faces à plat du trottoir : trémie du métro. */
export function percer(g: THREE.BufferGeometry, x: number, y: number, cap: number, [x0, x1, w]: readonly [number, number, number]): void {
  // un sommet : [le long, en travers, puis tous ses attributs à la suite]
  const A = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], ix = g.index!.array, garde: number[] = [], neufs: number[][] = [];
  const P = g.attributes.position.array, lire = (v: number) => [...repere({ x, y }, { x: P[v * 3], y: -P[v * 3 + 2] }, cap), ...A.flatMap(([, a]) => Array.from(a.array.slice(v * a.itemSize, (v + 1) * a.itemSize)))];
  const demi = [(p: number[]) => p[0] - x0, (p: number[]) => x1 - p[0], (p: number[]) => p[1] + w, (p: number[]) => w - p[1]];
  for (let i = 0; i < ix.length; i += 3) {
    const t = [ix[i], ix[i + 1], ix[i + 2]]; let reste = t.map(lire);
    if (t.some(v => P[v * 3 + 1] > 0.3) || demi.some(f => reste.every(p => f(p) <= 0))) { garde.push(...t); continue; }
    for (const f of demi) {
      const [dedans, dehors] = couper(reste, f);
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
/** Sommets de la réserve : métal, puis images. Rien d'autre ne grandit avec le nombre de pièces d'un lieu. */
const TAILLE = [16000, 2600];
/** Sacs différents : une corbeille prend l'un d'eux d'après sa place. */
const SACS = 6;
const MOULES = new Map<string, Modele>();
const moule = (q: Piece) => {
  const n = q.genre === 'corbeille' ? bruit(q.x, q.y) * SACS | 0 : +!!q.fin, c = q.genre + n; let g = MOULES.get(c);
  if (!g) MOULES.set(c, g = MODELES[q.genre](q.fin ? 1 : (n + 0.5) / SACS)); return g;
};
/** Triangles qu'une pièce ajoute en entrant. */
export const surplus = (q: Piece) => moule(q).reduce((n, g) => n + (g ? g.index!.count / 3 : 0), -q.simple);

/** Écrit un modèle dans les tampons de la réserve : place, puis lumière cuite comme celle des pièces simples (dos au soleil : renvoi chaud de la
 *  rue ; face au soleil : ombre de l'immeuble), écart de ton de la copie. */
function poser(r: THREE.BufferGeometry, o: number, q: Piece, g: THREE.BufferGeometry): void {
  const [p, m, k, u] = NOMS.map(n => g.attributes[n]?.array), A = NOMS.map(n => r.attributes[n] as THREE.BufferAttribute | undefined), [P, N, C] = A.map(a => a?.array as Float32Array), c = Math.cos(q.cap), s = Math.sin(q.cap), etire = q.long ? q.long / 2 - 1 : 0, ton = u ? 1 : 0.86 + 0.28 * bruit(q.x, q.y);
  for (let i = 0, j = 0, a = o * 3, b = o * 4; i < p.length; i += 3, j += 4, a += 3, b += 4) {
    // une travée est dessinée longue de 2 m : ses poteaux s'écartent, son milieu garde sa forme
    const x = p[i] + etire * Math.sign(p[i]) * part((Math.abs(p[i]) - 0.08) / 0.8), y = p[i + 1], z = p[i + 2], X = m[i] * c + m[i + 2] * s, Z = m[i + 2] * c - m[i] * s;
    const dos = part(0.4 - (X * SOLEIL[0] + m[i + 1] * SOLEIL[1] + Z * SOLEIL[2]) * 3.3), f = (r: number) => ton * ((u ? y < 0.1 : k[j + 3] > 0.9 && q.genre !== 'corbeille') ? 1 : q.jour + (r - q.jour) * dos);
    P[a] = q.x + x * c + z * s; P[a + 1] = y; P[a + 2] = z * c - x * s - q.y; N[a] = X; N[a + 1] = m[i + 1]; N[a + 2] = Z; C[b] = k[j] * f(1.7); C[b + 1] = k[j + 1] * f(1.5); C[b + 2] = k[j + 2] * f(1.32); C[b + 3] = k[j + 3];
  }
  if (u) (A[3]!.array as Float32Array).set(u, o * 2);
  for (const a of A) if (a) { a.addUpdateRange(o * a.itemSize, p.length / 3 * a.itemSize); a.needsUpdate = true; }
}
/** Une pièce dans la réserve : son lieu, puis son premier sommet et leur nombre dans chaque maillage. */
interface Entree { q: Piece; lieu: Mobilier; o: number[]; n: number[] }
export interface Reserve { mailles: THREE.Mesh[]; dedans: Entree[]; /** lieux servis */ lieux: Mobilier[]; x: number; y: number }
/** La réserve commune à tous les lieux ; `metal`, `images` : les matériaux de la place. Visible et vide jusqu'au premier échange : ses tampons partent
 *  à la carte graphique pendant le chantier du premier lieu. */
export function reserveNeuve(metal: THREE.Material, images: THREE.Material): Reserve {
  const mailles = TAILLE.map((n, k) => {
    const g = new THREE.BufferGeometry(); NOMS.slice(0, 3 + k).forEach((nom, i) => { const c = [3, 3, 4, 2][i]; attr(g, nom, new Float32Array(n * c), c); });
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(n * 3), 1)); g.setDrawRange(0, 0);
    const o = new THREE.Mesh(g, k ? images : metal); o.name = `zone-mobilier-${k}`; o.matrixAutoUpdate = o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = -k; return o;
  });
  return { mailles, dedans: [], lieux: [], x: 1e9, y: 1e9 };
}
/** Premier trou de `n` sommets dans le maillage `k`, -1 sans place. */
function trou(r: Reserve, k: number, n: number): number {
  let o = 0; if (n) for (const e of r.dedans.filter(e => e.n[k]).sort((a, b) => a.o[k] - b.o[k])) { if (e.o[k] - o >= n) break; o = e.o[k] + e.n[k]; }
  return o + n <= TAILLE[k] ? o : -1;
}
/** Sert les pièces proches de (x, y), tous lieux confondus, jusqu'au `PLAFOND` ; celle qui ne tient plus reste simple, on passe à la suivante. L'ordre :
 *  la distance rapportée à la portée du genre, adoucie (un kiosque à 20 m vaut une borne à 11,5 m), donc une grosse pièce proche avant de petites
 *  lointaines ; en tête, celles qu'un échange récent retient (`REPOS`). */
export function servir(r: Reserve, lieux: Mobilier[], x: number, y: number): void {
  if (Math.hypot(x - r.x, y - r.y) < 0.3 && !r.lieux[lieux.length] && lieux.every((m, k) => m === r.lieux[k])) return;
  r.x = x; r.y = y; r.lieux = lieux;
  let reste = PLAFOND; const l: [number, Piece, Mobilier][] = [], garde = new Map<Piece, Mobilier>(), sales = new Set<Mobilier>();
  for (const m of lieux) {
    reste -= m.arbres();
    for (const q of m.pieces) {
      const d = Math.hypot(q.x - x, q.y - y), tenue = Math.hypot(q.bx! - x, q.by! - y) < REPOS; if (!tenue) q.bx = NaN;
      if (estPres(d, q.pres, q.genre) && (q.pres || !tenue)) l.push([tenue ? 0 : d / (LOIN[q.genre] ?? SEUIL) ** 0.6, q, m]);
    }
  }
  for (const [, q, m] of l.sort((a, b) => a[0] - b[0])) { const n = surplus(q); if (n <= reste) { reste -= n; garde.set(q, m); } }
  const basculer = (q: Piece, m: Mobilier, pres: boolean) => { q.pres = pres; q.bx = x; q.by = y; m.basculer(q); sales.add(m); };
  r.dedans = r.dedans.filter(e => garde.has(e.q) || basculer(e.q, e.lieu, false));
  for (const [q, lieu] of garde) if (!q.pres) {
    const m = moule(q), n = m.map(g => g?.attributes.position.count ?? 0), o = n.map((n, k) => trou(r, k, n));
    // pas de trou assez grand : simple jusqu'au prochain passage
    if (o.some(v => v < 0)) continue;
    m.forEach((g, k) => { if (g) poser(r.mailles[k].geometry, o[k], q, g); }); r.dedans.push({ q, lieu, o, n }); basculer(q, lieu, true);
  }
  if (!sales.size) return;
  for (const m of sales) m.ranger();
  r.mailles.forEach((o, k) => {
    const a = o.geometry.index!; let n = 0;
    for (const e of r.dedans) for (const v of moule(e.q)[k]?.index!.array ?? []) a.array[n++] = v + e.o[k];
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
 *  les bouches de métro ; `lots` : ses copies, s'il en a ; `platane` : triangles qu'un platane proche ajoute. Null si rien n'est à remplacer. */
export function* monterMobilier(p: PaquetZone, cuits: Cuite[], sols: THREE.BufferGeometry[], lots: Lots | null, platane = 0, masque?: Uint8Array): Generator<void, Mobilier | null, void> {
  const [x0, x1, w] = ouvertureRue(), pieces = (yield* isoler(p, cuits, masque)).filter((q, _, l) => {
    // une copie posée dans l'ouverture d'une bouche de métro ne se dessine plus : elle flotterait dans la trémie
    const flotte = q.lot && l.some(m => { if (m.genre !== 'metro') return false; const [u, v] = repere(m, q, m.cap); return u > x0 && u < x1 && Math.abs(v) < w; });
    if (flotte) lots!.cacher(...q.lot!, true); return !flotte;
  });
  lots?.ranger();
  if (!pieces.length) return null;
  for (const q of pieces) { const n = MOULES.size; moule(q); if (MOULES.size > n) yield; }
  for (const q of pieces) if (q.genre === 'metro') for (const g of sols) { percer(g, q.x, q.y, q.cap, ouvertureRue()); yield; }
  const simples = cuits.map(({ g }) => g.index!), garde = new Map(pieces.map(q => [q, q.tris.map(([m, i]) => [0, 1, 2].map(c => simples[m].array[i + c]))]));
  const cuire = (q: Piece) => { if (q.lot) lots!.cacher(...q.lot, q.pres); q.tris.forEach(([m, i], j) => {
    const a = simples[m], v = garde.get(q)![j]; for (let c = 0; c < 3; c++) a.array[i + c] = q.pres ? v[0] : v[c];
    a.addUpdateRange(i, 3); a.needsUpdate = true;
  }); };
  return { pieces, basculer: cuire, ranger: () => lots?.ranger(),
    arbres: () => p.inst.reduce((n, d, k) => n + (lots && d.modele === 'platane' ? lots.proches(k) : 0), 0) * platane,
    refaire: () => {
      // sans plage, l'index entier attend son envoi : l'écrire en toutes lettres, sinon la plage du prochain échange le remplacerait
      for (const a of simples) if (!a.updateRanges.length) a.addUpdateRange(0, a.count);
      for (const q of pieces) if (q.pres) cuire(q);
    } };
}
