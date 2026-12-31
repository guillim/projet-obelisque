// Nuit du passage secret (T64c) : voitures d'art et sculptures lumineuses du festival, manège de chaises volantes sur l'obélisque.
// Pièces originales (shared/festival.ts : emplacements, emprises, mouvements). Construites avec la nuit (decor/nuit.ts), au premier
// passage, par petits morceaux ; jamais dans la scène de jour.
// Aucun programme nouveau : les corps sont en couleurs de sommets sur `vcSmooth`, en instances comme le mobilier, les lumières sur la matière
// additive de la lueur de la porte (decor/cabines.ts), avec une normale par sommet comme elle.
// Appels de dessin, de nuit : 6 (corps fixes, lumières fixes, tentacules et danseurs, feu de la pieuvre avec les vélos, les faisceaux,
// le plastron et les bâtons lumineux, manège : corps et lumières).
import { fenetrer, fenetrerMobiles, parFaces, type Mobile } from './fenetre';
import * as THREE from 'three';
import type { CubeNuit } from './cube';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt } from '@shared/world';
import { ALLUMEURS, ARCHES, CABINE_DJ, chaises, flamme, flammeBouche, FLEUR, FLEURS, MANEGE, ondule, PANNEAUX, PIEUVRE, SAPIN_NUIT, abscisseAllumeur, abscisseVelo, posVelo, surRoute, ROBOT, SONO, VELOS, type Piece } from '@shared/festival';
import { colored, vcSmooth, type Part } from './outils';
import { aoSol, SANS_BRUIT } from '../contact';
import { biseau, moulure } from './volumes';
import { drones, DRONES } from '@shared/drones';
import { teinteFeu } from './feu';
import { elephantsIdx, elephantsMorceaux, elephantsN, poserElephants } from './elephants';
import { ELEPHANTS, FUSEES_MAX } from '@shared/playa';
import { ARTIFICE_N, artificeIdx, poserArtifice } from './artifice';
import { BEAT, PUBLIC, PUBLIC_N } from './public-nuit';

// Les corps sont éclairés par leurs propres lumières : leurs couleurs de sommets dépassent 1 (la lune seule les laisserait noirs).
// Même matière, même programme ; on ne les voit que de nuit.
const ECLAT = 1;
const eclaire = (g: THREE.BufferGeometry, k = ECLAT) => { const c = g.attributes.color.array as Float32Array; for (let i = 0; i < c.length; i++) c[i] *= k; return g; };
/** Une lumière : géométrie, couleur, intensité ; `radial` : s'éteint vers le bord (disque au sol). */
type Lum = [geo: THREE.BufferGeometry, c: number, a: number, radial?: number];
const coul = new THREE.Color();
function lumieres(ls: Lum[]): THREE.BufferGeometry {
  return mergeGeometries(ls.map(([geo, c, a, radial]) => {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
    coul.setHex(c); const p = g.attributes.position, n = p.count, arr = new Float32Array(n * 4);
    g.computeBoundingSphere(); const ctr = g.boundingSphere!.center;
    for (let i = 0; i < n; i++) {
      const k = radial ? Math.max(0, 1 - Math.hypot(p.getX(i) - ctr.x, p.getZ(i) - ctr.z) / radial) : 1;
      arr.set([coul.r, coul.g, coul.b, a * k], i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 4)); return g;
  }))!;
}
// Repère d'une pièce : x vers l'avant (u), y vers le haut, z = −v (v vers la gauche) ; posée au sol à son emplacement
const poser = (g: THREE.BufferGeometry, p: { x: number; y: number; h: number }) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(p.h)).translate(p.x, groundAt(p.x, p.y), -p.y);
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
const roue = (r: number, w: number, x: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, w, 12).rotateX(Math.PI / 2).translate(x, y, z);
const sol = (r: number, x = 0, z = 0) => new THREE.CircleGeometry(r, 20).rotateX(-Math.PI / 2).translate(x, 0.06, z);

/** Plateau roulant commun : châssis, jupe, roues. */
function chassis(L: number, W: number, roues: number): Part[] {
  const out: Part[] = [[box(L, 0.5, W, 0, 1.0, 0), 0x2a2a30], [box(L - 0.4, 0.45, W - 0.3, 0, 0.62, 0), 0x18181c]];
  for (let i = 0; i < roues; i++) { const x = -L / 2 + 1 + i * (L - 2) / (roues - 1); for (const s of [-1, 1]) out.push([roue(0.55, 0.4, x, 0.55, s * (W / 2 - 0.1)), 0x111114]); }
  return out;
}
const bandeLED = (L: number, W: number, y: number, c: number): Lum[] => [
  [box(L, 0.08, 0.04, 0, y, W / 2 + 0.03), c, 1], [box(L, 0.08, 0.04, 0, y, -W / 2 - 0.03), c, 1],
  [box(0.04, 0.08, W, L / 2 + 0.03, y, 0), c, 1], [box(0.04, 0.08, W, -L / 2 - 0.03, y, 0), c, 1]];

// --- Pieuvre mécanique : grosse tête de métal poli (acier et laiton, rivets, cerclages) sur un plateau, yeux-hublots éclairés,
// huit bras recourbés vers le ciel (maillage à part, déformé à chaque image) ; au bout de chacun une veilleuse, et des colonnes
// de feu par salves. Dessin original : tête ronde à hublots, ni crâne, ni mâchoire, ni cage.
// Métal sans programme nouveau : sur la matière de tous les corps, la couleur de chaque sommet suit sa normale (dessous sombre,
// dessus clair, un liseré brillant à l'horizon), comme un reflet de chrome figé.
const ACIER = 0xc4b04c, LAITON = 0xe6dc80, FER = 0x4e3e20, METAL_ECLAT = 3.1;   // laiton doré, laiton clair, bronze sombre
// Chrome : base sombre (le métal poli renvoie surtout la nuit), reflets du ciel de nuit (zénith bleu profond, lueur violette
// au-dessus de l'horizon, bande chaude des façades éclairées), reflet chaud du sol, et deux éclats vers une source fixe (les
// projecteurs de la place) : un net, un large en halo. Les reflets prennent la teinte du métal (laiton doré).
// `ao` (0..1) : occlusion cuite (joints, dessous, pied des pièces en saillie) ; `w` (−1..1) : usure, mouchetures du métal.
// La patine vert-de-gris se dépose dans les creux et mate le reflet.
const SOURCE = new THREE.Vector3(0.55, 0.45, 0.7).normalize(), out3: [number, number, number] = [0, 0, 0];
function chrome(r: number, g: number, b: number, nx: number, ny: number, nz: number, ao = 1, w = 0): [number, number, number] {
  const pat = Math.min(1, Math.max(0, (0.6 - ao) * 1.6) + Math.max(0, w - 0.75) * 0.8) * 0.4;   // patine : creux et taches d'usure
  r += (0.2 - r) * pat; g += (0.42 - g) * pat; b += (0.33 - b) * pat;
  const k = 0.5 + 0.5 * ny, ton = (0.3 + 0.55 * k * k) * (0.55 + 0.45 * ao) * (1 + 0.08 * w), refl = (0.5 + 0.5 * ao) * (1 - 0.7 * pat);
  const hor = Math.exp(-(((ny - 0.22) / 0.1) ** 2)) * 1.15, vio = Math.exp(-(((ny - 0.45) / 0.14) ** 2)) * 0.12, zen = Math.max(0, ny - 0.6) * 0.12;
  const sol = Math.exp(-(((ny + 0.35) / 0.12) ** 2)) * 0.15 * ao, d = Math.max(0, nx * SOURCE.x + ny * SOURCE.y + nz * SOURCE.z);
  const ec = (d ** 32 * 2.2 + d ** 6 * 0.18) * refl;   // éclat teinté or, comme sur le vrai laiton
  out3[0] = r * ton + ((r * 0.65 + 0.35) * hor + (r * 0.6 + 0.3) * vio + 0.08 * zen) * refl + sol + ec * (0.55 + 0.45 * r);
  out3[1] = g * ton + ((g * 0.65 + 0.35) * hor * 0.92 + (g * 0.6 + 0.08) * vio + 0.1 * zen) * refl + sol * 0.6 + ec * (0.45 + 0.45 * g);
  out3[2] = b * ton + ((b * 0.65 + 0.35) * hor * 0.8 + (b * 0.4 + 0.35) * vio + 0.25 * zen) * refl + sol * 0.3 + ec * (0.2 + 0.4 * b);
  if (ny < 0) { out3[1] *= 1 + 0.25 * ny; out3[2] *= 1 + 0.6 * ny; }   // dessous : on retire le bleu, sinon la lueur violette du sol le rend lilas
  return out3;
}
/** Usure : mouchetures douces du métal, fixes (−1..1), fonction de la position. */
const usure = (x: number, y: number, z: number) => Math.max(-1, Math.min(1, 0.6 * Math.sin(1.7 * x + 0.3) * Math.sin(2.3 * y + 1.1) * Math.sin(1.9 * z + 0.7) * 2 + 0.35 * Math.sin(5.1 * x + 3.7 * y - 2.9 * z) + 0.2 * Math.sin(11.3 * y + 7.1 * z + 4.3 * x)));
/** Métal cuit dans les couleurs, sommets [debut, fin) : la pieuvre en a des dizaines de milliers, on la traite en plusieurs morceaux. */
function metal(g: THREE.BufferGeometry, ao?: (x: number, y: number, z: number, ny: number) => number, debut = 0, fin = Infinity): void {
  const c = g.attributes.color.array as Float32Array, n = g.attributes.normal.array as Float32Array, p = g.attributes.position.array as Float32Array;
  for (let i = debut * 3, f = Math.min(c.length, fin * 3); i < f; i += 3) c.set(chrome(c[i], c[i + 1], c[i + 2], n[i], n[i + 1], n[i + 2], ao ? ao(p[i], p[i + 1], p[i + 2], n[i + 1]) : 1, usure(p[i], p[i + 1], p[i + 2])), i);
}
const METAL_PAS = 8000;
/** Tube entre deux points (repère de la pièce). */
function tube(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 8): THREE.BufferGeometry {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
/** Échelle de la tête, autour du pied du cou : la tête monte à ~12 m. */
const TETE = 1.2, teteEchelle = (g: THREE.BufferGeometry) => g.translate(0.3, -1.25, 0).scale(TETE, TETE, TETE).translate(-0.3, 1.25, 0);
/** Bouche (fournaise), dans le repère de la pieuvre, et sa direction : le feu de la bouche part de là. */
const BOUCHE = new THREE.Vector3(-0.3 + 2.75 * TETE, 1.25 + (3.5 - 1.25) * TETE, 0), BOUCHE_SENS = new THREE.Vector3(1, 0.3, 0).normalize();
function pieuvre(): { corps: Part[]; lum: Lum[]; metal: true } {
  const tete: Part[] = [], tl: Lum[] = [];
  tete.push([new THREE.SphereGeometry(3, 36, 24).scale(1, 0.95, 1).translate(-0.3, 4.6, 0), ACIER]);
  tete.push([new THREE.SphereGeometry(2.3, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 1.15, 1.05).translate(-0.5, 5.9, 0), LAITON]);   // calotte
  tete.push([cyl(0.12, 0.25, 1.1, 8, -0.5, 8.9, 0), LAITON], [new THREE.SphereGeometry(0.3, 10, 8).translate(-0.5, 9.5, 0), ACIER]);         // pointe
  for (const y of [3.2, 4.6, 5.8]) tete.push([new THREE.TorusGeometry(Math.sqrt(Math.max(0.5, 9 - ((y - 4.6) / 0.95) ** 2)) + 0.05, 0.09, 8, 56).rotateX(Math.PI / 2).translate(-0.3, y, 0), LAITON]);   // cerclages
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2;                                                                      // plaques rivetées
    if (Math.cos(a) > 0.6) continue;   // pas sur le visage
    tete.push([box(0.08, 1.1, 0.9).rotateY(-a).translate(-0.3 + Math.cos(a) * 2.98, 4.0, -Math.sin(a) * 2.98), k % 2 ? LAITON : FER]);
    for (const [dy, dz] of [[-0.45, -0.35], [-0.45, 0.35], [0.45, -0.35], [0.45, 0.35]]) tete.push([new THREE.SphereGeometry(0.06, 5, 3).translate(0.06, dy, dz).rotateY(-a).translate(-0.3 + Math.cos(a) * 2.98, 4.0, -Math.sin(a) * 2.98), LAITON]); }
  // tuyaux en arc par-dessus la tête, d'avant en arrière
  for (const z of [-1.3, 1.3]) tete.push([new THREE.TorusGeometry(Math.sqrt(9 - z * z) + 0.12, 0.12, 8, 40, Math.PI - 0.7).rotateZ(0.35).translate(-0.3, 4.6, z), LAITON]);
  // engrenages sur les tempes
  for (const s of [-1, 1]) { const c = new THREE.Vector3(-1.0, 4.9, s * 2.75);
    tete.push([new THREE.CylinderGeometry(0.75, 0.75, 0.18, 28).rotateX(Math.PI / 2).translate(c.x, c.y, c.z + s * 0.05), LAITON], [cyl(0.2, 0.2, 0.3, 10).rotateX(Math.PI / 2).translate(c.x, c.y, c.z + s * 0.1), FER]);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; tete.push([box(0.22, 0.22, 0.18).rotateZ(a).translate(c.x + Math.cos(a) * 0.85, c.y + Math.sin(a) * 0.85, c.z + s * 0.05), LAITON]); } }
  // yeux-hublots : grosse bague, globe sombre, iris éclairé, pupille noire, reflet
  for (const s of [-1, 1]) {
    tete.push([new THREE.TorusGeometry(0.92, 0.22, 10, 36).rotateY(Math.PI / 2).translate(2.38, 5.1, s * 1.2), LAITON]);
    tete.push([new THREE.SphereGeometry(0.86, 20, 14).scale(0.45, 1, 1).translate(2.33, 5.1, s * 1.2), 0x1a120a]);
    tete.push([new THREE.CircleGeometry(0.3, 16).rotateY(Math.PI / 2).translate(2.74, 5.1, s * 1.2 - s * 0.08), 0x030202]);   // pupille, un peu louchée vers le nez
    tl.push([new THREE.CircleGeometry(0.68, 20).rotateY(Math.PI / 2).translate(2.71, 5.1, s * 1.2), 0xffb020, 1]);
    tl.push([new THREE.CircleGeometry(0.1, 8).rotateY(Math.PI / 2).translate(2.77, 5.3, s * 1.2 + 0.14), 0xffffff, 1]);
  }
  // bouche ronde grande ouverte : lèvre de laiton, gorge sombre, fournaise au fond
  tete.push([new THREE.TorusGeometry(0.85, 0.2, 10, 36).rotateY(Math.PI / 2).rotateZ(0.3).translate(2.55, 3.5, 0), LAITON]);
  tete.push([new THREE.CircleGeometry(0.8, 20).rotateY(Math.PI / 2).rotateZ(0.3).translate(2.45, 3.5, 0), 0x0d0805]);
  tl.push([new THREE.CircleGeometry(0.62, 20).rotateY(Math.PI / 2).rotateZ(0.3).translate(2.5, 3.5, 0), 0xff5a10, 1], [new THREE.CircleGeometry(0.32, 14).rotateY(Math.PI / 2).rotateZ(0.3).translate(2.52, 3.5, 0), 0xffd27a, 1]);
  tete.push([cyl(1.9, 2.5, 1.3, 32, -0.3, 1.9, 0), FER]);   // cou
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; tl.push([new THREE.OctahedronGeometry(0.1).translate(-0.3 + Math.cos(a) * 3.04, 4.6, Math.sin(a) * 3.04), 0xffd27a, 1]); }
  tl.push([new THREE.OctahedronGeometry(0.22).translate(-0.5, 9.85, 0), 0xffe2a8, 1]);
  for (const [g] of tete) teteEchelle(g); for (const [g] of tl) teteEchelle(g);
  // plateau, et quatre vérins apparents qui montent vers le cou
  const corps: Part[] = [...chassis(8, 4, 3), ...tete];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const A = new THREE.Vector3(sx * 3.3, 1.3, sz * 1.5), B = new THREE.Vector3(sx * 1.4, 3.0, sz * 1.0), M = A.clone().lerp(B, 0.55);
    corps.push([tube(A, M, 0.2, 10), FER], [tube(M, B, 0.09, 6), ACIER], [new THREE.SphereGeometry(0.22, 8, 6).translate(A.x, A.y, A.z), LAITON]);
  }
  const lum: Lum[] = [...bandeLED(8, 4, 1.28, 0x22e6ff), [sol(5), 0xff7a22, 0.22, 5], ...tl];
  return { corps, lum, metal: true };
}
/** Occlusion cuite de la pieuvre (repère de la pieuvre, tête à l'échelle) : joints des cerclages, pied des yeux, de la bouche et
 * des engrenages, dessous de la tête, cou et plateau dans l'ombre de la tête. */
