// Le campement de la Playa (shared/tempete.ts) : bâches argentées froissées, tente à hublots matelassée, fourgon blanc, vélos, table
// et chaises pliantes, sol de poussière claire. Dessin générique : aucune marque, aucun mot. Construit avec la nuit, derrière l'écran
// noir du passage, comme les autres pièces du festival (decor/festival.ts).
// Trois géométries : le corps immobile (versé dans `festival-corps`), les toiles (leur propre maillage, `camp-toiles`, que le vent
// fait bouger : decor/poussiere.ts) et les lampes (versées dans `festival-lumieres`). Tout est écrit dans le repère du monde.
// Repère du camp, celui de la photo (shared/tempete.ts) : a vers la droite, b en s'éloignant, z vers le haut ; écrit en local
// (x = a, y = z, z = −b) puis tourné et posé sur la place.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt } from '@shared/world';
import { CAMP, campPose, poserCamp } from '@shared/tempete';
import { colored, type Part } from './outils';

// Qui se trouve dans l'emprise quand le camp apparaît en est d'abord sorti (jeu/tempete.ts), comme pour le cube (decor/cube.ts)
let ecarter: (() => void) | null = null;
export function quandLeCampArrive(f: () => void): void { ecarter = f; }
/** Pose ou retire les solides du camp avec la nuit. */
export function poserCampNuit(n: boolean): void { if (n && !campPose()) ecarter?.(); poserCamp(n); }

const V = (a: number, b: number, z: number) => new THREE.Vector3(a, z, -b);
// local → monde : colonnes a, haut, −b (déterminant +1 : les faces gardent leur sens)
const SOL = groundAt(CAMP.cx, CAMP.cy);
export const CAMP_M = new THREE.Matrix4().set(
  -0.961, 0, -0.277, CAMP.ox,
  0, 1, 0, SOL,
  0.277, 0, -0.961, -CAMP.oy,
  0, 0, 0, 1);
const en = (g: THREE.BufferGeometry) => g.applyMatrix4(CAMP_M);
const box = (w: number, h: number, d: number, a: number, b: number, z: number, rot = 0) => new THREE.BoxGeometry(w, h, d).rotateY(rot).translate(a, z, -b);
const cyl = (r0: number, r1: number, h: number, seg: number, a: number, b: number, z: number) => new THREE.CylinderGeometry(r0, r1, h, seg).translate(a, z, -b);
/** Tige de p à q (repère local), rayon r. */
function tige(p: THREE.Vector3, q: THREE.Vector3, r: number, seg = 3): THREE.BufferGeometry {
  const d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1, true);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
}
/** Cap (rad, dans le plan local) de la direction (da ; db). */
const capAB = (da: number, db: number) => Math.atan2(db, da);

// Couleurs (sRVB de la photo, au soleil) : des couleurs de matière, la nuit les assombrit comme les autres pièces
const C = {
  bacheG: 0xdfe0dd, bachePli: 0xcececa, bacheD: 0xa9a9a7, bacheDOmbre: 0x9b9992, hublotsClair: 0xedeeee, mur: 0xb6b9b8, porte: 0x999997, toit: 0xb2b3af,
  hublot: 0x373737, tenteSombre: 0x2c2e30, tenteBas: 0x201c21, passant: 0x1e3539, beige: 0x454239, verte: 0x83977b, fourgon: 0xd9dada, sol: 0xd1c8b1,
  dessousAuvent: 0x6f7a6c, auvent: 0xe7dfc6, noir: 0x161616, gris: 0x8c8f93, rouge: 0xb3261e, orange: 0xf07a1c, violet: 0x7a3fb0, rose: 0xe8b3c4, jaune: 0xf2e29a, bleuNuit: 0x1f2a4a, plateau: 0xe9e6dc, torchon: 0xb9d0dc,
} as const;

/** Piège connu (T371, T398) : la nuit, l'argent et le blanc virent à la couleur de la peau. Les gris (argent, blanc, toile neutre) sont
 *  donc refroidis : moins de rouge, un peu plus de bleu ; les couleurs franches (fanions, moulinet, tente verte) ne bougent pas. */