const TC = new THREE.Vector3(-0.3, 1.25 + 3.35 * TETE, 0), TR = [3 * TETE, 2.85 * TETE, 3 * TETE];
const CERCLAGES = [3.2, 4.6, 5.8].map(y => 1.25 + (y - 1.25) * TETE);
const SAILLIES = [...[-1, 1].map(s => [2.92, 5.87, s * 1.44, 1.37]), [3.12, 3.95, 0, 1.26], ...[-1, 1].map(s => [-1.14, 5.63, s * 3.3, 1.3])];
function aoPieuvre(x: number, y: number, z: number, ny: number): number {
  let a = 1;
  const ex = (x - TC.x) / TR[0], ey = (y - TC.y) / TR[1], ez = z / TR[2], e = Math.sqrt(ex * ex + ey * ey + ez * ez), rx = x - TC.x, rh2 = rx * rx + z * z;
  if (e > 0.95 && e < 1.015) {   // peau de la tête
    for (const yr of CERCLAGES) a *= 1 - 0.3 * Math.exp(-(((y - yr) / 0.3) ** 2));
    for (const [cx, cy, cz, r] of SAILLIES) { const dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz; if (d2 < (r + 1) * (r + 1)) { const d = Math.sqrt(d2); a *= 1 - 0.3 * Math.exp(-(((d - r) / 0.3) ** 2)); } }
    if (ny < 0) a *= 1 + 0.35 * ny;
  } else if (rh2 < 9 && y < 3.1 && y > 1.4) a *= 0.6;              // cou, sous la tête
  else if (rh2 < 12.96 && y <= 1.4 && ny > 0.5) a *= 0.65;           // plateau, dans l'ombre de la tête
  return a;
}
// Bras : 8 tubes de 25 anneaux de 12 côtés ; centre, tangente, rayon et reflet recalculés à chaque image. Quatre modules par bras :
// joint sombre, collier de laiton en saillie, joint sombre, puis la peau d'acier ; l'ombre des joints s'estompe sur la peau.
// Ventouses sous le bras, bout bleui par la chaleur du brûleur.
const MOD = 4, MU = [0, 0.05, 0.2, 0.25, 0.5, 0.75], MT = [0, 1, 1, 0, 2, 2];   // 0 joint, 1 collier, 2 peau
const TENT = 8, ANN = MOD * MU.length + 1, COTES = 12;
const ABS = Float32Array.from({ length: ANN }, (_, j) => j === ANN - 1 ? 1 : (Math.floor(j / MU.length) + MU[j % MU.length]) / MOD);
const TYPE = Uint8Array.from({ length: ANN }, (_, j) => j === ANN - 1 ? 2 : MT[j % MU.length]);
const RAYON = [0.96, 1.07, 1];
let teintes: Float32Array, aoBras: Float32Array, usBras: Float32Array;   // couleur propre, occlusion et usure de chaque sommet, avant reflet
function tentaculesGeo(): THREE.BufferGeometry {
  const n = TENT * ANN * COTES, idx: number[] = [], c1 = new THREE.Color(ACIER), c2 = new THREE.Color(LAITON), c3 = new THREE.Color(0xa89a44), cb = new THREE.Color(0x6a5aa8), c = new THREE.Color();
  teintes = new Float32Array(n * 3); aoBras = new Float32Array(n); usBras = new Float32Array(n);
  for (let k = 0; k < TENT; k++) for (let j = 0; j < ANN; j++) for (let q = 0; q < COTES; q++) {
    const i = (k * ANN + j) * COTES + q, s = ABS[j], ty = TYPE[j], dessous = Math.sin(q / COTES * Math.PI * 2) < -0.6;
    c.copy(ty === 1 ? c2 : ty === 2 && dessous ? c3 : c1).lerp(cb, Math.max(0, (s - 0.86) / 0.14) * 0.55);   // bleui près du brûleur
    teintes.set([c.r, c.g, c.b], i * 3);
    aoBras[i] = (ty === 0 ? 0.45 : 1) * (ty === 2 && dessous && j % 2 ? 0.7 : 1) * (0.5 + 0.5 * Math.min(1, s / 0.12));   // joints, ventouses, pied sous la tête
    usBras[i] = usure(k * 3.1 + Math.cos(q / COTES * 6.283), s * 9, Math.sin(q / COTES * 6.283) + k);
    if (j < ANN - 1) { const a = i, b = (k * ANN + j) * COTES + (q + 1) % COTES, d = a + COTES, e = b + COTES; idx.push(a, d, b, b, d, e); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
  return g;
}
const vC = new THREE.Vector3(), vT = new THREE.Vector3(), vN = new THREE.Vector3(), vB = new THREE.Vector3(), HAUT = new THREE.Vector3(0, 1, 0);
const centres = Array.from({ length: ANN }, () => new THREE.Vector3());
/** Bout et direction de chaque bras (repère de la pieuvre), pour le feu. */
const bouts = Array.from({ length: TENT + 1 }, () => new THREE.Vector3()), sens = Array.from({ length: TENT + 1 }, () => new THREE.Vector3());
const ONDE = { cap: 0, el: 0 }, PV = { x: 0, y: 0, h: 0 };   // B234 : résultats réutilisés d'une image à l'autre, aucune allocation par image
/** `feu` 0..1 : le feu des salves éclaire les bras (orange, plus fort vers le bout). */
function poserTentacules(g: THREE.BufferGeometry, t: number, feu: number): void {
  const pos = g.attributes.position.array as Float32Array, nor = g.attributes.normal.array as Float32Array, col = g.attributes.color.array as Float32Array;
  for (let k = 0; k < TENT; k++) {
    const a0 = (k + 0.5) / TENT * Math.PI * 2;
    for (let j = 0; j < ANN; j++) {   // le bras sort sous la tête, s'écarte au ras du plateau puis remonte, bout vers le ciel
      const s = ABS[j], o = ondule(k, s, t, ONDE), a = a0 + o.cap, r = 2.8 + 4.3 * Math.sin(s * 1.9), y = 3.0 - 1.4 * s + 10.6 * s * s * s + 3 * o.el;
      centres[j].set(-0.3 + Math.cos(a) * r, y, -Math.sin(a) * r);
    }
    for (let j = 0; j < ANN; j++) {
      vT.subVectors(centres[Math.min(ANN - 1, j + 1)], centres[Math.max(0, j - 1)]).normalize();
      vN.crossVectors(vT, HAUT); if (vN.lengthSq() < 1e-6) vN.set(1, 0, 0); vN.normalize(); vB.crossVectors(vN, vT).normalize();
      const s = ABS[j], rad = (0.85 * (1 - s) + 0.15) * RAYON[TYPE[j]], chaud = feu * (0.25 + 0.75 * s) * 1.6;
      for (let q = 0; q < COTES; q++) {
        const th = q / COTES * Math.PI * 2, cx = Math.cos(th), sy = Math.sin(th), i = ((k * ANN + j) * COTES + q) * 3;
        vC.copy(vN).multiplyScalar(cx).addScaledVector(vB, sy);
        nor[i] = vC.x; nor[i + 1] = vC.y; nor[i + 2] = vC.z;
        pos[i] = centres[j].x + vC.x * rad; pos[i + 1] = centres[j].y + vC.y * rad; pos[i + 2] = centres[j].z + vC.z * rad;
        const v = i / 3, m = chrome(teintes[i], teintes[i + 1], teintes[i + 2], vC.x, vC.y, vC.z, aoBras[v], usBras[v]);
        col[i] = m[0] * METAL_ECLAT + chaud * 0.5; col[i + 1] = m[1] * METAL_ECLAT + chaud * 0.25; col[i + 2] = m[2] * METAL_ECLAT + chaud * 0.06;   // lueur du feu, à l'échelle du métal
      }
      if (j === ANN - 1) { bouts[k].copy(centres[j]); sens[k].copy(vT); }
    }
  }
  g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.color.needsUpdate = true;
}
// Feu : au bout de chaque bras, trois rubans croisés de huit rangs ; chaque rang a trois sommets — bords transparents, cœur lumineux —
// pour une flamme aux contours doux. Profil en goutte (s'ouvre vite, s'effile en langue), blanc-jaune au pied, orange, rouge,
// éteint à la pointe ; chaque rang est déporté par une turbulence qui monte le long de la flamme. Veilleuse d'un mètre en
// permanence, colonne de ~10 m pendant une salve. Et une lueur orange au sol.
const JETS = TENT + 1, RUB = 3, RANGS = 8, PAR = RUB * RANGS * 3, SOL_SEG = 14;   // huit bras et la bouche
// Halo de chaque jet (playa, 26 déc.) : sans passe de flou (« bloom »), la lueur qui déborde de la flamme est dessinée : un disque
// tourné vers la caméra, centre chaud et bord éteint (couleurs de sommets, aucune texture), en addition comme la flamme.
const HALO_S = 8, HALO = JETS * (1 + HALO_S), O_HALO = JETS * PAR + 1 + SOL_SEG;
const haloC = Array.from({ length: JETS }, () => new THREE.Vector3()), haloR = new Float32Array(JETS), haloF = new Float32Array(JETS);
/** Caractère de chaque jet : longueur, cadence de la turbulence, teinte. */
const CARAC = Array.from({ length: TENT + 1 }, (_, j) => ({ L: 0.88 + 0.24 * ((j * 0.618) % 1), fr: 0.8 + 0.45 * ((j * 0.414 + 0.3) % 1), dt: ((j * 0.732 + 0.1) % 1) * 2 - 1 }));
function flammesGeo(): THREE.BufferGeometry {
  const n = O_HALO + HALO, idx: number[] = [];
  for (let j = 0; j < JETS; j++) for (let q = 0; q < RUB; q++) for (let r = 0; r < RANGS - 1; r++) for (let e = 0; e < 2; e++) {
    const o = j * PAR + q * RANGS * 3 + r * 3 + e, a = o, b = o + 1, c = o + 3, d = o + 4;   // bande gauche (e = 0) ou droite (e = 1)
    idx.push(a, b, c, c, b, d, a, c, b, c, d, b);   // deux faces (même matière que la lueur : face avant seulement)
  }
  const c = JETS * PAR; for (let s = 0; s < SOL_SEG; s++) idx.push(c, c + 1 + s, c + 1 + (s + 1) % SOL_SEG);
  for (let j = 0; j < JETS; j++) { const o = O_HALO + j * (1 + HALO_S); for (let s = 0; s < HALO_S; s++) idx.push(o, o + 1 + s, o + 1 + (s + 1) % HALO_S); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
const REPERE = new THREE.Matrix4().makeRotationY(PIEUVRE.h).setPosition(PIEUVRE.x, groundAt(PIEUVRE.x, PIEUVRE.y), -PIEUVRE.y);
const vD = new THREE.Vector3(), vS = new THREE.Vector3(), vS1 = new THREE.Vector3(), vS2 = new THREE.Vector3(), vP = new THREE.Vector3(), AX = new THREE.Vector3(1, 0, 0);
const vCam = new THREE.Vector3(), vR = new THREE.Vector3(), vU = new THREE.Vector3();
function poserFlammes(g: THREE.BufferGeometry, t: number, cam: THREE.Vector3): number {
  const pos = g.attributes.position.array as Float32Array, col = g.attributes.color.array as Float32Array;
  let somme = 0;
  for (let j = 0; j < JETS; j++) {
    const bouche = j === TENT, f = bouche ? flammeBouche(t) : flamme(j, t); somme += f;
    if (bouche) { bouts[j].copy(BOUCHE); vD.copy(BOUCHE_SENS); } else vD.copy(sens[j]).multiplyScalar(0.2).addScaledVector(HAUT, 0.8).normalize();
    vS1.crossVectors(vD, AX).normalize(); vS2.crossVectors(vD, vS1).normalize();
    const C = CARAC[j], tj = t * C.fr;
    const vac = 1 + 0.12 * Math.sin(tj * 17 + j * 2.3) + 0.08 * Math.sin(tj * 29 + j * 5.1), L = (bouche ? 8 * f : 1.6 + 9.5 * f) * vac * C.L, W = bouche ? 0.4 + 3.2 * f : 1.0 + 4.2 * f;   // la bouche n'a pas de veilleuse
    haloC[j].copy(bouts[j]).addScaledVector(vD, 0.1 + L * 0.4); haloR[j] = 0.8 + 0.55 * L + 0.3 * W; haloF[j] = bouche ? f : 0.25 + 0.75 * f;
    for (let q = 0; q < RUB; q++) {
      // trois rubans qui ne se ressemblent pas : longueur, largeur et phase propres, pour une flamme en plusieurs langues
      const th = q / RUB * Math.PI, Lq = L * (1 - 0.13 * q + 0.09 * Math.sin(tj * 7 + q * 2.1 + j)), Wq = W * (1 - 0.12 * q);
      vS.copy(vS1).multiplyScalar(Math.cos(th)).addScaledVector(vS2, Math.sin(th));
      for (let r = 0; r < RANGS; r++) {
        const h = r / (RANGS - 1), langue = 1 + 0.28 * Math.sin(h * 7 - tj * 12 + j + q * 1.9) * h;   // renflements qui montent
        const larg = Wq * Math.sin(Math.PI * Math.min(1, h ** 0.55)) * (1 - 0.35 * h) * langue;   // goutte, pointe effilée
        const tur = (0.15 + 0.55 * f) * h * (Math.sin(tj * 9 + j * 1.7 + h * 5 + q * 1.3) + 0.5 * Math.sin(tj * 15.3 - j + h * 9 - q));   // la flamme ondoie
        const a = (h > 0.97 ? 0 : Math.min(1, 0.9 + 0.3 * f) * (1 - h * h * 0.75)) * (q ? 0.85 : 1);
        for (let e = 0; e < 3; e++) {
          const i = j * PAR + q * RANGS * 3 + r * 3 + e, w = (e - 1) * larg / 2, tc = teinteFeu(h, f, e === 1 ? 1 : 0, C.dt);
          vP.copy(bouts[j]).addScaledVector(vD, 0.1 + Lq * h).addScaledVector(vS, w + tur);
          pos[i * 3] = vP.x; pos[i * 3 + 1] = vP.y; pos[i * 3 + 2] = vP.z;
          col[i * 4] = tc[0]; col[i * 4 + 1] = tc[1]; col[i * 4 + 2] = tc[2]; col[i * 4 + 3] = e === 1 ? a : 0;   // bords transparents
        }
      }
    }
  }
  // lueur au sol, sous la pieuvre : suit les salves
  const feu = Math.min(1, somme / 2.5), c = JETS * PAR;
  for (let s = -1; s < SOL_SEG; s++) {   // centre (s = −1), puis le bord
    const a = s / SOL_SEG * Math.PI * 2, r = s < 0 ? 0 : 5, i = (c + 1 + s) * 3, k = (c + 1 + s) * 4;
    pos[i] = Math.cos(a) * r; pos[i + 1] = 0.08; pos[i + 2] = Math.sin(a) * r;
    col[k] = 1; col[k + 1] = 0.45; col[k + 2] = 0.1; col[k + 3] = s < 0 ? 0.18 + 0.6 * feu : 0;
  }
  for (let i = 0; i < O_HALO; i++) vP.fromArray(pos, i * 3).applyMatrix4(REPERE).toArray(pos, i * 3);   // repère de la pieuvre → monde
  // halos, posés dans le monde face à la caméra (B234 : vecteurs du module, aucune allocation)
  for (let j = 0; j < JETS; j++) {
    const C = haloC[j].applyMatrix4(REPERE), o = O_HALO + j * (1 + HALO_S), R = haloR[j], k = haloF[j];
    vCam.subVectors(cam, C); vR.set(-vCam.z, 0, vCam.x); if (vR.lengthSq() < 1e-6) vR.set(1, 0, 0); vR.normalize(); vU.crossVectors(vCam, vR).normalize();
    for (let s = -1; s < HALO_S; s++) {
      const a = s / HALO_S * Math.PI * 2, r = s < 0 ? 0 : R, i = o + 1 + s;
      vP.copy(C).addScaledVector(vR, Math.cos(a) * r).addScaledVector(vU, Math.sin(a) * r * 1.25);   // un peu plus haut que large
      pos[i * 3] = vP.x; pos[i * 3 + 1] = vP.y; pos[i * 3 + 2] = vP.z;
      col[i * 4] = 1; col[i * 4 + 1] = 0.5; col[i * 4 + 2] = 0.16; col[i * 4 + 3] = s < 0 ? 0.42 * k : 0;
    }
  }
  g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
  return feu;
}

// --- Voiture-son au masque de pierre verte : pyramide à degrés sur un camion, grand visage géométrique d'inspiration
// mésoaméricaine (yeux et dents éclairés), piles d'enceintes, liserés lumineux en zigzag sur les gradins ---
function sono(): { corps: Part[]; lum: Lum[] } {
  const corps: Part[] = [...chassis(10, 3.6, 4)], lum: Lum[] = [...bandeLED(10, 3.6, 1.28, 0xff3fd2), [sol(5.5), 0xff3fd2, 0.22, 5.5]];
  const PIERRE = 0x8d7f6a, JADE = 0x3f8f86, OR = 0xc9a14a;
  [[8, 3.4, 1.25, 2.45], [6.2, 3.0, 2.45, 3.65], [4.4, 2.6, 3.65, 4.85]].forEach(([L, W, y0, y1], i) => {
    // T252 : gradin à talus sous un bandeau en saillie (la boîte nue se lisait comme une caisse) ; même encombrement
    corps.push([moulure(L - 0.36, W - 0.36, [[0.18, y0], [0.02, y1 - 0.36], [0.18, y1 - 0.36], [0.18, y1]]).translate(-0.6, 0, 0), i % 2 ? 0x82745f : PIERRE]);
    for (let k = 0; k < 9; k++) { const x = -0.6 - L / 2 + (k + 0.5) * L / 9, up = k % 2 ? 0.18 : 0.05;   // zigzag lumineux sur chaque gradin
      for (const s of [-1, 1]) lum.push([box(L / 9 * 0.9, 0.07, 0.04, x, y1 - 0.12 - up, s * (W / 2 + 0.03)), i % 2 ? 0x2fe4ff : 0xff3fd2, 1]); }
  });
  corps.push([moulure(2.2, 2.0, [[0.1, 4.85], [0.02, 6.2], [0.1, 6.2], [0.1, 6.35]]).translate(-0.9, 0, 0), PIERRE], [biseau(2.9, 0.25, 2.7, 0.09, -0.9, 6.45, 0), OR]);   // petit temple au sommet
  lum.push([box(0.05, 0.9, 1.0, 0.33, 5.4, 0), 0xffb347, 1]);   // sa porte éclairée
  // Masque à l'avant (x > 0), en relief sur le premier gradin
  const fx = 3.45;
  corps.push([biseau(0.5, 3.1, 3.3, 0.16, fx, 3.0, 0), JADE], [biseau(0.35, 0.45, 3.5, 0.09, fx + 0.3, 4.35, 0), OR]);   // visage, bandeau du front
  for (const s of [-1, 1]) corps.push([new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14).rotateZ(Math.PI / 2).translate(fx + 0.15, 3.3, s * 1.85), OR],   // ornements d'oreille
    [box(0.3, 0.6, 0.8, fx + 0.3, 3.65, s * 0.75), 0x24564f]);                                                                          // orbites
  corps.push([biseau(0.55, 0.9, 0.55, 0.14, fx + 0.45, 3.05, 0), 0x4a9d93], [box(0.3, 0.55, 1.7, fx + 0.3, 2.1, 0), 0x24564f]);   // nez, bouche
  for (const s of [-1, 1]) lum.push([box(0.04, 0.34, 0.5, fx + 0.47, 3.65, s * 0.75), 0xffb347, 1]);
  for (let k = 0; k < 6; k++) lum.push([box(0.04, 0.22, 0.2, fx + 0.47, 2.15, -0.68 + k * 0.272), 0xfff2dc, 1]);
  // Piles d'enceintes à l'arrière, de chaque côté, membranes vers l'extérieur
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    corps.push([box(1.3, 1.2, 1.0, -4.1 + k * 1.35, 1.85, s * 1.25), 0x121214]);
    corps.push([new THREE.CylinderGeometry(0.42, 0.42, 0.06, 14).rotateX(Math.PI / 2).translate(-4.1 + k * 1.35, 1.85, s * 1.77), 0x3a3a40]);
    corps.push([box(1.3, 1.0, 1.0, -4.1 + k * 1.35, 2.95, s * 1.25), 0x121214]);
    corps.push([new THREE.CylinderGeometry(0.34, 0.34, 0.06, 14).rotateX(Math.PI / 2).translate(-4.1 + k * 1.35, 2.95, s * 1.77), 0x3a3a40]);
  }
  return { corps, lum };
}

// --- Scène-son roulante au robot : grand plateau sur camion, murs d'enceintes aux quatre coins, cabine de mix sur un pont à
// garde-corps, écran lumineux sur tout l'avant, guirlandes ; au sommet d'une tour en treillis, notre robot chromé, bras levés.
// Pièce originale : ni cœur en fil de fer, ni logo de robot pixelisé.
function robotMascotte(): { corps: Part[]; lum: Lum[] } {
  const corps: Part[] = [], lum: Lum[] = [];
  const ACIER = 0xb4bcc6, SOMBRE = 0x50565e, ROUGE = 0xc8483a, lumMains: THREE.Vector3[] = [];
  corps.push([box(1.6, 1.2, 2.2, 0, 1.85, 0), SOMBRE], [box(1.9, 2.4, 2.6, 0, 3.6, 0), ACIER], [box(1.5, 0.7, 2.0, 0, 5.15, 0), ROUGE]);   // bassin, torse, épaules
  corps.push([box(1.3, 1.1, 1.3, 0.05, 6.15, 0), ACIER], [cyl(0.03, 0.03, 0.9, 5, 0, 7.15, 0.35), SOMBRE], [new THREE.SphereGeometry(0.11, 8, 6).translate(0, 7.62, 0.35), ROUGE]);   // tête, antenne
  corps.push([box(0.06, 1.5, 1.9, 0.97, 3.55, 0), 0x22262c]);   // fond du plastron (ses cases battent, dans le maillage du feu)
  for (const s of [-1, 1]) {
    corps.push([new THREE.SphereGeometry(0.55, 12, 8).translate(0, 5.1, s * 1.45), SOMBRE]);
    // bras levés en V : de l'épaule, le bras monte en s'écartant (0,45 rad), l'avant-bras presque droit (0,15 rad)
    const a1 = 0.45, a2 = 0.15, S = new THREE.Vector3(0, 5.1, s * 1.45), d1 = new THREE.Vector3(0, Math.cos(a1), s * Math.sin(a1)), d2 = new THREE.Vector3(0, Math.cos(a2), s * Math.sin(a2));
    const E = S.clone().addScaledVector(d1, 1.8), M1 = S.clone().addScaledVector(d1, 0.9), M2 = E.clone().addScaledVector(d2, 0.8), Mn = E.clone().addScaledVector(d2, 1.75);
    corps.push([new THREE.BoxGeometry(0.5, 1.8, 0.5).rotateX(s * a1).translate(M1.x, M1.y, M1.z), ACIER], [new THREE.BoxGeometry(0.45, 1.6, 0.45).rotateX(s * a2).translate(M2.x, M2.y, M2.z), ACIER]);
    corps.push([new THREE.SphereGeometry(0.42, 10, 8).translate(Mn.x, Mn.y, Mn.z), SOMBRE]);
    lumMains.push(Mn);
    // yeux ronds éclairés, de part et d'autre de la visière
    lum.push([new THREE.CircleGeometry(0.2, 14).rotateY(Math.PI / 2).translate(0.72, 6.2, s * 0.3), 0xfff1c4, 1], [new THREE.CircleGeometry(0.09, 10).rotateY(Math.PI / 2).translate(0.73, 6.2, s * 0.3), 0xffffff, 1]);
  }
  lum.push([box(0.05, 0.1, 1.0, 0.71, 6.48, 0), 0xffb347, 0.8]);   // sourcil lumineux
  for (const m of lumMains) lum.push([new THREE.SphereGeometry(0.2, 8, 6).translate(m.x + 0.38, m.y, m.z), 0xfff2dc, 1]);   // paumes éclairées
  return { corps, lum };
}
/** Cases du plastron : 3 × 3, dans le repère de la mascotte ; elles battent au tempo (maillage du feu). */
const PLASTRON = Array.from({ length: 9 }, (_, k) => ({ y: 3.0 + Math.floor(k / 3) * 0.5, z: -0.55 + (k % 3) * 0.55, c: [[1, 0.42, 0.2], [1, 0.72, 0.25], [1, 0.25, 0.45]][(k + Math.floor(k / 3)) % 3] }));
const ROBOT_H = 8.2, ROBOT_E = 1.05;   // pied de la mascotte, au sommet de la tour ; échelle de la mascotte
const placerRobot = (g: THREE.BufferGeometry) => g.translate(0, -1.25, 0).scale(ROBOT_E, ROBOT_E, ROBOT_E).translate(-1.5, ROBOT_H + 0.05, 0);
const SCENE_L = 12, SCENE_W = 5;
function robot(): { corps: Part[]; lum: Lum[] } {
  const L = SCENE_L, W = SCENE_W, NOIR = 0x4a4a53, GRILLE = 0x5c5c66, METAL = 0x9aa0a8, AMBRE = 0xffb347, OR = 0xffd27a;
  const corps: Part[] = [...chassis(L, W, 4)], lum: Lum[] = [...bandeLED(L, W, 1.28, AMBRE), [sol(6), 0xffa040, 0.28, 6]];
  corps.push([box(L, 0.3, W, 0, 1.4, 0), 0x3e3e46]);   // plancher
  // mur de son : au fond, toute la largeur, 4 × 5 caissons jusqu'à ~7 m ; à l'avant, une colonne de 4 à chaque coin. Membranes vers l'avant.
  const caisson = (x: number, y: number, z: number, k: number) => {
    corps.push([box(1.1, 1.05, 1.0, x, y, z), NOIR], [new THREE.CylinderGeometry(0.38, 0.38, 0.04, 12).rotateZ(Math.PI / 2).translate(x + 0.56, y, z), GRILLE]);
    lum.push([new THREE.TorusGeometry(0.4, 0.03, 3, 12).rotateY(Math.PI / 2).translate(x + 0.59, y, z), k % 2 ? AMBRE : OR, 0.8]);   // liseré des membranes
  };
  for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) caisson(-L / 2 + 0.6, 2.05 + k * 1.1, -1.65 + i * 1.1, i + k);
  for (const sz of [-1, 1]) for (let k = 0; k < 4; k++) caisson(L / 2 - 0.6, 2.05 + k * 1.1, sz * (W / 2 - 0.55), k);
  // pont de mix à 3,6 m : poteaux, plancher, garde-corps, table de mix
  for (const x of [-3.5, 3.5]) for (const z of [-1.6, 1.6]) corps.push([box(0.15, 2.0, 0.15, x, 2.6, z), METAL]);
  corps.push([box(7.4, 0.2, 3.6, 0, 3.65, 0), 0x3e3e46], [box(7.4, 0.06, 0.06, 0, 4.7, 1.8), METAL], [box(7.4, 0.06, 0.06, 0, 4.7, -1.8), METAL], [box(0.06, 0.06, 3.6, -3.7, 4.7, 0), METAL]);
  for (let k = 0; k <= 8; k++) for (const z of [-1.8, 1.8]) corps.push([box(0.05, 1.0, 0.05, -3.7 + k * 7.4 / 8, 4.2, z), METAL]);
  corps.push([box(1.0, 0.9, 2.2, 2.6, 4.2, 0), NOIR]);
  lum.push([box(0.6, 0.03, 1.8, 2.6, 4.67, 0), OR, 0.9]);   // platines éclairées
  lum.push([box(7.4, 0.05, 0.05, 0, 3.54, 1.82), AMBRE, 0.9], [box(7.4, 0.05, 0.05, 0, 3.54, -1.82), AMBRE, 0.9]);   // liseré ambré sous le pont
  // écran sur l'avant du pont, bandes de couleur chaudes
  const ECRAN = [0xff6a3d, 0xffb347, 0xff3fa0, 0xffd27a, 0xff6a3d, 0xc85cff];
  ECRAN.forEach((c, i) => lum.push([box(0.04, 1.5, 2.7 / ECRAN.length, L / 2 + 0.03, 2.35, -1.35 + (i + 0.5) * 2.7 / ECRAN.length), c, 0.9]));
  corps.push([box(0.2, 1.8, 2.9, L / 2 - 0.08, 2.35, 0), NOIR]);   // cadre de l'écran
  // guirlandes le long du garde-corps
  for (let k = 0; k < 24; k++) for (const z of [-1.82, 1.82]) lum.push([new THREE.OctahedronGeometry(0.09).translate(-3.7 + k * 7.4 / 23, 4.74, z), k % 3 ? OR : AMBRE, 1]);
  // guirlandes d'ampoules en chaînette, du haut de la tour vers les quatre coins de la scène
  const haut = new THREE.Vector3(-1.5, ROBOT_H - 0.1, 0);
  for (const [x, y, z] of [[L / 2 - 0.6, 5.9, W / 2 - 0.55], [L / 2 - 0.6, 5.9, -(W / 2 - 0.55)], [-L / 2 + 0.6, 7.6, W / 2 - 0.1], [-L / 2 + 0.6, 7.6, -(W / 2 - 0.1)]]) {
    const B = new THREE.Vector3(x, y, z), n = Math.round(haut.distanceTo(B) / 0.45);
    for (let k = 1; k < n; k++) { const f = k / n, P = haut.clone().lerp(B, f); P.y -= 1.1 * 4 * f * (1 - f); lum.push([new THREE.OctahedronGeometry(0.08).translate(P.x, P.y, P.z), k % 4 ? 0xffe2a8 : AMBRE, 1]); }
  }
  // tour en treillis derrière la cabine, jusqu'au robot
  for (const x of [-2.4, -0.6]) for (const z of [-0.9, 0.9]) corps.push([box(0.12, ROBOT_H - 3.75, 0.12, x, (ROBOT_H + 3.75) / 2, z), METAL]);
  for (let y = 4.3; y < ROBOT_H; y += 0.8) corps.push([box(1.9, 0.08, 0.08, -1.5, y, 0.9), METAL], [box(1.9, 0.08, 0.08, -1.5, y, -0.9), METAL], [box(0.08, 0.08, 1.9, -2.4, y, 0), METAL], [box(0.08, 0.08, 1.9, -0.6, y, 0), METAL]);
  corps.push([box(2.2, 0.15, 2.2, -1.5, ROBOT_H, 0), METAL]);
  // la mascotte, grande, pieds sur la tour
  const m = robotMascotte();
  for (const [g, c] of m.corps) corps.push([placerRobot(g), c]);
  for (const [g, c, a, r] of m.lum) lum.push([placerRobot(g), c, a, r]);
  return { corps, lum };
}
// Repère de la scène-son dans le monde (comme `poser`)
const SCENE_M = new THREE.Matrix4().makeRotationY(ROBOT.h).setPosition(ROBOT.x, groundAt(ROBOT.x, ROBOT.y), -ROBOT.y);
const NEONS = [[0.35, 1, 0.45], [1, 0.3, 0.8], [0.3, 0.85, 1], [1, 0.85, 0.3]];
const BATONS = PUBLIC_N * 2;
// Faisceaux de scène et plastron : dans le maillage du feu, réécrits à chaque image (aucun appel de dessin de plus).
// Faisceau : deux rubans croisés de 2 rangs × 3 sommets (bords transparents) ; il part du bord avant du plancher et balaie le ciel.
const FAISC = 5, PAR_F = 12, CASES = PLASTRON.length, DEB_BAT = FAISC * PAR_F + CASES * 4, NS = DEB_BAT + BATONS * 8;
function sceneGeo(): THREE.BufferGeometry {
  const idx: number[] = [];
  for (let f = 0; f < FAISC; f++) for (let q = 0; q < 2; q++) for (let e = 0; e < 2; e++) {
    const o = f * PAR_F + q * 6 + e, a = o, b = o + 1, c = o + 3, d = o + 4;
    idx.push(a, b, c, c, b, d, a, c, b, c, d, b);
  }
  for (let k = 0; k < CASES + BATONS * 2; k++) { const o = FAISC * PAR_F + k * 4; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o, o + 2, o + 1, o + 2, o + 3, o + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NS * 4), 4));
  const nor = new Float32Array(NS * 3); for (let i = 0; i < NS; i++) nor[i * 3 + 1] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  // cases du plastron : positions fixes, posées une fois
  const pos = g.attributes.position.array as Float32Array, v = new THREE.Vector3();
  PLASTRON.forEach((p, k) => {
    const coins = new THREE.PlaneGeometry(0.42, 0.38).rotateY(Math.PI / 2).translate(1.01, p.y, p.z);
    placerRobot(coins).applyMatrix4(SCENE_M);
    for (let i = 0; i < 4; i++) { v.fromBufferAttribute(coins.attributes.position as THREE.BufferAttribute, i); v.toArray(pos, (FAISC * PAR_F + k * 4 + i) * 3); }
  });
  return g;
}
const vF = new THREE.Vector3(), vF1 = new THREE.Vector3(), vF2 = new THREE.Vector3(), vFb = new THREE.Vector3(), vFs = new THREE.Vector3(), ROT_SCENE = new THREE.Matrix4().extractRotation(SCENE_M);
function poserScene(g: THREE.BufferGeometry, debut: number, t: number): void {
  const pos = g.attributes.position.array as Float32Array, col = g.attributes.color.array as Float32Array;
  const temps = t * BEAT, frappe = Math.max(0, 1 - (temps % 1) * 2.2);   // éclat sur chaque temps
  for (let f = 0; f < FAISC; f++) {
    const z = (f - (FAISC - 1) / 2) * 1.05, az = Math.sin(t * 0.37 + f * 1.3) * 0.55 + (f - 2) * 0.12, el = 1.05 + 0.3 * Math.sin(t * 0.29 + f * 2.1);
    vF.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).applyMatrix4(ROT_SCENE).normalize();
    vFb.set(SCENE_L / 2 - 0.3, 1.6, z).applyMatrix4(SCENE_M);
    vF1.crossVectors(vF, HAUT).normalize(); vF2.crossVectors(vF, vF1).normalize();
    const L = 70, vif = 0.55 + 0.45 * frappe, tg = f % 2 ? 0.8 : 0.93, tb = f % 2 ? 0.5 : 0.78;   // blanc chaud, un sur deux plus ambre
    for (let q = 0; q < 2; q++) {
      vFs.copy(q ? vF2 : vF1);
      for (let r = 0; r < 2; r++) {
        const larg = r ? 2.2 : 0.3, a = r ? 0 : 0.22 * vif;
        for (let e = 0; e < 3; e++) {
          const i = debut + f * PAR_F + q * 6 + r * 3 + e;
          vP.copy(vFb).addScaledVector(vF, r * L).addScaledVector(vFs, (e - 1) * larg / 2);
          pos[i * 3] = vP.x; pos[i * 3 + 1] = vP.y; pos[i * 3 + 2] = vP.z;
          col[i * 4] = 1; col[i * 4 + 1] = tg; col[i * 4 + 2] = tb; col[i * 4 + 3] = e === 1 ? a : 0;
        }
      }
    }
  }
  // plastron : les cases s'allument en vague, plus fort sur le temps
  for (let k = 0; k < CASES; k++) {   // B234 : boucles simples, aucune allocation par image
    const c = PLASTRON[k].c, onde = 0.5 + 0.5 * Math.sin(temps * Math.PI - k * 0.9), a = Math.min(1, 0.2 + 0.55 * onde + 0.5 * frappe * ((k + Math.floor(temps)) % 2));
    for (let i = 0; i < 4; i++) { const o = (debut + FAISC * PAR_F + k * 4 + i) * 4; col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2]; col[o + 3] = a; }
  }
  g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
}
// Public de la scène-son : ses corps sont ceux de la foule du concert (public-nuit.ts, T443), qui note où sont les mains à chaque image ;
// ses bâtons lumineux sont dans le maillage du feu (sceneGeo).
const vB1 = new THREE.Vector3(), vBd = new THREE.Vector3(), vBl = new THREE.Vector3(), vBp = new THREE.Vector3();
/** Bâtons (maillage du feu `g`, à partir de `debut`) : deux rubans croisés de 0,32 m au bout de la main, qui pulsent au tempo ; éteints si la main ne tient rien. */
function poserBatons(g: THREE.BufferGeometry, debut: number, t: number): void {
  const frappe = Math.max(0, 1 - ((t * BEAT) % 1) * 2.2), pos = g.attributes.position.array as Float32Array, col = g.attributes.color.array as Float32Array, M = PUBLIC.mains;
  for (let b = 0; b < BATONS; b++) {   // B234 : boucles simples, aucune allocation par image
    const o = debut + DEB_BAT + b * 8, c = NEONS[(b * 7 + (b >> 1)) % NEONS.length], a = PUBLIC.tient[b] ? 0.55 + 0.45 * frappe : 0;
    vB1.set(M[b * 6], M[b * 6 + 1], M[b * 6 + 2]); vBd.set(M[b * 6 + 3], M[b * 6 + 4], M[b * 6 + 5]);
    vBl.crossVectors(vBd, AX).normalize().multiplyScalar(0.024); vBp.crossVectors(vBd, vBl).normalize().multiplyScalar(0.024);
    for (let q = 0; q < 2; q++) { const w = q ? vBp : vBl;
      for (let i = 0; i < 4; i++) {
        const v = (o + q * 4 + i) * 3, w4 = (o + q * 4 + i) * 4; vP.copy(vB1).addScaledVector(vBd, i < 2 ? -0.03 : 0.3).addScaledVector(w, i % 2 ? 1 : -1);
        pos[v] = vP.x; pos[v + 1] = vP.y; pos[v + 2] = vP.z; col[w4] = c[0]; col[w4 + 1] = c[1]; col[w4 + 2] = c[2]; col[w4 + 3] = a;
      }
    }
  }
  g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
}

// --- Allumeurs de réverbères (shared/festival.ts, ALLUMEURS) : longs manteaux bleu nuit, ceinture ambre, bonnet sombre ; une
// palanche de six lanternes sur les épaules, le meneur une perche dont la flamme allume les lampes. Corps ajoutés au maillage des
// bras (comme les danseurs), sommets posés à chaque image dans le repère de la pieuvre ; lanternes en petits rubans croisés dans le
// maillage du feu. Aucun appel de dessin, aucun programme ni texture de plus.
const LANT = 6, PORTEES = ALLUMEURS.n * LANT + 1, NA = PORTEES * 8;   // lanternes portées (+ la flamme de la perche) ; sommets
const LANT_Z = [-1.05, -0.75, -0.45, 0.45, 0.75, 1.05];
let tAllum = -1;
/** Retient l'heure de la première nuit : la procession part de là (une seule fois ; basculer jour et nuit ne la relance pas). */
export function departAllumeurs(t: number): void { if (tAllum < 0) tAllum = t; }
/** Secondes depuis le départ de la procession (0 avant la première nuit). */
export const tempsAllumeurs = (t: number) => tAllum < 0 ? 0 : t - tAllum;
function allumeurGeo(k: number): THREE.BufferGeometry {
  const meneur = k === 0, BLEU = [0x1f2f5a, 0x24345e, 0x1c2a50][k % 3], peau = [0x8a6a52, 0x5a3e2e, 0x9c7c64, 0x6e4e3a][k % 4];
  const parts: Part[] = [[new THREE.CylinderGeometry(0.06, 0.055, 0.5, 5).translate(0, 0.25, -0.1), 0x1c1c22], [new THREE.CylinderGeometry(0.06, 0.055, 0.5, 5).translate(0, 0.25, 0.1), 0x1c1c22],
    [new THREE.CylinderGeometry(0.21, 0.33, 1.0, 6).translate(0, 0.98, 0), BLEU], [new THREE.CapsuleGeometry(0.17, 0.3, 1, 6).scale(0.85, 1, 1.1).translate(0, 1.4, 0), BLEU],
    [new THREE.CylinderGeometry(0.225, 0.225, 0.09, 6, 1, true).translate(0, 1.18, 0), 0xd08a2a], [new THREE.SphereGeometry(0.115, 6, 4).translate(0.02, 1.76, 0), peau],
    [new THREE.CylinderGeometry(0.1, 0.12, 0.1, 6).translate(0, 1.87, 0), 0x18181e]];
  if (meneur) parts.push([new THREE.CylinderGeometry(0.02, 0.025, 2.9, 4).translate(0, 1.45, 0).rotateZ(-0.55).translate(0.25, 1.15, 0.22), 0x5a4a2a]);
  else {
    parts.push([new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5).rotateX(Math.PI / 2).translate(0, 1.58, 0), 0x6a5434]);
    for (const z of LANT_Z) parts.push([box(0.12, 0.17, 0.12, 0, 1.33, z), 0x5a4a2a], [box(0.01, 0.12, 0.01, 0, 1.48, z), 0x3a3a3a]);
    for (const s of [-1, 1]) parts.push([new THREE.CylinderGeometry(0.045, 0.04, 0.42, 4).translate(0, -0.21, 0).rotateX(s * 2.6).translate(0, 1.5, s * 0.2), BLEU]);   // mains sur la palanche
  }
  return colored(parts);
}
/** Lanternes portées, repère de l'allumeur : la flamme de la perche (meneur), ou les six lanternes de la palanche. */
const LUEUR_PERCHE = new THREE.Vector3(1.6, 3.55, 0.22);
let DEB_ALLUM = 0, N_ALLUM: number[] = [], BASE_ALLUM = new Float32Array(0), NOR_ALLUM = new Float32Array(0);
function ajouterAllumeurs(tg: THREE.BufferGeometry): THREE.BufferGeometry {
  const gs = Array.from({ length: ALLUMEURS.n }, (_, k) => allumeurGeo(k)), n0 = tg.attributes.position.count; DEB_ALLUM = n0; N_ALLUM = gs.map(g => g.attributes.position.count);
  const na = N_ALLUM.reduce((a, b) => a + b, 0), n = n0 + na, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  pos.set(tg.attributes.position.array as Float32Array); nor.set(tg.attributes.normal.array as Float32Array); col.set(tg.attributes.color.array as Float32Array);
  BASE_ALLUM = new Float32Array(na * 3); NOR_ALLUM = new Float32Array(na * 3);
  let o = 0; for (const g of gs) { BASE_ALLUM.set(g.attributes.position.array as Float32Array, o); NOR_ALLUM.set(g.attributes.normal.array as Float32Array, o); col.set(g.attributes.color.array as Float32Array, n0 * 3 + o); o += g.attributes.position.count * 3; }
  const idx = Array.from(tg.index!.array); for (let i = n0; i < n; i++) idx.push(i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
  return g;
}
function allumGeo(): THREE.BufferGeometry {
  const idx: number[] = [];
  for (let k = 0; k < PORTEES * 2; k++) { const o = k * 4; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o, o + 2, o + 1, o + 2, o + 3, o + 1); }
  return vide(NA, 4, idx);
}
const PA = { x: 0, y: 0, h: 0 }, mA = new THREE.Matrix4(), mA2 = new THREE.Matrix4(), nA = new THREE.Matrix3(), vA = new THREE.Vector3(), vA2 = new THREE.Vector3();
/** Pose la procession : corps (maillage des bras `tg`) et lanternes (maillage du feu `g` à partir de `debut`) ; `tr` : secondes depuis le départ. */
function poserAllumeurs(tg: THREE.BufferGeometry, g: THREE.BufferGeometry, debut: number, tr: number, t: number): void {
  const dp = tg.attributes.position.array as Float32Array, dn = tg.attributes.normal.array as Float32Array, pos = g.attributes.position.array as Float32Array, col = g.attributes.color.array as Float32Array;
  let o = DEB_ALLUM * 3, b = 0, q = 0;
  for (let k = 0; k < ALLUMEURS.n; k++) {
    const s = abscisseAllumeur(k, tr), p = surRoute(s, PA), pas = s * 2.2 + k, bob = 0.03 * Math.abs(Math.sin(pas));
    mA.makeRotationY(p.h + 0.04 * Math.sin(pas * 0.5)).setPosition(p.x, groundAt(p.x, p.y) + bob, -p.y); mA2.multiplyMatrices(REPERE_INV, mA); nA.getNormalMatrix(mA2);
    for (let i = 0; i < N_ALLUM[k] * 3; i += 3) {
      vA.set(BASE_ALLUM[b + i], BASE_ALLUM[b + i + 1], BASE_ALLUM[b + i + 2]).applyMatrix4(mA2); dp[o + i] = vA.x; dp[o + i + 1] = vA.y; dp[o + i + 2] = vA.z;
      vA.set(NOR_ALLUM[b + i], NOR_ALLUM[b + i + 1], NOR_ALLUM[b + i + 2]).applyMatrix3(nA).normalize(); dn[o + i] = vA.x; dn[o + i + 1] = vA.y; dn[o + i + 2] = vA.z;
    }
    o += N_ALLUM[k] * 3; b += N_ALLUM[k] * 3;
    // lanternes : deux rubans croisés de 0,16 m, flamme qui tremble
    const nl = k === 0 ? 1 : LANT;
    for (let j = 0; j < nl; j++, q++) {
      if (k === 0) vA2.copy(LUEUR_PERCHE); else vA2.set(0, 1.33, LANT_Z[j]);
      vA2.applyMatrix4(mA); const a = 0.75 + 0.25 * Math.sin(t * 13 + q * 2.7), w = k === 0 ? 0.07 : 0.09, hh = k === 0 ? 0.11 : 0.1;
      for (let c = 0; c < 2; c++) for (let i = 0; i < 4; i++) {
        const v = (debut + q * 8 + c * 4 + i) * 3, w4 = (debut + q * 8 + c * 4 + i) * 4, e = (i % 2 ? 1 : -1) * w, h2 = (i < 2 ? -1 : 1) * hh;
        pos[v] = vA2.x + (c ? e : 0); pos[v + 1] = vA2.y + h2; pos[v + 2] = vA2.z + (c ? 0 : e);
        col[w4] = 1; col[w4 + 1] = 0.62; col[w4 + 2] = 0.22; col[w4 + 3] = a;
      }
    }
  }
  tg.attributes.position.needsUpdate = true; (tg.attributes.normal as THREE.BufferAttribute).needsUpdate = true; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
}