function refroidir(c: Float32Array | number[], i: number): void {
  const r = c[i], g = c[i + 1], b = c[i + 2], s = Math.max(r, g, b) - Math.min(r, g, b);
  if (s > 0.1) return;
  c[i] = r * 0.58; c[i + 1] = g * 0.8; c[i + 2] = Math.min(1, b * 1.04);
}
const refroidirTout = (g: THREE.BufferGeometry) => { const c = g.attributes.color.array as Float32Array; for (let i = 0; i < c.length; i += 3) refroidir(c, i); return g; };

// --- Le corps immobile : fourgon, table, chaises, tabouret, sandales, mât, vélos, sol ---
function fourgon(): Part[] {
  // de (−4,4 ; 16) à (1,1 ; 15,2), nez à droite ; profil (le long, haut) extrudé sur 2 m
  const a0 = -4.4, b0 = 16, a1 = 1.1, b1 = 15.2, L = Math.hypot(a1 - a0, b1 - b0), rot = capAB(a1 - a0, b1 - b0);
  const s = new THREE.Shape([[0, 0.35], [0, 2.75], [4.35, 2.75], [4.85, 2.55], [5.25, 1.75], [5.6, 1.15], [5.6, 0.35]].map(([u, z]) => new THREE.Vector2(u * L / 5.6, z)));
  const corps = new THREE.ExtrudeGeometry(s, { depth: 2.0, bevelEnabled: false }).translate(0, 0, -1.0);
  const placer = (g: THREE.BufferGeometry) => g.rotateY(rot).translate(a0, 0, -b0);
  const parts: Part[] = [[placer(corps), C.fourgon]];
  parts.push([placer(box(L * 0.98, 0.32, 2.02, L / 2, 0, 0.42)), 0x2a2724]);                                   // bas de caisse noir poudré
  for (const z of [-1.01, 1.01]) parts.push([placer(box(0.55, 0.55, 0.02, L * 0.83, 0, 1.75).translate(0, 0, z)), 0x1a1d22]);   // vitres de portière
  parts.push([placer(new THREE.BoxGeometry(0.05, 0.6, 1.7).rotateZ(-0.55).translate(L * 0.905, 2.05, 0)), 0x14171c]);   // pare-brise
  parts.push([placer(box(0.05, 0.12, 0.5, -0.02, 0, 2.6)), 0x5a1210]);                                      // feu haut arrière
  for (const u of [0.95, L - 1.05]) for (const z of [-0.98, 0.98]) parts.push([placer(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 8).rotateX(Math.PI / 2).translate(u, 0.36, z)), 0x141414]);
  return parts;
}
function mobilier(): Part[] {
  const p: Part[] = [];
  // table pliante (−1,55 ; 8,5), plateau 1,0 × 0,6 haut de 0,72 ; thermos, gobelets, torchon
  p.push([box(1.0, 0.04, 0.6, -1.55, 8.5, 0.72), C.plateau]);
  for (const s of [-1, 1]) p.push([tige(V(-1.55 - 0.42, 8.5 + s * 0.25, 0), V(-1.55 + 0.42, 8.5 - s * 0.25, 0.7), 0.015, 4), C.gris]);
  p.push([cyl(0.045, 0.045, 0.3, 6, -1.8, 8.45, 0.89), 0x101010]);
  for (const [da, db] of [[0.1, -0.15], [0.22, 0.05], [0.05, 0.12]]) p.push([cyl(0.035, 0.03, 0.09, 6, -1.55 + da, 8.5 + db, 0.785), 0xe8e4da]);
  p.push([box(0.3, 0.01, 0.22, -1.25, 8.6, 0.745, 0.3), C.torchon]);
  // deux chaises pliantes bleu nuit ; la première a un dossier à lattes claires
  for (const [a, b, cap, lattes] of [[-1.55, 7.1, Math.PI / 2, true], [-0.75, 8.5, Math.PI, false]] as [number, number, number, boolean][]) {
    const g = (x: THREE.BufferGeometry) => x.rotateY(cap).translate(a, 0, -b);
    p.push([g(box(0.46, 0.05, 0.42, 0, 0, 0.45)), C.bleuNuit], [g(box(0.46, 0.4, 0.04, 0, -0.2, 0.72)), lattes ? 0xc9c2ad : C.bleuNuit]);
    for (const s of [-1, 1]) p.push([g(tige(V(-0.2 * s, -0.2, 0), V(0.2 * s, 0.2, 0.45), 0.012, 4)), C.gris], [g(tige(V(0.21 * s, -0.2, 0), V(0.21 * s, -0.22, 0.92), 0.012, 4)), C.gris]);
  }
  // tabouret trépied noir ; sandales
  p.push([cyl(0.17, 0.17, 0.03, 8, 0, 8.6, 0.42), 0x1c1c1c]);
  for (let k = 0; k < 3; k++) { const t = k / 3 * Math.PI * 2; p.push([tige(V(0.2 * Math.cos(t), 8.6 + 0.2 * Math.sin(t), 0), V(-0.05 * Math.cos(t), 8.6 - 0.05 * Math.sin(t), 0.41), 0.01, 4), 0x0c0c0c]); }
  for (const [da, db, r] of [[0, 0, 0.4], [0.16, 0.06, 0.9]]) p.push([box(0.1, 0.02, 0.26, -0.8 + da, 8.1 + db, 0.01, r), 0x0e0e0e]);
  // mât du moulinet, rouge et blanc (le moulinet est une toile)
  for (let k = 0; k < 6; k++) p.push([tige(V(-0.32, 9.7, k * 0.32), V(-0.32, 9.7, (k + 1) * 0.32), 0.015, 4), k % 2 ? 0xf2f2f2 : C.rouge]);
  return p;
}
/** Un vélo de décor en (a ; b), cap `cap` (local), cadre `teinte` ; `panier` : teinte du panier ou 0 ; `etoile` : la tige à l'étoile ; `sacoche` : la sacoche orange sur la selle. */
function velo(a: number, b: number, cap: number, teinte: number, panier: number, etoile = false, sacoche = false): Part[] {
  const g = (x: THREE.BufferGeometry) => x.rotateY(cap).translate(a, 0, -b), p: Part[] = [];
  for (const u of [-0.52, 0.52]) p.push([g(new THREE.TorusGeometry(0.33, 0.02, 3, 9).translate(u, 0.34, 0)), 0x121212]);
  const S = V(-0.18, 0, 0.82), Gd = V(0.45, 0, 0.92), Pd = V(0, 0, 0.32);
  for (const [x, y] of [[V(-0.52, 0, 0.34), S], [S, Pd], [Pd, V(-0.52, 0, 0.34)], [S, Gd], [Gd, Pd], [Gd, V(0.52, 0, 0.34)]] as THREE.Vector3[][]) p.push([g(tige(x, y, 0.02, 4)), teinte]);
  p.push([g(box(0.24, 0.05, 0.12, -0.2, 0, 0.86)), 0x1a1a1a], [g(box(0.05, 0.03, 0.52, 0.45, 0, 0.98)), 0x2a2a2a]);
  if (panier) p.push([g(box(0.32, 0.22, 0.34, 0.6, 0, 0.92)), panier]);
  if (sacoche) p.push([g(box(0.28, 0.16, 0.14, -0.24, 0, 0.97)), C.orange]);
  if (etoile) p.push([g(tige(V(0.6, 0, 0.95), V(0.62, 0, 1.6), 0.006, 3)), 0x2a2a2a], [g(new THREE.OctahedronGeometry(0.07).scale(1, 1, 0.3).translate(0.62, 1.62, 0)), C.jaune], [g(box(0.2, 0.08, 0.2, 0.58, 0, 1.07)), C.rose]);
  return p;
}
/** Sol de poussière alcaline claire, craquelé en plaques, son bord découpé dans le pavé ; posé 1,5 cm au-dessus. */
function sol(): THREE.BufferGeometry {
  const R = 9, nr = 4, na = 32, pos: number[] = [], col: number[] = [], c = new THREE.Color(C.sol), k = new THREE.Color();
  const pt = (i: number, j: number) => { const t = j / na * Math.PI * 2, bord = i === nr ? 1 + 0.12 * Math.sin(7 * t) + 0.07 * Math.sin(17 * t + 1) : 1, r = R * i / nr * bord;
    const b = 8.5 + r * Math.sin(t), a = -0.2 + r * Math.cos(t); return [a, b]; };
  const teinte = (a: number, b: number) => { const v = 0.8 + 0.12 * Math.sin(a * 13.1 + b * 7.7) * Math.sin(a * 5.3 - b * 11.9) + 0.06 * Math.sin(a * 31 + b * 23); k.copy(c).multiplyScalar(v); return k; };
  const pose = (a: number, b: number) => { const q = V(a, b, 0.015); pos.push(q.x, q.y, q.z); const t = teinte(a, b); col.push(t.r, t.g, t.b); };
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) {
    const [a0, b0] = pt(i, j), [a1, b1] = pt(i, j + 1), [a2, b2] = pt(i + 1, j + 1), [a3, b3] = pt(i + 1, j);
    if (i === 0) { pose(a0, b0); pose(a2, b2); pose(a3, b3); continue; }
    pose(a0, b0); pose(a1, b1); pose(a2, b2); pose(a0, b0); pose(a2, b2); pose(a3, b3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// --- Les toiles : ce que le vent fait bouger. Chaque sommet garde sa place et sa normale au repos, un poids m (0 cousu, 1 libre),
// et une abscisse le long du vent ; `kind` : quelle toile (A et B du vent par toile, decor/poussiere.ts) ---
export const TOILES = ['bacheG', 'bacheD', 'auvent', 'hublots', 'tentes', 'fanions', 'moulinet', 'cordage'] as const;
export type Toile = typeof TOILES[number];
class Tissu {
  pos: number[] = []; nor: number[] = []; col: number[] = []; poids: number[] = []; sorte: number[] = [];
  private c = new THREE.Color();
  tri(p: THREE.Vector3[], n: THREE.Vector3[], m: number[], hex: number[] | number, sorte: Toile, deuxFaces = false): void {
    const s = TOILES.indexOf(sorte);
    const un = (ordre: number[], signe: number) => { for (const i of ordre) { const q = p[i], nn = n[i]; this.pos.push(q.x, q.y, q.z); this.nor.push(nn.x * signe, nn.y * signe, nn.z * signe);
      this.c.setHex(Array.isArray(hex) ? hex[i] : hex); const k = this.col.length; this.col.push(this.c.r, this.c.g, this.c.b); refroidir(this.col, k); this.poids.push(m[i]); this.sorte.push(s); } };
    un([0, 1, 2], 1); if (deuxFaces) un([0, 2, 1], -1);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.userData.poids = Float32Array.from(this.poids); g.userData.sorte = Uint8Array.from(this.sorte);
    return g;
  }
}
/** Une toile tendue entre quatre coins (repère local), découpée nu × nv, froissée en plis partant de `pli` (coin d'où rayonnent
 *  les plis : 0 à 3) ; `m` : poids des quatre coins ; couleur selon la pente (`clair`, `ombre`), reflets froids nets au sommet des plis. */
function pan(t: Tissu, coins: THREE.Vector3[], nu: number, nv: number, sorte: Toile, clair: number, ombre: number, m: number[], froisse: number, pli = 2, deuxFaces = true): void {
  const [A, B, Cc, D] = coins, P: THREE.Vector3[][] = [], N: THREE.Vector3[][] = [], M: number[][] = [];
  const bil = (u: number, v: number) => A.clone().multiplyScalar((1 - u) * (1 - v)).add(B.clone().multiplyScalar(u * (1 - v))).add(Cc.clone().multiplyScalar(u * v)).add(D.clone().multiplyScalar((1 - u) * v));
  const n0 = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(D, A)).normalize(), centre = [A, B, Cc, D][pli];
  for (let i = 0; i <= nu; i++) { P.push([]); M.push([]); for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv, q = bil(u, v), d = q.distanceTo(centre), ang = Math.atan2(q.clone().sub(centre).dot(new THREE.Vector3().subVectors(B, A).normalize()), q.clone().sub(centre).dot(new THREE.Vector3().subVectors(D, A).normalize()));
    const bord = Math.min(u, 1 - u, v, 1 - v) * 4, plis = froisse * Math.min(1, bord) * (Math.sin(ang * 9 + d * 0.8) * 0.7 + Math.sin(d * 5.3 + u * 7) * 0.3) * Math.min(1, d * 0.6);
    P[i].push(q.addScaledVector(n0, plis));
    M[i].push(Math.min(1, ((1 - u) * (1 - v) * m[0] + u * (1 - v) * m[1] + u * v * m[2] + (1 - u) * v * m[3]) * (0.6 + 0.4 * Math.min(1, bord))));
  } }
  for (let i = 0; i <= nu; i++) { N.push([]); for (let j = 0; j <= nv; j++) {
    const du = P[Math.min(nu, i + 1)][j].clone().sub(P[Math.max(0, i - 1)][j]), dv = P[i][Math.min(nv, j + 1)].clone().sub(P[i][Math.max(0, j - 1)]); N[i].push(du.cross(dv).normalize()); } }
  // argent froid : clair là où la toile regarde le ciel, ombre bleuie dans les plis, éclat net au sommet des plis (reflets cuits)
  const teinte = (n: THREE.Vector3) => { const k = 0.5 + 0.5 * n.y, ec = Math.max(0, n.dot(new THREE.Vector3(0.35, 0.85, 0.4).normalize())) ** 14;
    const cc = new THREE.Color(ombre).lerp(new THREE.Color(clair), k); cc.b *= 1 + 0.12 * (1 - k); cc.r *= 1 - 0.06 * (1 - k); cc.lerp(new THREE.Color(0xf4f7fb), 0.35 * ec); return cc.getHex(); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]], n = [N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1]], w = [M[i][j], M[i + 1][j], M[i + 1][j + 1], M[i][j + 1]], h = n.map(teinte);
    t.tri([q[0], q[1], q[2]], [n[0], n[1], n[2]], [w[0], w[1], w[2]], [h[0], h[1], h[2]], sorte, deuxFaces);
    t.tri([q[0], q[2], q[3]], [n[0], n[2], n[3]], [w[0], w[2], w[3]], [h[0], h[2], h[3]], sorte, deuxFaces);
  }
}
/** Un volume fermé (tente, dôme) en triangles de la géométrie g (repère local) ; poids : nul au sol, `m` au sommet. */
function volume(t: Tissu, g: THREE.BufferGeometry, hex: number | ((p: THREE.Vector3, n: THREE.Vector3) => number), m: number, sorte: Toile): void {
  const ng = g.index ? g.toNonIndexed() : g; ng.computeVertexNormals();
  const p = ng.attributes.position, n = ng.attributes.normal; ng.computeBoundingBox(); const h = ng.boundingBox!.max.y - ng.boundingBox!.min.y, y0 = ng.boundingBox!.min.y;
  for (let i = 0; i < p.count; i += 3) {
    const q = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, i + k)), nn = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(n, i + k));
    t.tri(q, nn, q.map(v => m * Math.min(1, (v.y - y0) / Math.max(h, 0.01))), q.map((v, k) => typeof hex === 'number' ? hex : hex(v, nn[k])), sorte);
  }
}
/** La tente à hublots : hexagone de rayon 1,72, murs de 1,75 m rentrés de 10 % en haut, toit à 2,3 m ; croix de coutures gonflée de 8 cm,
 *  hublots ronds cerclés sur deux murs, la porte en arc sur le mur de gauche. */