// --- Père Noël en traîneau (nuit) : quatre rennes au galop dans le ciel, qui dérapent en tournant autour du grand sapin, au-dessus
// du toit du manège (19,5 m) et loin des chaises (9,3 m). Le traîneau pointe vers l'intérieur du virage (angle de dérive qui
// respire), penché dans la courbe ; derrière, une traînée d'étincelles rejetée vers l'extérieur comme la neige d'un dérapage.
// Corps dans le maillage des bras (comme les allumeurs), lanternes et étincelles dans celui du feu : rien à dessiner de plus.
// Dans le ciel : au sol il roulerait sur la foule d'ambiance, et lui réserver un anneau déplacerait ses places (B232).
const TRAI = { r: 15, z: 21, w: 0.6, rennes: [[3.4, -0.55], [3.4, 0.55], [5.6, -0.55], [5.6, 0.55]] as const }, TRAINE = 40, NT = (2 + TRAINE) * 8;
const ROUGE_N = 0xb3141f, BLANC_N = 0xeeeeea, OR_N = 0xd9a530, BRUN = 0x6b4a2e;
function traineauGeo(): THREE.BufferGeometry {
  const p: Part[] = [];
  for (const z of [-0.55, 0.55]) {
    p.push([box(2.6, 0.06, 0.07, -0.1, 0, z), OR_N], [new THREE.TorusGeometry(0.32, 0.035, 4, 8, Math.PI).rotateZ(-Math.PI / 2).translate(1.2, 0.32, z), OR_N]);
    for (const x of [-0.8, 0.6]) p.push([cyl(0.03, 0.03, 0.35, 4, x, 0.18, z), OR_N]);
  }
  p.push([box(2.0, 0.6, 1.15, -0.1, 0.6, 0), ROUGE_N], [box(0.3, 1.1, 1.2, -1.0, 0.95, 0), ROUGE_N], [box(0.35, 0.5, 1.15, 0.95, 0.75, 0), ROUGE_N],
    [box(2.05, 0.06, 1.2, -0.1, 0.93, 0), OR_N], [box(0.32, 0.06, 1.25, -1.0, 1.52, 0), OR_N]);
  // le Père Noël, assis, rênes en main ; la hotte derrière lui
  p.push([box(0.6, 0.25, 0.5, -0.25, 1.05, 0), ROUGE_N], [new THREE.CapsuleGeometry(0.3, 0.35, 1, 7).translate(-0.55, 1.45, 0), ROUGE_N],
    [new THREE.CylinderGeometry(0.31, 0.31, 0.08, 7, 1, true).translate(-0.55, 1.3, 0), 0x16161a], [new THREE.CylinderGeometry(0.31, 0.31, 0.06, 7, 1, true).translate(-0.55, 1.62, 0), BLANC_N],
    [new THREE.SphereGeometry(0.15, 7, 5).translate(-0.48, 1.97, 0), 0xe0a888], [new THREE.SphereGeometry(0.16, 6, 4).scale(0.8, 1.1, 1).translate(-0.38, 1.85, 0), BLANC_N],
    [new THREE.ConeGeometry(0.16, 0.42, 7).rotateZ(0.5).translate(-0.6, 2.22, 0), ROUGE_N], [new THREE.TorusGeometry(0.15, 0.04, 4, 8).rotateX(Math.PI / 2).translate(-0.5, 2.06, 0), BLANC_N],
    [new THREE.SphereGeometry(0.07, 5, 4).translate(-0.8, 2.36, 0), BLANC_N],
    [new THREE.SphereGeometry(0.42, 7, 5).scale(1, 1.1, 1).translate(-1.35, 1.35, 0.1), 0x3e6b3a]);
  for (const s of [-1, 1]) p.push([new THREE.CylinderGeometry(0.07, 0.06, 0.55, 5).translate(0, -0.27, 0).rotateZ(1.2).translate(-0.5, 1.6, s * 0.28), ROUGE_N]);
  return colored(p);
}
function renneGeo(k: number): THREE.BufferGeometry {
  const c = [BRUN, 0x5e3f26, 0x74502f, 0x664428][k], p: Part[] = [[new THREE.CapsuleGeometry(0.26, 0.85, 1, 7).rotateZ(Math.PI / 2).translate(0, 1.0, 0), c],
    [new THREE.CylinderGeometry(0.1, 0.15, 0.6, 5).rotateZ(-0.7).translate(0.62, 1.32, 0), c], [new THREE.CapsuleGeometry(0.1, 0.22, 1, 6).rotateZ(Math.PI / 2 - 0.3).translate(0.9, 1.6, 0), c],
    [new THREE.SphereGeometry(0.06, 5, 3).translate(1.07, 1.53, 0), 0x2a1a10], [new THREE.SphereGeometry(0.08, 5, 4).translate(-0.62, 1.12, 0), BLANC_N],
    [new THREE.TorusGeometry(0.17, 0.035, 4, 8).rotateY(Math.PI / 2).rotateZ(-0.7).translate(0.5, 1.22, 0), ROUGE_N]];
  // bois : deux tiges et deux andouillers de chaque côté
  for (const s of [-1, 1]) p.push([new THREE.CylinderGeometry(0.015, 0.025, 0.42, 4).translate(0, 0.21, 0).rotateX(s * 0.45).rotateZ(0.25).translate(0.82, 1.7, s * 0.06), 0xb89868],
    [new THREE.CylinderGeometry(0.012, 0.018, 0.2, 4).translate(0, 0.1, 0).rotateZ(-0.6).rotateX(s * 0.3).translate(0.86, 1.86, s * 0.14), 0xb89868]);
  // au galop dans le vide : antérieurs tendus vers l'avant, postérieurs vers l'arrière
  for (const s of [-1, 1]) p.push([new THREE.CylinderGeometry(0.05, 0.035, 0.75, 4).translate(0, -0.37, 0).rotateZ(-1.0).translate(0.4, 0.92, s * 0.13), c],
    [new THREE.CylinderGeometry(0.06, 0.035, 0.75, 4).translate(0, -0.37, 0).rotateZ(1.05).translate(-0.4, 0.92, s * 0.13), c]);
  return colored(p);
}
let DEB_TR = 0, N_TR: number[] = [], BASE_TR = new Float32Array(0), NOR_TR = new Float32Array(0);
function ajouterTraineau(tg: THREE.BufferGeometry): THREE.BufferGeometry {
  const gs = [traineauGeo(), renneGeo(0), renneGeo(1), renneGeo(2), renneGeo(3)], n0 = tg.attributes.position.count; DEB_TR = n0; N_TR = gs.map(g => g.attributes.position.count);
  const na = N_TR.reduce((a, b) => a + b, 0), n = n0 + na, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  pos.set(tg.attributes.position.array as Float32Array); nor.set(tg.attributes.normal.array as Float32Array); col.set(tg.attributes.color.array as Float32Array);
  BASE_TR = new Float32Array(na * 3); NOR_TR = new Float32Array(na * 3);
  let o = 0; for (const g of gs) { BASE_TR.set(g.attributes.position.array as Float32Array, o); NOR_TR.set(g.attributes.normal.array as Float32Array, o); col.set(g.attributes.color.array as Float32Array, n0 * 3 + o); o += g.attributes.position.count * 3; }
  const idx = Array.from(tg.index!.array); for (let i = n0; i < n; i++) idx.push(i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
  return g;
}
function traiGeo(): THREE.BufferGeometry {
  const idx: number[] = [];
  for (let k = 0; k < (2 + TRAINE) * 2; k++) { const o = k * 4; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o, o + 2, o + 1, o + 2, o + 3, o + 1); }
  return vide(NT, 4, idx);
}
const mT = new THREE.Matrix4(), mT2 = new THREE.Matrix4(), mR = new THREE.Matrix4(), nT = new THREE.Matrix3(), LANT_TR = [new THREE.Vector3(1.25, 1.15, -0.62), new THREE.Vector3(1.25, 1.15, 0.62)];
/** Écrit les sommets du morceau k (0 : traîneau, 1 à 4 : rennes) avec la matrice mT, dans le repère de la pieuvre. */
function poserMorceauTr(dp: Float32Array, dn: Float32Array, k: number, o: number, b: number): void {
  mT2.multiplyMatrices(REPERE_INV, mT); nT.getNormalMatrix(mT2);
  for (let i = 0; i < N_TR[k] * 3; i += 3) {
    vA.set(BASE_TR[b + i], BASE_TR[b + i + 1], BASE_TR[b + i + 2]).applyMatrix4(mT2); dp[o + i] = vA.x; dp[o + i + 1] = vA.y; dp[o + i + 2] = vA.z;
    vA.set(NOR_TR[b + i], NOR_TR[b + i + 1], NOR_TR[b + i + 2]).applyMatrix3(nT).normalize(); dn[o + i] = vA.x; dn[o + i + 1] = vA.y; dn[o + i + 2] = vA.z;
  }
}
/** Une étincelle (deux rubans croisés, huit sommets à partir de v0) au point vA2, de demi-largeur w, couleur (r, v, b), opacité a. */
function etincelle(pos: Float32Array, col: Float32Array, v0: number, w: number, r: number, v: number, bl: number, a: number): void {
  for (let c = 0; c < 2; c++) for (let i = 0; i < 4; i++) {
    const n = v0 + c * 4 + i, e = (i % 2 ? 1 : -1) * w, h2 = (i < 2 ? -1 : 1) * w;
    pos[n * 3] = vA2.x + (c ? e : 0); pos[n * 3 + 1] = vA2.y + h2; pos[n * 3 + 2] = vA2.z + (c ? 0 : e);
    col[n * 4] = r; col[n * 4 + 1] = v; col[n * 4 + 2] = bl; col[n * 4 + 3] = a;
  }
}
/** Pose le traîneau, les rennes (maillage des bras `tg`), les lanternes et la traînée (maillage du feu `g`, à partir de `debut`). */
function poserTraineau(tg: THREE.BufferGeometry, g: THREE.BufferGeometry, debut: number, t: number): void {
  const dp = tg.attributes.position.array as Float32Array, dn = tg.attributes.normal.array as Float32Array, pos = g.attributes.position.array as Float32Array, col = g.attributes.color.array as Float32Array;
  const sol = groundAt(0, 0), th = t * TRAI.w, derive = 0.45 + 0.15 * Math.sin(t * 1.3), haut = sol + TRAI.z + 0.8 * Math.sin(t * 0.7), R = TRAI.r;
  // traîneau : sur le cercle, nez vers l'intérieur du virage (dérive), penché dans la courbe
  mT.makeRotationY(th + Math.PI / 2 + derive).setPosition(Math.cos(th) * R, haut, -Math.sin(th) * R); mT.multiply(mR.makeRotationX(-0.28 - 0.1 * Math.sin(t * 1.3)));
  poserMorceauTr(dp, dn, 0, DEB_TR * 3, 0);
  let o = (DEB_TR + N_TR[0]) * 3, b = N_TR[0] * 3;
  for (let k = 0; k < 4; k++) {
    const r0 = TRAI.rennes[k], a = th + r0[0] / R, rr = R + r0[1], bond = 0.18 * Math.sin(t * 7 + k * 1.7);
    mT.makeRotationY(a + Math.PI / 2 + 0.05 * Math.sin(t * 3 + k)).setPosition(Math.cos(a) * rr, haut + 0.25 + bond, -Math.sin(a) * rr); mT.multiply(mR.makeRotationZ(0.12 * Math.sin(t * 7 + k * 1.7)));
    poserMorceauTr(dp, dn, k + 1, o, b); o += N_TR[k + 1] * 3; b += N_TR[k + 1] * 3;
  }
  // lanternes à l'avant du traîneau
  mT.makeRotationY(th + Math.PI / 2 + derive).setPosition(Math.cos(th) * R, haut, -Math.sin(th) * R); mT.multiply(mR.makeRotationX(-0.28 - 0.1 * Math.sin(t * 1.3)));
  for (let j = 0; j < 2; j++) { vA2.copy(LANT_TR[j]).applyMatrix4(mT); etincelle(pos, col, debut + j * 8, 0.12, 1, 0.7, 0.3, 0.85 + 0.15 * Math.sin(t * 11 + j)); }
  // traînée : derrière le traîneau, rejetée vers l'extérieur du virage, de la neige blanche à la poussière d'or
  for (let j = 1; j <= TRAINE; j++) {
    const u = j / TRAINE, a = th - j * 0.03, rr = R + (0.4 + 4 * u * u) * (0.6 + derive), h = (j * 0.618034) % 1, jit = Math.sin(j * 12.9898 + t * 3) * 0.35;
    vA2.set(Math.cos(a) * (rr + jit), haut + 0.3 - 1.6 * u + jit, -Math.sin(a) * (rr + jit));
    const blanc = 1 - u, sc = 0.6 + 0.4 * Math.sin(t * 9 + j * 2.3);
    etincelle(pos, col, debut + (1 + j) * 8, 0.09 + 0.1 * h, 1, 0.82 + 0.18 * blanc, 0.45 + 0.55 * blanc, (1 - u) * sc);
  }
}

// --- Tunnel de demi-anneaux lumineux, aux couleurs de l'arc-en-ciel ; on passe dessous ---
const ARC = [0xff3b30, 0xff9500, 0xffd60a, 0x34c759, 0x2fe4ff, 0x5856d6, 0xc644fc];
function arches(): { corps: Part[]; lum: Lum[] } {
  const corps: Part[] = [], lum: Lum[] = [];
  for (let i = 0; i < ARCHES.n; i++) {
    const u = (i - (ARCHES.n - 1) / 2) * ARCHES.pas;
    corps.push([new THREE.TorusGeometry(ARCHES.r, 0.13, 6, 28, Math.PI).rotateY(Math.PI / 2).translate(u, 0.2, 0), 0x2c2c34]);
    for (const s of [-1, 1]) corps.push([box(0.5, 0.2, 0.5, u, 0.1, s * ARCHES.r), 0x2c2c34]);
    lum.push([new THREE.TorusGeometry(ARCHES.r - 0.12, 0.06, 4, 28, Math.PI).rotateY(Math.PI / 2).translate(u, 0.2, 0), ARC[i % ARC.length], 1]);
  }
  return { corps, lum };
}

// --- Draft Punkash (duo inventé) : cabine contre la clôture du chantier, et panneaux lumineux qui l'annoncent ---
// Texte en points lumineux (police 5 × 7) : chaque suite de points allumés d'une rangée est un seul trait, dans les lumières fixes
// (aucune texture, aucun appel de dessin). Face au +u de la pièce ; la colonne avance vers -z (la droite de qui regarde la face).
const POLICE: Record<string, string> = {
  A: '01110100011000111111100011000110001', C: '01111100001000010000100001000001111', D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', H: '10001100011000111111100011000110001',
  K: '10001100101010011000101001001010001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110',
  T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', 'Û': '00100010100000010001100011000101110',
  '1': '00100011000010000100001000010001110', '9': '01110100011000101111000010000101110', ' ': '00000000000000000000000000000000000',
};
/** Lignes de texte centrées en (y, z) sur le plan u = `u` ; `pas` : écart entre deux points (m). */
function texte(lignes: [string, number][], u: number, y: number, z: number, pas: number): Lum[] {
  const out: Lum[] = [], haut = lignes.length * 9 * pas;
  lignes.forEach(([mot, c], l) => {
    const traits: THREE.BufferGeometry[] = [], large = mot.length * 6 * pas, y0 = y + haut / 2 - l * 9 * pas;
    [...mot].forEach((ch, i) => {
      const g = POLICE[ch] ?? POLICE[' '];
      for (let r = 0; r < 7; r++) for (let q = 0; q < 5;) {
        if (g[r * 5 + q] !== '1') { q++; continue; }
        let f = q; while (f < 5 && g[r * 5 + f] === '1') f++;
        const n = f - q, cz = z + large / 2 - (i * 6 + q + n / 2) * pas;
        traits.push(new THREE.PlaneGeometry(n * pas - pas * 0.2, pas * 0.8).rotateY(Math.PI / 2).translate(u, y0 - r * pas, cz)); q = f;
      }
    });
    out.push([mergeGeometries(traits)!, c, 1]);
  });
  return out;
}
const ANNONCE: [string, number][] = [['DRAFT PUNKASH', 0xff3fd2], ['TRASH FENCE', 0x2fe4ff], ['19 AOÛT', 0xffd60a]];
/** Bannière accrochée au fût d'un candélabre (le fût à l'origine) : deux bras, le panneau sur le côté, de 3,0 à 4,1 m. Lisible des deux
 *  côtés (T430, B666 : son dos était un rectangle noir sur le ciel) : le même texte, tourné d'un demi-tour. */