function hublots(t: Tissu): void {
  const ca = 2.98, cb = 7.47, R = 1.72, H = 1.75, TOIT = 2.3, a0 = 167 * Math.PI / 180, n = 8;
  const coin = (k: number, z: number) => { const r = R * (1 - 0.1 * z / H), a = a0 + k * Math.PI / 3; return V(ca + r * Math.cos(a), cb + r * Math.sin(a), z); };
  for (let k = 0; k < 6; k++) {
    const A = coin(k, 0), B = coin(k + 1, 0), Cc = coin(k + 1, H), D = coin(k, H), sortie = A.clone().add(B).multiplyScalar(0.5).sub(V(ca, cb, 0)).setY(0).normalize();
    const P: THREE.Vector3[][] = [];
    for (let i = 0; i <= n; i++) { P.push([]); for (let j = 0; j <= n; j++) { const u = i / n, v = j / n, gonfle = 0.08 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      P[i].push(A.clone().lerp(B, u).lerp(D.clone().lerp(Cc, u), v).addScaledVector(sortie, gonfle)); } }
    // les murs sont matelassés : un clair et un moyen en losanges, la porte plus sombre sur le mur de gauche (k = 1)
    const porte = k === 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]], nn = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => sortie.clone().addScaledVector(B.clone().sub(A).normalize(), -0.35 * Math.cos(Math.PI * u / n)).addScaledVector(new THREE.Vector3(0, 1, 0), -0.35 * Math.cos(Math.PI * v / n)).normalize()), hex = porte && i > 1 && i < n - 2 && j < n - 2 ? C.porte : (i + j) % 2 ? 0xdcdfe0 : C.hublotsClair;
      const m = q.map(p => 0.5 * Math.min(1, p.y / H));
      t.tri([q[0], q[1], q[2]], [nn[0], nn[1], nn[2]], [m[0], m[1], m[2]], hex, 'hublots'); t.tri([q[0], q[2], q[3]], [nn[0], nn[2], nn[3]], [m[0], m[2], m[3]], hex, 'hublots');
    }
    // toit en six pans gris clair
    const top = V(ca, cb, TOIT), nt = D.clone().sub(top).cross(Cc.clone().sub(top)).normalize(); if (nt.y < 0) nt.negate();
    t.tri([D, Cc, top].map(p => p.clone()), [nt, nt, nt], [0.5, 0.5, 0.3], C.toit, 'hublots');
    // hublot rond, cerclé de gris clair, à 1,40 m, sur les murs 3 et 4 ; un disque de 8 côtés, posé 1 cm devant le mur
    if (k === 3 || k === 4) for (const [r, hex, ec] of [[0.21, 0xc9cbcc, 0.01], [0.175, C.hublot, 0.015]] as [number, number, number][]) {
      const c0 = A.clone().lerp(B, 0.45 / (R * 1)).lerp(D.clone().lerp(Cc, 0.45 / R), 1.4 / H).addScaledVector(sortie, 0.08 * Math.sin(Math.PI * 0.26) * Math.sin(Math.PI * 0.8) + ec);
      const ex = B.clone().sub(A).normalize(), ey = new THREE.Vector3(0, 1, 0);
      for (let s = 0; s < 8; s++) { const a1 = s / 8 * Math.PI * 2, a2 = (s + 1) / 8 * Math.PI * 2;
        t.tri([c0, c0.clone().addScaledVector(ex, r * Math.cos(a1)).addScaledVector(ey, r * Math.sin(a1)), c0.clone().addScaledVector(ex, r * Math.cos(a2)).addScaledVector(ey, r * Math.sin(a2))], [sortie, sortie, sortie], [0.3, 0.3, 0.3], hex, 'hublots'); }
    }
  }
  // jupe grise au sol
  for (let k = 0; k < 6; k++) { const A = coin(k, 0.005), B = coin(k + 1, 0.005), A2 = A.clone().sub(V(ca, cb, 0)).multiplyScalar(1.07).add(V(ca, cb, 0)), B2 = B.clone().sub(V(ca, cb, 0)).multiplyScalar(1.07).add(V(ca, cb, 0)), up = new THREE.Vector3(0, 1, 0);
    t.tri([A, A2, B2], [up, up, up], [0, 0, 0], C.toit, 'hublots'); t.tri([A, B2, B], [up, up, up], [0, 0, 0], C.toit, 'hublots'); }
}

/** Points du cordage rose, du fourgon à la bâche de droite, en légère chaînette (repère local). */
export function cordage(n = 12): THREE.Vector3[] {
  const p = V(0.1, 12, 2.05), q = V(4.2, 6.2, 2.55);
  return Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return p.clone().lerp(q, u).add(new THREE.Vector3(0, -0.22 * 4 * u * (1 - u), 0)); });
}
function toiles(): THREE.BufferGeometry {
  const t = new Tissu();
  // bâche de gauche, jetée sur la tente sombre : son bord avant monte du sol à gauche vers la droite, comme une aile
  pan(t, [V(-4.2, 6.6, 0.1), V(-0.8, 8.0, 1.8), V(-3.1, 8.0, 2.1), V(-5.9, 8.8, 0.4)], 8, 6, 'bacheG', C.bacheG, C.bachePli, [0, 0.9, 0.2, 0], 0.07, 2);
  // second pan de l'auvent : dessus crème, dessous gris-vert dans l'ombre
  pan(t, [V(-0.8, 8.0, 1.8), V(-0.43, 8.5, 1.83), V(-0.75, 10.6, 1.45), V(-2.0, 10.4, 1.9)], 4, 5, 'auvent', C.auvent, C.dessousAuvent, [0.2, 0.3, 0.9, 0.6], 0.04, 0);
  // bâche de droite, isolant argent à grain fin, qui tombe jusqu'au sol au bord de l'image
  pan(t, [V(2.3, 5.05, 0), V(2.62, 5.55, 2.12), V(3.9, 5.9, 2.5), V(4.4, 5.2, 0.5)], 6, 7, 'bacheD', C.bacheD, C.bacheDOmbre, [0, 0.4, 1, 0.6], 0.06, 2);
  hublots(t);
  // tente sombre sous la bâche : face avant de (−3,54 ; 6,05) à (−1,6 ; 7,7), profonde de 3,5 m vers l'arrière gauche, haute de 2 m
  { const A = V(-3.54, 6.05, 0), B = V(-1.6, 7.7, 0), larg = B.distanceTo(A), cap = Math.atan2(-(B.z - A.z), B.x - A.x);
    const g = new THREE.BoxGeometry(larg, 1.6, 3.5, 3, 2, 3).translate(larg / 2, 0.8, -1.75);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.5) { p.setX(i, larg / 2 + (p.getX(i) - larg / 2) * 0.6); p.setZ(i, -1.75 + (p.getZ(i) + 1.75) * 0.9); }
    // l'arrière part vers l'arrière gauche (−a, +b) : la boîte s'étend vers −z en local, tournée au cap de la face avant
    g.rotateY(cap).translate(A.x, 0, A.z);
    volume(t, g, (q) => q.y < 0.25 ? C.tenteBas : C.tenteSombre, 0.4, 'tentes'); }
  // tente beige : base de (−1,0 ; 10,9) à (0,17 ; 11,4), sommet (−0,95 ; 11,6 ; 1,5)
  { const p = [V(-1.0, 10.9, 0), V(0.17, 11.4, 0), V(-0.1, 12.5, 0), V(-1.25, 12.1, 0)], s = V(-0.95, 11.6, 1.5), g = new THREE.BufferGeometry();
    const tris: THREE.Vector3[] = []; for (let k = 0; k < 4; k++) tris.push(p[k], p[(k + 1) % 4], s);
    g.setFromPoints(tris); volume(t, g, (q, n) => n.dot(new THREE.Vector3(1, 0, 0)) > 0.3 ? 0x6b6553 : C.beige, 0.35, 'tentes'); }
  // tente verte (dôme de (0,42 ; 12,4) à (2,35 ; 12,1), haute de 1,3) et dôme argenté derrière (centre (2,9 ; 15,2), rayon 1,5, haut de 2)
  volume(t, new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.97, 1.3, 0.8).rotateY(0.15).translate(1.38, 0, -12.25), C.verte, 0.45, 'tentes');
  volume(t, new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.5, 2.0, 1.5).translate(2.9, 0, -15.2), (q, n) => new THREE.Color(0xa7abb0).lerp(new THREE.Color(0xf1f3f6), Math.max(0, n.y) ** 3).getHex(), 0.4, 'tentes');
  // cordage rose pâle, 1 cm : un ruban à deux faces
  { const q = cordage(12), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < q.length - 1; i++) { const a = q[i], b = q[i + 1], o = new THREE.Vector3(0, 0.006, 0), m = [0.3, 0.3, 0.3];
      t.tri([a.clone().sub(o), b.clone().sub(o), b.clone().add(o)], [up, up, up], m, C.rose, 'cordage', true); t.tri([a.clone().sub(o), b.clone().add(o), a.clone().add(o)], [up, up, up], m, C.rose, 'cordage', true); } }
  // fanions rouges sur les haubans de la tente à hublots
  for (const [a, b, z] of [[1.4, 6.4, 1.3], [4.6, 8.6, 1.25], [3.6, 9.3, 1.35]]) { const p = V(a, b, z), n = new THREE.Vector3(0, 0, 1);
    t.tri([p, p.clone().add(new THREE.Vector3(0, -0.14, 0)), p.clone().add(new THREE.Vector3(0.18, -0.07, 0))], [n, n, n], [0, 0, 1], C.rouge, 'fanions', true); }
  // moulinet orange et rouge de 25 cm, douze pales, au haut du mât (il tourne : decor/poussiere.ts)
  { const c = V(-0.32, 9.7, 1.95), n = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.6);
    const e1 = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.6), e2 = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < 12; k++) { const a1 = k / 12 * Math.PI * 2, a2 = a1 + 0.42, r = 0.125;
      t.tri([c, c.clone().addScaledVector(e1, r * Math.cos(a1)).addScaledVector(e2, r * Math.sin(a1)), c.clone().addScaledVector(e1, r * Math.cos(a2)).addScaledVector(e2, r * Math.sin(a2))], [n, n, n], [0, 1, 1], k % 2 ? C.orange : C.rouge, 'moulinet', true); } }
  return en(t.geo());
}