function panneau(): { corps: Part[]; lum: Lum[] } {
  const corps: Part[] = [[box(0.08, 1.1, 2.15, 0, 3.55, 1.3), 0x121216], [box(0.06, 0.06, 2.3, 0, 4.15, 1.2), 0x3a3a42], [box(0.06, 0.06, 2.3, 0, 2.95, 1.2), 0x3a3a42]];
  const dos = texte(ANNONCE, 0.045, 3.55, -1.3, 0.026); for (const [g] of dos) g.rotateY(Math.PI);
  return { corps, lum: [...texte(ANNONCE, 0.045, 3.55, 1.3, 0.026), ...dos] };
}
/** Grand sapin à la place de l'obélisque : douze étages de branches (tours à profil tombant, pointes en dents), tronc, guirlandes de
 *  lampes au bord de chaque étage et en spirale, étoile en haut, lueur au sol. Le pied des marches est à 1 m (repère de la pièce). */
const SAPIN_BAS = 2.0, SAPIN_HAUT = 29.5, SAPIN_R = 4.4, ETAGES_S = 12;
/** Rayon des pointes du sapin à la hauteur y (enveloppe). */
const enveloppe = (y: number) => SAPIN_R * Math.pow(Math.max(0, 1 - (y - SAPIN_BAS) / (SAPIN_HAUT - SAPIN_BAS)), 0.95) + 0.25;
function sapinNuit(): { corps: Part[]; lum: Lum[] } {
  const corps: Part[] = [[cyl(0.35, 0.9, 6, 8, 0, 4, 0), 0x3a2818], [cyl(0.15, 0.45, SAPIN_HAUT - 6, 6, 0, (SAPIN_HAUT + 6) / 2, 0), 0x2e2014]];
  const lum: Lum[] = [], SEG = 14, VERTS = [0x0f4a2c, 0x14573a, 0x0d4026];
  for (let e = 0; e < ETAGES_S; e++) {
    const t = e / (ETAGES_S - 1), y = SAPIN_BAS + (SAPIN_HAUT - 2.6 - SAPIN_BAS) * Math.pow(t, 0.93), r = enveloppe(y), h = 1.2 + 2.6 * (1 - t);
    // profil d'un étage : du tronc, en haut, jusqu'aux pointes qui retombent, puis le dessous qui remonte vers le tronc
    const prof = [new THREE.Vector2(0.05, y + h), new THREE.Vector2(r * 0.55, y + h * 0.45), new THREE.Vector2(r, y - 0.1), new THREE.Vector2(r * 0.97, y - 0.35), new THREE.Vector2(0.05, y + h * 0.15)].reverse();   // de bas en haut : faces vers l'extérieur
    const g = new THREE.LatheGeometry(prof, SEG, e * 0.7), p = g.attributes.position;
    for (let i = 1; i < SEG; i += 2) for (const j of [1, 2]) { const k = i * prof.length + j; p.setXYZ(k, p.getX(k) * 0.8, p.getY(k) + 0.22, p.getZ(k) * 0.8); }   // dents : une branche sur deux plus courte
    g.computeVertexNormals(); corps.push([g, VERTS[e % 3]]);
    // lampes au bord de l'étage, tournées vers l'extérieur
    const n = Math.max(10, Math.round(r * 2 * Math.PI / 0.6));
    for (let b = 0; b < n; b++) {
      const a = (b + 0.5 * (e % 2)) / n * Math.PI * 2, rb = r * (b % 2 ? 0.93 : 1.02), yb = y - 0.18 + (b % 2 ? 0.2 : 0);
      lum.push([new THREE.PlaneGeometry(0.26, 0.26).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * rb, yb, -Math.sin(a) * rb), AMPOULES[(b * 7 + e * 3) % AMPOULES.length], 1]);
    }
  }
  // quatre guirlandes dorées en spirale, posées sur l'enveloppe
  for (let s = 0; s < 4; s++) {
    const N = 60, pts: number[] = [];
    for (let i = 0; i <= N; i++) { const t = i / N, y = SAPIN_BAS + 0.5 + (SAPIN_HAUT - 4 - SAPIN_BAS) * t, a = s * Math.PI / 2 + t * 5 * Math.PI * 2, r = enveloppe(y) * 0.9; pts.push(Math.cos(a) * r, y, -Math.sin(a) * r); }
    const pos: number[] = [];
    for (let i = 0; i < N; i++) { const o = i * 3, q = o + 3; pos.push(pts[o], pts[o + 1] - 0.08, pts[o + 2], pts[q], pts[q + 1] - 0.08, pts[q + 2], pts[q], pts[q + 1] + 0.08, pts[q + 2], pts[o], pts[o + 1] - 0.08, pts[o + 2], pts[q], pts[q + 1] + 0.08, pts[q + 2], pts[o], pts[o + 1] + 0.08, pts[o + 2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // dos à dos : visible de l'extérieur quel que soit le sens des triangles
    const d = g.clone(), dp = d.attributes.position.array as Float32Array; for (let k = 0; k < dp.length; k += 9) for (let c = 0; c < 3; c++) { const x = dp[k + 3 + c]; dp[k + 3 + c] = dp[k + 6 + c]; dp[k + 6 + c] = x; }
    g.computeVertexNormals(); d.computeVertexNormals();
    lum.push([g, 0xffc45a, 0.55], [d, 0xffc45a, 0.55]);
  }
  // étoile à cinq branches, quatre plans croisés dans les deux sens, et son halo
  const etoile = new THREE.Shape(); for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI * 2 + Math.PI / 2, q = k % 2 ? 0.55 : 1.4; if (k) etoile.lineTo(Math.cos(a) * q, Math.sin(a) * q); else etoile.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  for (let k = 0; k < 4; k++) for (const f of [0, Math.PI]) lum.push([new THREE.ShapeGeometry(etoile).rotateY(k * Math.PI / 4 + f).translate(0, SAPIN_HAUT + 2.2, 0), 0xffe08a, 1]);
  lum.push([new THREE.IcosahedronGeometry(2.2, 0).translate(0, SAPIN_HAUT + 2.2, 0), 0xffc45a, 0.18], [sol(8), 0xffb45a, 0.35, 8]);
  return { corps, lum };
}
const AMPOULES = [0xfff1c8, 0xff3b30, 0xffd23a, 0x3a8bff, 0x3aff7a, 0xff5ad2, 0xfff1c8, 0xffa030];
/** Cabine : plancher, mur de LED au fond, table du duo (nom en points sur sa face), deux enceintes, le duo, lueur au sol. */
function cabineDJ(): { corps: Part[]; lum: Lum[] } {
  const N = 0x1e1e24, corps: Part[] = [[box(3.6, 0.6, 4.4, 0, 0.3, 0), 0x2a2a30], [box(0.25, 3.6, 4.4, -1.68, 2.4, 0), N], [box(0.2, 0.2, 4.6, -1.5, 4.25, 0), 0x4a4a52],
    [box(0.8, 1.0, 2.8, 0.75, 1.1, 0), N]];
  for (const s of [-1, 1]) corps.push([box(0.9, 1.9, 0.9, -0.9, 1.55, s * 1.75), 0x26262c], [cyl(0.05, 0.05, 3.7, 5, -1.5, 2.4, s * 2.2), 0x4a4a52]);
  // le duo : vestes sombres, casques sur les oreilles, mains sur les platines
  const lum: Lum[] = [[sol(4), 0xff3fd2, 0.22, 4], ...texte([['DRAFT PUNKASH', 0xff3fd2]], 1.16, 1.15, 0, 0.032)];
  for (const s of [-1, 1]) {
    const v = s * 0.7, veste = s < 0 ? 0x2a2a38 : 0x38262e, peau = s < 0 ? 0x8a6a52 : 0x5a3e2e;
    for (const j of [-1, 1]) corps.push([cyl(0.07, 0.06, 0.85, 5, 0, 1.02, v + j * 0.1), 0x18181e]);
    corps.push([new THREE.CapsuleGeometry(0.17, 0.4, 1, 6).scale(0.8, 1, 1.1).translate(0, 1.78, v), veste], [new THREE.SphereGeometry(0.12, 6, 4).translate(0.02, 2.24, v), peau],
      [new THREE.TorusGeometry(0.13, 0.025, 4, 8, Math.PI).translate(0, 2.27, v), 0x101014]);
    for (const j of [-1, 1]) corps.push([new THREE.CylinderGeometry(0.045, 0.04, 0.55, 4).translate(0, -0.27, 0).rotateZ(0.9).translate(0, 1.98, v + j * 0.2), veste]);
    lum.push([box(0.02, 0.5, 0.04, 0.14, 1.78, v + 0.12), s < 0 ? 0x2fe4ff : 0xff3fd2, 0.9]);   // bande lumineuse de la veste
  }
  // mur de LED : damier chaud et froid ; anneaux des enceintes ; bande sous la table
  for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) lum.push([new THREE.PlaneGeometry(0.62, 0.72).rotateY(Math.PI / 2).translate(-1.54, 1.15 + r * 0.8, -1.8 + q * 0.72), [0xff3fd2, 0x2fe4ff, 0x9b5cff, 0xffd60a][(r + q) % 4], 0.45]);
  for (const s of [-1, 1]) for (const y of [1.0, 1.95]) lum.push([new THREE.TorusGeometry(0.28, 0.03, 4, 16).rotateY(Math.PI / 2).translate(-0.44, y, s * 1.75), 0xffb347, 0.9]);
  lum.push([box(0.04, 0.05, 2.8, 1.16, 0.64, 0), 0x2fe4ff, 1]);
  // B561 : dos du mur de LED, un bloc noir vu de l'ouest : cadre de tubes et barres d'égaliseur, plans tournés vers l'arrière
  const dos = (h: number, l: number, y: number, z: number, c: number, a: number) => { lum.push([new THREE.PlaneGeometry(l, h).rotateY(-Math.PI / 2).translate(-1.83, y, z), c, a]); };
  for (const y of [0.72, 4.08]) dos(0.06, 4.3, y, 0, 0xff3fd2, 0.9);
  for (const s of [-1, 1]) dos(3.3, 0.06, 2.4, s * 2.12, 0x2fe4ff, 0.9);
  [0.9, 1.7, 1.2, 2.5, 2.1, 1.4, 1.9, 0.7].forEach((h, k) => dos(h, 0.3, 1 + h / 2, (k - 3.5) * 0.48, [0xff3fd2, 0x9b5cff, 0x2fe4ff][k % 3], 0.4));
  return { corps, lum };
}

// --- Fleurs géantes : tige, feuilles, pétales lumineux translucides, cœur ---
function fleur(i: number, s: number): { corps: Part[]; lum: Lum[] } {
  const H = 4.6 * s, teinte = [0xff5ec4, 0x8f6bff, 0x2fe4ff][i % 3];
  const corps: Part[] = [[cyl(0.12 * s, 0.2 * s, H, 8, 0, H / 2, 0), 0x2f5a2c], [new THREE.SphereGeometry(0.42 * s, 10, 8).translate(0, H + 0.1, 0), 0xf2c94c]];
  for (const k of [0, 1]) corps.push([new THREE.SphereGeometry(0.9 * s, 8, 4).scale(1, 0.12, 0.42).translate(0.8 * s, 0, 0).rotateZ(0.5).rotateY(k * Math.PI + 0.7).translate(0, H * (0.35 + k * 0.2), 0), 0x3b7a35]);
  const lum: Lum[] = [[sol(3 * s), teinte, 0.22, 3 * s], [new THREE.SphereGeometry(0.55 * s, 10, 8).translate(0, H + 0.1, 0), 0xfff2dc, 0.35]];
  for (let k = 0; k < 8; k++) lum.push([new THREE.SphereGeometry(1, 8, 4).scale(1.3 * s, 0.16 * s, 0.55 * s).translate(1.2 * s, 0, 0).rotateZ(0.35).rotateY(k / 8 * Math.PI * 2).translate(0, H, 0), teinte, 0.55]);
  return { corps, lum };
}

// --- Manège de chaises volantes sur son mât, planté au sommet de la fontaine sud (repère du manège, tourne autour de l'axe vertical) ---
function manege(): { corps: Part[]; lum: Lum[] } {
  const { mat, pied, z, bras, chaine, angle, n, toit } = MANEGE, ch = chaises(), corps: Part[] = [], lum: Lum[] = [];
  const TOILE = [0xc8362f, 0xf2e6cf], SIEGES = [0xffd60a, 0x2fe4ff, 0xff5ec4, 0x34c759];
  corps.push([cyl(mat, mat * 1.3, toit - 0.8 - pied, 12, 0, (toit - 0.8 + pied) / 2, 0), 0xc9a14a]);                    // mât doré, de la pomme au faîte
  corps.push([cyl(1.55, 1.55, 0.8, 16, 0, z, 0), 0xc9a14a], [cyl(1.4, 1.4, 0.5, 16, 0, toit - 1.2, 0), 0xc9a14a]);   // collier, et celui de la toile
  for (let k = 0; k < 16; k++) corps.push([new THREE.CylinderGeometry(1.3, 6.4, 2.2, 1, 1, true, k / 16 * Math.PI * 2, Math.PI * 2 / 16).translate(0, toit, 0), TOILE[k % 2]]);
  corps.push([new THREE.TorusGeometry(6.4, 0.1, 4, 48).rotateX(Math.PI / 2).translate(0, toit - 1.1, 0), 0xc9a14a]);
  for (let i = 0; i < n; i++) {
    const phi = i / n * Math.PI * 2, R = (g: THREE.BufferGeometry) => g.rotateY(-phi);
    corps.push([R(box(bras - 1.4, 0.12, 0.12, (bras + 1.4) / 2, z, 0)), 0x6b6f76]);
    corps.push([R(box(0.035, chaine, 0.035).rotateZ(angle).translate(bras + Math.sin(angle) * chaine / 2, z - Math.cos(angle) * chaine / 2, 0)), 0x9aa0a8]);
    corps.push([R(box(0.55, 0.08, 0.5).rotateZ(angle).translate(ch.r, ch.z - 0.1, 0)), SIEGES[i % SIEGES.length]]);
    corps.push([R(box(0.07, 0.55, 0.5).rotateZ(angle).translate(ch.r - 0.28 * Math.cos(angle), ch.z + 0.2, 0)), SIEGES[i % SIEGES.length]]);
    for (const f of [0.45, 0.75, 1]) lum.push([R(new THREE.OctahedronGeometry(0.11).translate(1.4 + (bras - 1.4) * f, z - 0.12, 0)), 0xffe2a8, 1]);
  }
  for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; lum.push([new THREE.OctahedronGeometry(0.14).translate(Math.cos(a) * 6.45, toit - 1.25, Math.sin(a) * 6.45), k % 2 ? 0xffe2a8 : 0xff5ec4, 1]); }
  return { corps, lum };
}

/** Ce que la nuit garde du festival : objets à montrer ou cacher, et l'animation (avant chaque rendu de nuit). */
export interface Festival { objets: THREE.Object3D[]; /** T390 : où les lasers de la nuit s'écrivent (`debut` : premier sommet). */ lasers: { geo: THREE.BufferGeometry; debut: number }; maj(t: number, cam?: THREE.Vector3): void }
/** Au-delà, la pieuvre n'est plus qu'une silhouette : tentacules et flammes ne sont plus recalculés. */
const PRES = 140;
// --- Vélos lumineux : roues, cadre et costume de LED, en traits tournés vers la caméra (comme les lasers), recalculés à chaque image dans le
// maillage du feu. T443 : les traits ont une largeur en travers (deux bras, deux jambes, guidon, épaules, bandeau du casque) et suivent un corps
// sombre et plein (tronc, tête, membres) écrit dans le maillage des bras : de face ou de dos, le cycliste reste une personne ; avant, tout était
// dans le plan du vélo et s'y défaisait en planches. Repère du vélo : u vers l'avant, y vers le haut, w vers la gauche.
const SEG_VELO = 44, ROUE = 0.34, PLAT = 0.17;
/** Les vélos suivent les flammes dans le même maillage (un seul appel de dessin pour tout ce qui bouge en lumière). */
const NF = O_HALO + HALO; let O_ARTIFICE = 0, O_SCENE = 0, O_ALLUM = 0, O_TRAI = 0, O_VELOS = 0;   // flammes, lumières et feu des éléphants, feu d'artifice, scène, vélos
function velosGeo(): THREE.BufferGeometry {
  const n = VELOS.length * SEG_VELO * 4, idx: number[] = [];
  for (let k = 0; k < VELOS.length * SEG_VELO; k++) { const o = k * 4; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }   // T432 : une face, chaque trait est posé tourné vers la caméra
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const col = new Float32Array(n * 4), c = new THREE.Color();
  VELOS.forEach((v, b) => { for (let k = 0; k < SEG_VELO; k++) { c.setHex(k < 28 ? v.roues : v.tenue); for (let e = 0; e < 4; e++) col.set([c.r, c.g, c.b, k < 20 ? 0.95 : 0.85], ((b * SEG_VELO + k) * 4 + e) * 4); } });
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
// traits du vélo dans son repère (u, y, w aux deux bouts, puis de combien il s'avance vers la caméra pour passer devant le corps), dans l'ordre des
// couleurs : 20 pour les roues, 8 pour le cadre et le guidon, 16 pour le cycliste
const traits = new Float32Array(SEG_VELO * 7);
let nTrait = 0;
function trait(u0: number, y0: number, w0: number, u1: number, y1: number, w1: number, r = 0): void { const o = nTrait++ * 7; traits[o] = u0; traits[o + 1] = y0; traits[o + 2] = w0; traits[o + 3] = u1; traits[o + 4] = y1; traits[o + 5] = w1; traits[o + 6] = r; }
// corps du cycliste : tronc (3 couronnes de 6), tête (2 couronnes de 6 et 2 pointes), six membres (2 couronnes de 5)
const CYC_N = 18 + 14 + 6 * 10, CYC_I = (24 + 24 + 6 * 10) * 3;
let O_CYCLISTES = 0;
function cyclistesGeo(): THREE.BufferGeometry {
  const idx: number[] = [], anneaux = (o: number, s: number, n: number) => { for (let r = 0; r < n - 1; r++) for (let k = 0; k < s; k++) { const a = o + r * s + k, b = o + r * s + (k + 1) % s; idx.push(a, b, a + s, a + s, b, b + s); } };
  for (let v = 0; v < VELOS.length; v++) { const o = v * CYC_N; anneaux(o, 6, 3); const t = o + 18; anneaux(t, 6, 2); for (let k = 0; k < 6; k++) idx.push(t + 12, t + (k + 1) % 6, t + k, t + 13, t + 6 + k, t + 6 + (k + 1) % 6); for (let m = 0; m < 6; m++) anneaux(o + 32 + m * 10, 5, 2); }
  const g = vide(VELOS.length * CYC_N, 3, idx), col = g.attributes.color.array as Float32Array, c = new THREE.Color(), d = new THREE.Color();
  // costume sombre, teinté de ses LED ; casque un peu plus clair en haut
  VELOS.forEach((v, b) => { d.setHex(v.tenue); for (let i = 0; i < CYC_N; i++) { c.setHex(i > 17 && i < 32 ? 0x5a5a68 : 0x3c3c4e).lerp(d, 0.12).toArray(col, (b * CYC_N + i) * 3); } });
  return g;
}
const mC = new THREE.Matrix4();
let cPos: Float32Array = new Float32Array(0), cNor: Float32Array = cPos, cO = 0;
/** Une couronne de `s` sommets autour de (u, y, w) : rayon `r` dans le plan du vélo le long de (eu, ey), `l` en travers. */
function couronne(s: number, u: number, y: number, w: number, eu: number, ey: number, r: number, l: number): void {
  const e = mC.elements;
  for (let k = 0; k < s; k++, cO += 3) {
    const a = k / s * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), X = u + eu * r * c, Y = y + ey * r * c, Z = -(w + l * d), nx = eu * c, ny = ey * c, nz = -d;
    cPos[cO] = e[0] * X + e[4] * Y + e[8] * Z + e[12]; cPos[cO + 1] = e[1] * X + e[5] * Y + e[9] * Z + e[13]; cPos[cO + 2] = e[2] * X + e[6] * Y + e[10] * Z + e[14];
    cNor[cO] = e[0] * nx + e[4] * ny + e[8] * nz; cNor[cO + 1] = e[1] * nx + e[5] * ny + e[9] * nz; cNor[cO + 2] = e[2] * nx + e[6] * ny + e[10] * nz;
  }
}
/** Genou, pied et main d'un côté (u, y, w), et les attaches fixes : lus par `membre` dans un tableau, car passés un à un V8 mettrait chaque nombre en boîte. */
const HANCHE = 0, EPAULE = 3, MAIN = 6, GENOU = 9, PIED = 12, os = Float64Array.from([-0.12, 1.02, 0.09, 0.12, 1.47, 0.19, 0.36, 1.12, 0.24, 0, 0, 0.13, 0, 0, 0.12]);
/** Un membre du côté c (±1) et son trait lumineux : du point `a` (rayon r0) au point `b` (rayon r1) de `os`. */
function membre(a: number, b: number, c: number, r0: number, r1: number): void {
  const u0 = os[a], y0 = os[a + 1], w0 = os[a + 2] * c, u1 = os[b], y1 = os[b + 1], w1 = os[b + 2] * c, du = u1 - u0, dy = y1 - y0, l = Math.sqrt(du * du + dy * dy) || 1; couronne(5, u0, y0, w0, -dy / l, du / l, r0, r0); couronne(5, u1, y1, w1, -dy / l, du / l, r1, r1);
  trait(u0, y0, w0, u1, y1, w1, r0 + 0.015);
}
function dessinVelo(a: number): void {
  nTrait = 0;
  for (let c = 0; c < 2; c++) for (let i = 0; i < 10; i++) { const cu = c ? 0.52 : -0.52; const a0 = i / 10 * Math.PI * 2 + a, a1 = a0 + Math.PI / 5; trait(cu + Math.cos(a0) * ROUE, ROUE + Math.sin(a0) * ROUE, 0, cu + Math.cos(a1) * ROUE, ROUE + Math.sin(a1) * ROUE, 0); }
  trait(-0.52, ROUE, 0, -0.16, 0.92, 0); trait(-0.52, ROUE, 0, 0, 0.36, 0); trait(0, 0.36, 0, -0.16, 0.92, 0); trait(-0.16, 0.92, 0, 0.4, 0.95, 0); trait(0, 0.36, 0, 0.4, 0.95, 0); trait(0.4, 0.95, 0, 0.52, ROUE, 0); trait(0.4, 0.95, 0, 0.37, 1.1, 0); trait(0.37, 1.1, -0.27, 0.37, 1.1, 0.27);
  // tronc penché vers le guidon, tête
  { const eu = -0.87, ey = 0.5; couronne(6, -0.15, 0.97, 0, eu, ey, 0.115, 0.16); couronne(6, 0.07, 1.36, 0, eu, ey, 0.125, 0.205); couronne(6, 0.17, 1.56, 0, eu, ey, 0.055, 0.07);
    couronne(6, 0.2, 1.67, 0, -1, 0, 0.095, 0.08); couronne(6, 0.19, 1.77, 0, -1, 0, 0.115, 0.095); couronne(1, 0.21, 1.59, 0, 0, -1, 0, 0); couronne(1, 0.18, 1.85, 0, 0, 1, 0, 0); }
  trait(-0.15, 1.0, 0, 0.12, 1.5, 0, 0.16); trait(0.11, 1.46, -0.2, 0.11, 1.46, 0.2, 0.1); trait(0.11, 1.46, -0.2, -0.13, 1.02, -0.13, 0.1); trait(0.11, 1.46, 0.2, -0.13, 1.02, 0.13, 0.1);
  for (let i = 0; i < 6; i++) { const a0 = i / 6 * Math.PI * 2, a1 = a0 + Math.PI / 3; trait(0.19 + Math.cos(a0) * 0.13, 1.74, Math.sin(a0) * 0.112, 0.19 + Math.cos(a1) * 0.13, 1.74, Math.sin(a1) * 0.112); }
  // jambes (genou par la règle des deux segments de 0,48 m) et bras
  for (let j = 0; j < 2; j++) {
    const c = j * 2 - 1, ph = j * Math.PI, pu = Math.cos(-a * 1.6 + ph) * PLAT, py = 0.36 + Math.sin(-a * 1.6 + ph) * PLAT, du = pu + 0.12, dy = py - 1.02, d = Math.sqrt(du * du + dy * dy), m = Math.min(0.48, d / 2);
    const h = Math.sqrt(Math.max(0, 0.48 * 0.48 - m * m)), ku = -0.12 + du / 2 - dy / d * h, ky = 1.02 + dy / 2 + du / d * h;
    os[GENOU] = ku; os[GENOU + 1] = ky; os[PIED] = pu; os[PIED + 1] = py; membre(HANCHE, GENOU, c, 0.092, 0.062); membre(GENOU, PIED, c, 0.062, 0.042); membre(EPAULE, MAIN, c, 0.052, 0.036);
  }
}
/** Pose tous les vélos à l'instant t (sans `Math.hypot` : le V8 de Node 22 y crée un tableau à chaque appel) : corps dans `tg` (repère de la pieuvre),
 *  traits de `g` tournés vers `cam` (repère du monde rendu), plus fins de près (ils se lisent comme des fils) et jamais sous un pixel au loin. */
function poserVelos(tg: THREE.BufferGeometry, g: THREE.BufferGeometry, t: number, cam: THREE.Vector3): void {
  const pos = g.attributes.position.array as Float32Array; cPos = tg.attributes.position.array as Float32Array; cNor = tg.attributes.normal.array as Float32Array; cO = O_CYCLISTES * 3;
  for (let b = 0; b < VELOS.length; b++) {
    const v = VELOS[b], p = posVelo(v, t, PV), ch = Math.cos(p.h), sh = Math.sin(p.h), y0 = groundAt(p.x, p.y), ex = cam.x - p.x, ey = cam.y - y0 - 1, ez = cam.z + p.y, ed = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
    mC.makeRotationY(p.h).setPosition(p.x, y0, -p.y).premultiply(REPERE_INV);
    dessinVelo(abscisseVelo(v, t) / ROUE % (Math.PI * 2));
    const demi = Math.min(0.05, 0.017 + ed * 0.0013);
    for (let k = 0; k < SEG_VELO; k++) {
      const q = k * 7, u0 = traits[q], w0 = traits[q + 2], u1 = traits[q + 3], w1 = traits[q + 5], r = traits[q + 6] / ed, rx = ex * r, ry = ey * r, rz = ez * r;
      const ax = p.x + ch * u0 - sh * w0 + rx, ay = y0 + traits[q + 1] + ry, az = -(p.y + sh * u0 + ch * w0) + rz, bx = p.x + ch * u1 - sh * w1 + rx, by = y0 + traits[q + 4] + ry, bz = -(p.y + sh * u1 + ch * w1) + rz;
      const dx = bx - ax, dy = by - ay, dz = bz - az, cx = cam.x - ax, cy = cam.y - ay, cz = cam.z - az;
      let sx = dy * cz - dz * cy, sy = dz * cx - dx * cz, sz = dx * cy - dy * cx; const l = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1, w = (k < 20 ? 1.25 : 1) * demi / l;
      sx *= w; sy *= w; sz *= w;
      const o = O_VELOS * 3 + (b * SEG_VELO + k) * 12;
      pos[o] = ax - sx; pos[o + 1] = ay - sy; pos[o + 2] = az - sz; pos[o + 3] = ax + sx; pos[o + 4] = ay + sy; pos[o + 5] = az + sz;
      pos[o + 6] = bx - sx; pos[o + 7] = by - sy; pos[o + 8] = bz - sz; pos[o + 9] = bx + sx; pos[o + 10] = by + sy; pos[o + 11] = bz + sz;
    }
  }
  g.attributes.position.needsUpdate = true; tg.attributes.position.needsUpdate = true; tg.attributes.normal.needsUpdate = true;
}
/** Géométrie vide de n sommets, écrite à chaque image. */
function vide(n: number, canaux: number, idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * canaux), canaux)); g.setIndex(idx);
  return g;
}
const O_CORPS = TENT * ANN * COTES, REPERE_INV = REPERE.clone().invert();   // les corps des éléphants suivent les bras de la pieuvre dans leur maillage
const CAM_DEFAUT = new THREE.Vector3(0, 60, 0);