/** Les ampoules du cordage (huit) et la lanterne de la table, dans le repère du monde ; elles éclairent le camp la nuit. */
export function lampesCamp(): THREE.Vector3[] {
  const q = cordage(9); return [...q.slice(1, 9).map(p => p.clone().add(new THREE.Vector3(0, -0.06, 0))), V(-1.35, 8.45, 0.86)].map(p => p.applyMatrix4(CAMP_M));
}
function lumieres(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (const [i, p] of lampesCamp().entries()) {
    const g = new THREE.OctahedronGeometry(i === 8 ? 0.09 : 0.05).toNonIndexed().translate(p.x, p.y, p.z), n = g.attributes.position.count, c = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) c.set([1, 0.72, 0.38, 1], k * 4);
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); gs.push(g);
  }
  return mergeGeometries(gs)!;
}

/** Le camp : corps immobile (couleurs par sommet), toiles, lampes. */
export function camp(): { corps: THREE.BufferGeometry; toiles: THREE.BufferGeometry; lum: THREE.BufferGeometry } {
  const parts: Part[] = [...fourgon(), ...mobilier(), ...velo(0.1, 13.6, capAB(0.05, -1), 0x2b2f33, 0x6b6150, false, true), ...velo(1.35, 11.7, capAB(0.05, -1), 0x9fd3c7, C.violet, true), ...velo(1.75, 11.9, capAB(0.05, -1), 0x111111, 0)];
  const corps = mergeGeometries([refroidirTout(colored(parts)), sol()])!;
  return { corps: en(corps), toiles: toiles(), lum: lumieres() };
}