// vcSmooth n'est préchauffé qu'en instances (mobilier) : un maillage simple lui ferait lier un programme de plus au passage.
// Les corps sont donc des maillages instanciés à un seul exemplaire (matrice identité), qui reprennent ce programme-là.
/** `vcSmooth` sans le bruit de la playa, pour les corps réécrits à chaque image ; même clé, donc même programme. */
export const vcVif = aoSol(new THREE.MeshLambertMaterial({ vertexColors: true }), undefined, SANS_BRUIT);
const seul = (g: THREE.BufferGeometry, mat: THREE.Material = vcSmooth) => { const m = new THREE.InstancedMesh(g, mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); return m; };
const matLum = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });

// T432 : ces deux maillages font le tour de la place. Leurs pièces (un bras, un éléphant, un trio, un allumeur, un jet, une fusée) sont testées une par une
// contre l'image ; ce qui est éteint (fusées au repos, éléphant qui ne crache pas) ne part pas. Rayons vérifiés sur la durée par `t432.test.ts`.
/** Pièces du maillage des bras, dans l'ordre de ses indices ; le sommet suivi est au milieu de la pièce. */
function piecesBras(): Mobile[] {
  const l: Mobile[] = [], bras = (ANN - 1) * COTES * 6, e = elephantsMorceaux();
  for (let k = 0; k < TENT; k++) l.push({ n: bras, sommet: (k * ANN + (ANN >> 1)) * COTES, rayon: 10 });
  ELEPHANTS.forEach((b, k) => l.push({ n: e.corps, sommet: O_CORPS + k * e.sommets, rayon: 8 * b.taille }));
  for (let k = 0; k < VELOS.length; k++) l.push({ n: CYC_I, sommet: O_CYCLISTES + k * CYC_N, rayon: 1.8 });
  let o = DEB_ALLUM; for (const n of N_ALLUM) { l.push({ n, sommet: o, rayon: 3.8 }); o += n; }
  o = DEB_TR; N_TR.forEach((n, k) => { l.push({ n, sommet: o, rayon: k ? 3 : 4.5 }); o += n; });   // traîneau, puis les quatre rennes
  return l;
}
/** Pièces du maillage des feux : `bouts` sont ses morceaux, dans l'ordre ; `sol` : hauteur du sol sous le manège. */
function piecesFeux(bouts: readonly THREE.BufferGeometry[], sol: number, cube: readonly Mobile[]): Mobile[] {
  const l: Mobile[] = [], e = elephantsMorceaux(), nb = (k: number) => bouts[k].index!.count, jet = RUB * (RANGS - 1) * 24, c = new THREE.Vector3();
  for (let j = 0; j < JETS; j++) l.push({ n: jet, sommet: j * PAR + 1, rayon: 16 });
  l.push({ n: SOL_SEG * 3, sommet: JETS * PAR, rayon: 20 });
  for (let j = 0; j < JETS; j++) l.push({ n: HALO_S * 3, sommet: O_HALO + j * (1 + HALO_S), rayon: 16 });   // halos, dans l'ordre de flammesGeo
  ELEPHANTS.forEach((b, k) => { const o = NF + k * e.lumSommets; l.push({ n: e.lum, sommet: o, rayon: 8 * b.taille }, { n: e.feu, sommet: o, rayon: 22 * b.taille, alpha: o + e.feuSommet }); });
  for (let k = 0; k < FUSEES_MAX; k++) l.push({ n: nb(2) / FUSEES_MAX, rayon: Infinity, alpha: O_ARTIFICE + k * (ARTIFICE_N / FUSEES_MAX) + 2 });
  c.setFromMatrixPosition(SCENE_M); l.push({ n: nb(3), centre: [c.x, c.y, c.z], rayon: 60 });
  for (let q = 0; q < PORTEES; q++) l.push({ n: nb(4) / PORTEES, sommet: O_ALLUM + q * 8, rayon: 0.6 });
  l.push({ n: nb(5), sommet: O_TRAI, rayon: 30 });   // lanternes et traînée du traîneau (la traînée s'étire derrière lui sur l'arc)
  for (let b = 0; b < VELOS.length; b++) l.push({ n: nb(6) / VELOS.length, sommet: O_VELOS + b * SEG_VELO * 4, rayon: 2.8 });
  const m = bouts[7]; m.computeBoundingBox(); const R = m.boundingBox!; l.push({ n: nb(7), centre: [MANEGE.x, (R.min.y + R.max.y) / 2, -MANEGE.y], rayon: Math.sqrt(Math.max(R.max.x, -R.min.x) ** 2 + Math.max(R.max.z, -R.min.z) ** 2) + (R.max.y - R.min.y) / 2 });
  if (bouts[8]) l.push({ n: nb(8), rayon: Infinity });
  l.push(...cube);
  return l;
}

/** Construction par petits morceaux (un `yield` entre deux pièces) ; renvoie le festival complet, rien n'est ajouté à la scène. */
/** Drones du dragon : écrits au bout du nuage de points des lanternes (`geo`, à partir du point `debut`). La matière des
 *  lanternes teinte tout de sa couleur chaude × 1,6 : on la compense pour garder les couleurs du dragon. */
function poserDrones(geo: THREE.BufferGeometry, debut: number, t: number, etat: { allume: boolean }): void {
  const pa = geo.attributes.position as THREE.BufferAttribute, ca = geo.attributes.color as THREE.BufferAttribute;
  const pos = pa.array as Float32Array, col = ca.array as Float32Array, o = debut * 3, n = DRONES * 3;
  if (!drones(t, tmpPos, tmpCol)) {
    if (!etat.allume) return;
    col.fill(0, o, o + n); etat.allume = false;
  } else {
    for (let i = 0; i < n; i += 3) {
      const x = tmpPos[i], y = tmpPos[i + 1], z = tmpPos[i + 2];
      pos[o + i] = x; pos[o + i + 1] = z; pos[o + i + 2] = -y;   // repère du monde rendu
      col[o + i] = tmpCol[i] * COMP[0]; col[o + i + 1] = tmpCol[i + 1] * COMP[1]; col[o + i + 2] = tmpCol[i + 2] * COMP[2];
    }
    pa.needsUpdate = true; etat.allume = true;
  }
  // B234 : pas de plage de mise à jour (Three.js en recrée l'objet et son tableau à chaque image) ; le nuage entier part au
  // processeur graphique, soit les lanternes en plus des 2 400 drones
  ca.needsUpdate = true;
}
const tmpPos = new Float32Array(DRONES * 3), tmpCol = new Float32Array(DRONES * 3), COMP = [1, 1, 1];

export function* construireFestival(lanternesGeo?: THREE.BufferGeometry, debutDrones = 0, teinteLanternes?: THREE.Color, lasers?: THREE.BufferGeometry, cube?: CubeNuit): Generator<void, Festival> {
  if (teinteLanternes) for (let k = 0; k < 3; k++) COMP[k] = 0.55 / [teinteLanternes.r, teinteLanternes.g, teinteLanternes.b][k];
  const corps: THREE.BufferGeometry[] = [], lum: THREE.BufferGeometry[] = [];
  // quatre ou cinq morceaux par pièce (formes, couleurs, reflets du métal, corps posé, lumières) : le premier passage est à froid, chaque morceau reste court
  type Faire = () => { corps: Part[]; lum: Lum[]; metal?: true };
  const pieces: [{ x: number; y: number; h: number }, Faire][] = [
    [PIEUVRE, pieuvre], [SONO, sono], [ROBOT, robot], [ARCHES, arches], ...FLEUR.map((p: Piece, i) => [p, () => fleur(i, FLEURS[i][2])] as [Piece, Faire]),
    [CABINE_DJ, cabineDJ], ...PANNEAUX.map(p => [p, panneau] as [Piece, Faire]), [SAPIN_NUIT, sapinNuit]];
  for (const [p, faire] of pieces) {
    const f = faire(); yield;
    const geo = colored(f.corps); yield;
    if (f.metal) for (let d = 0; d < geo.attributes.position.count; d += METAL_PAS) { metal(geo, aoPieuvre, d, d + METAL_PAS); yield; }   // reflets et ombres cuits, par morceaux
    corps.push(poser(eclaire(geo, f.metal ? METAL_ECLAT : ECLAT), p)); yield;
    lum.push(poser(lumieres(f.lum), p)); yield;
  }
  // T390 : le cube n'a pas d'appel de dessin à lui : son corps, immobile et de même matière, est avec les sculptures ; sa lumière avec les feux
  const [cubeCorps, cubeLum] = cube?.objets.map(o => (o as THREE.Mesh).geometry) ?? []; if (cube) corps.push(cubeCorps);
  const fixes = seul(mergeGeometries(corps)!); fixes.name = 'festival-corps'; fenetrer(fixes); yield;
  const lumMat = matLum(), lumieresFixes = new THREE.Mesh(mergeGeometries(lum)!, lumMat); lumieresFixes.name = 'festival-lumieres'; fenetrer(lumieresFixes); yield;
  // pieuvre : tentacules et flammes, dans le repère de la pieuvre
  const N_ELEPHANTS = elephantsN(); O_ARTIFICE = NF + N_ELEPHANTS.lum; O_SCENE = O_ARTIFICE + ARTIFICE_N; O_ALLUM = O_SCENE + NS; O_TRAI = O_ALLUM + NA; O_VELOS = O_TRAI + NT; yield;
  const bi = elephantsIdx(); yield;
  // bras, corps des éléphants et des cyclistes, puis allumeurs, puis le traîneau du Père Noël et ses rennes (géométries dynamiques)
  O_CYCLISTES = O_CORPS + N_ELEPHANTS.corps; const tg = ajouterTraineau(ajouterAllumeurs(mergeGeometries([tentaculesGeo(), vide(N_ELEPHANTS.corps, 3, bi.corps), cyclistesGeo()])!)); yield;
  poserTentacules(tg, 0, 0); yield;
  const tentacules = seul(tg, vcVif); tentacules.name = 'festival-tentacules'; tentacules.frustumCulled = false; tentacules.matrixAutoUpdate = false; tentacules.matrix.copy(REPERE); fenetrerMobiles(tentacules, piecesBras());
  // T390 : les lumières du manège (elles tournent avec lui) et les lasers de la nuit sont au bout de ce maillage
  const m = manege(), g0 = groundAt(MANEGE.x, MANEGE.y), manegeLum = mergeVertices(lumieres(m.lum)).translate(0, g0, 0), manegePos = manegeLum.attributes.position.array; yield;
  // feu de la pieuvre, éléphants, feu d'artifice, scène (faisceaux, plastron, bâtons) et vélos lumineux : un seul maillage, réécrit à chaque image
  const bouts = [flammesGeo(), vide(N_ELEPHANTS.lum, 4, bi.lum), vide(ARTIFICE_N, 4, artificeIdx()), sceneGeo(), allumGeo(), traiGeo(), velosGeo(), manegeLum]; if (cube) bouts.push(lasers!, cubeLum); const faces = cube ? parFaces(cubeLum) : [];
  const fg = mergeGeometries(bouts)!, fpos = fg.attributes.position as THREE.BufferAttribute, fcol = fg.attributes.color as THREE.BufferAttribute, debut = (k: number) => bouts.slice(0, k).reduce((n, g) => n + g.attributes.position.count, 0);
  fpos.setUsage(THREE.DynamicDrawUsage); fcol.setUsage(THREE.DynamicDrawUsage);
  poserFlammes(fg, 0, CAM_DEFAUT); poserVelos(tg, fg, 0, CAM_DEFAUT); poserElephants(tg, O_CORPS, REPERE_INV, fg, NF, 0); poserScene(fg, O_SCENE, 0); poserBatons(fg, O_SCENE, 0); poserAllumeurs(tg, fg, O_ALLUM, 0, 0); poserTraineau(tg, fg, O_TRAI, 0);
  const feux = new THREE.Mesh(fg, matLum()); feux.name = 'festival-feux'; feux.frustumCulled = false;
  feux.renderOrder = 2;   // T390 : le rang de la lumière du cube, qu'il porte aussi : après l'eau des bassins, qui couvrirait ce qui brille devant elle
  fenetrerMobiles(feux, piecesFeux(bouts, g0, faces)); yield;
  // manège : un groupe posé sur la fontaine sud, qui tourne
  const ride = new THREE.Group(); ride.name = 'festival-manege'; ride.position.set(MANEGE.x, g0, -MANEGE.y); yield;
  const rc = seul(eclaire(colored(m.corps), 0.8)); rc.name = 'festival-manege-corps'; yield;
  ride.add(rc);
  yield;
  const oManege = debut(7) * 3, oCube = debut(9), fp = fpos.array, mobiles = { start: 0, count: oCube * 3 };   // des positions, tout bouge sauf le cube : lui ne repart pas à chaque image
  const tourner = (a: number) => { const c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < manegePos.length; k += 3) { const x = manegePos[k], z = manegePos[k + 2]; fp[oManege + k] = MANEGE.x + x * c + z * s; fp[oManege + k + 2] = -MANEGE.y + z * c - x * s; } };
  tourner(0);
  let feu = 0; const drEtAT = { allume: false };
  return {
    objets: [fixes, lumieresFixes, tentacules, feux, ride], lasers: { geo: fg, debut: debut(8) },
    maj(t, cam) {
      lumMat.opacity = 0.82 + 0.18 * Math.sin(t * 3.1);   // les lumières respirent
      ride.rotation.y = t * MANEGE.vitesse; tourner(ride.rotation.y);
      if (cube) { cube.maj(t); fcol.array.set(cubeLum.attributes.color.array, oCube * 4); fpos.updateRanges[0] = mobiles; }
      poserVelos(tg, fg, t, cam ?? CAM_DEFAUT); poserElephants(tg, O_CORPS, REPERE_INV, fg, NF, t);
      poserArtifice(fg.attributes.position.array as Float32Array, fg.attributes.color.array as Float32Array, O_ARTIFICE, t, cam ?? CAM_DEFAUT);
      poserScene(fg, O_SCENE, t); poserBatons(fg, O_SCENE, t); poserAllumeurs(tg, fg, O_ALLUM, tempsAllumeurs(t), t); poserTraineau(tg, fg, O_TRAI, t);
      if (lanternesGeo) poserDrones(lanternesGeo, debutDrones, t, drEtAT);
      if (cam && (cam.x - PIEUVRE.x) ** 2 + (cam.z + PIEUVRE.y) ** 2 > PRES * PRES) return;   // de loin, feu et bras restent tels quels
      poserTentacules(tg, t, feu); feu = poserFlammes(fg, t, cam ?? CAM_DEFAUT);   // le feu de l'image d'avant éclaire les bras
    },
  };
}
