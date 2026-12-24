// Nuit du passage secret (T64c) : voitures d'art et sculptures lumineuses du festival, manège de chaises volantes sur l'obélisque.
// Pièces originales (shared/festival.ts : emplacements, emprises, mouvements). Construites avec la nuit (decor/nuit.ts), au premier
// passage, par petits morceaux ; jamais dans la scène de jour.
// Aucun programme nouveau : les corps sont en couleurs de sommets sur `vcSmooth`, en instances comme le mobilier, les lumières sur la matière
// additive de la lueur de la porte (decor/cabines.ts), avec une normale par sommet comme elle.
// Appels de dessin, de nuit : 6 (corps fixes, lumières fixes, tentacules, feu de la pieuvre et vélos, manège : corps et lumières).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt } from '@shared/world';
import { ARCHES, chaises, flamme, flammeBouche, FLEUR, FLEURS, MANEGE, ondule, PIEUVRE, abscisseVelo, posVelo, ROBOT, SONO, VELOS, type Piece } from '@shared/festival';
import { colored, vcSmooth, type Part } from './outils';
import { biseau, moulure } from './volumes';
import { drones, DRONES } from '@shared/drones';
import { teinteFeu } from './feu';
import { elephantsIdx, elephantsN, poserElephants } from './elephants';
import { ARTIFICE_N, artificeIdx, poserArtifice } from './artifice';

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
/** Caractère de chaque jet : longueur, cadence de la turbulence, teinte. */
const CARAC = Array.from({ length: TENT + 1 }, (_, j) => ({ L: 0.88 + 0.24 * ((j * 0.618) % 1), fr: 0.8 + 0.45 * ((j * 0.414 + 0.3) % 1), dt: ((j * 0.732 + 0.1) % 1) * 2 - 1 }));
function flammesGeo(): THREE.BufferGeometry {
  const n = JETS * PAR + 1 + SOL_SEG, idx: number[] = [];
  for (let j = 0; j < JETS; j++) for (let q = 0; q < RUB; q++) for (let r = 0; r < RANGS - 1; r++) for (let e = 0; e < 2; e++) {
    const o = j * PAR + q * RANGS * 3 + r * 3 + e, a = o, b = o + 1, c = o + 3, d = o + 4;   // bande gauche (e = 0) ou droite (e = 1)
    idx.push(a, b, c, c, b, d, a, c, b, c, d, b);   // deux faces (même matière que la lueur : face avant seulement)
  }
  const c = JETS * PAR; for (let s = 0; s < SOL_SEG; s++) idx.push(c, c + 1 + s, c + 1 + (s + 1) % SOL_SEG);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
const REPERE = new THREE.Matrix4().makeRotationY(PIEUVRE.h).setPosition(PIEUVRE.x, groundAt(PIEUVRE.x, PIEUVRE.y), -PIEUVRE.y);
const vD = new THREE.Vector3(), vS = new THREE.Vector3(), vS1 = new THREE.Vector3(), vS2 = new THREE.Vector3(), vP = new THREE.Vector3(), AX = new THREE.Vector3(1, 0, 0);
function poserFlammes(g: THREE.BufferGeometry, t: number): number {
  const pos = g.attributes.position.array as Float32Array, col = g.attributes.color.array as Float32Array;
  let somme = 0;
  for (let j = 0; j < JETS; j++) {
    const bouche = j === TENT, f = bouche ? flammeBouche(t) : flamme(j, t); somme += f;
    if (bouche) { bouts[j].copy(BOUCHE); vD.copy(BOUCHE_SENS); } else vD.copy(sens[j]).multiplyScalar(0.2).addScaledVector(HAUT, 0.8).normalize();
    vS1.crossVectors(vD, AX).normalize(); vS2.crossVectors(vD, vS1).normalize();
    const C = CARAC[j], tj = t * C.fr;
    const vac = 1 + 0.12 * Math.sin(tj * 17 + j * 2.3) + 0.08 * Math.sin(tj * 29 + j * 5.1), L = (bouche ? 8 * f : 1.6 + 9.5 * f) * vac * C.L, W = bouche ? 0.4 + 3.2 * f : 1.0 + 4.2 * f;   // la bouche n'a pas de veilleuse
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
  for (let i = 0; i < NF; i++) vP.fromArray(pos, i * 3).applyMatrix4(REPERE).toArray(pos, i * 3);   // repère de la pieuvre → monde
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
  const ACIER = 0x9aa3ad, SOMBRE = 0x3c4148, ROUGE = 0xb23a2e, lumMains: THREE.Vector3[] = [];
  corps.push([box(1.6, 1.2, 2.2, 0, 1.85, 0), SOMBRE], [box(1.9, 2.4, 2.6, 0, 3.6, 0), ACIER], [box(1.5, 0.7, 2.0, 0, 5.15, 0), ROUGE]);   // bassin, torse, épaules
  corps.push([box(1.3, 1.1, 1.3, 0.05, 6.15, 0), ACIER], [cyl(0.03, 0.03, 0.9, 5, 0, 7.15, 0.35), SOMBRE], [new THREE.SphereGeometry(0.11, 8, 6).translate(0, 7.62, 0.35), ROUGE]);   // tête, antenne
  for (const s of [-1, 1]) {
    corps.push([new THREE.SphereGeometry(0.55, 12, 8).translate(0, 5.1, s * 1.45), SOMBRE]);
    // bras levés en V : de l'épaule, le bras monte en s'écartant (0,45 rad), l'avant-bras presque droit (0,15 rad)
    const a1 = 0.45, a2 = 0.15, S = new THREE.Vector3(0, 5.1, s * 1.45), d1 = new THREE.Vector3(0, Math.cos(a1), s * Math.sin(a1)), d2 = new THREE.Vector3(0, Math.cos(a2), s * Math.sin(a2));
    const E = S.clone().addScaledVector(d1, 1.8), M1 = S.clone().addScaledVector(d1, 0.9), M2 = E.clone().addScaledVector(d2, 0.8), Mn = E.clone().addScaledVector(d2, 1.75);
    corps.push([new THREE.BoxGeometry(0.5, 1.8, 0.5).rotateX(s * a1).translate(M1.x, M1.y, M1.z), ACIER], [new THREE.BoxGeometry(0.45, 1.6, 0.45).rotateX(s * a2).translate(M2.x, M2.y, M2.z), ACIER]);
    corps.push([new THREE.SphereGeometry(0.42, 10, 8).translate(Mn.x, Mn.y, Mn.z), SOMBRE]);
    lumMains.push(Mn);
  }
  lum.push([box(0.05, 0.28, 1.0, 0.71, 6.25, 0), 0x2fe4ff, 1]);   // visière
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) lum.push([box(0.04, 0.28, 0.42, 0.97, 3.2 + i * 0.45, -0.5 + j * 0.5), (i + j) % 2 ? 0xff3a3a : 0x39ff6a, 1]);   // plastron
  for (const m of lumMains) lum.push([new THREE.SphereGeometry(0.2, 8, 6).translate(m.x + 0.38, m.y, m.z), 0xfff2dc, 1]);   // paumes éclairées
  return { corps, lum };
}
const ROBOT_H = 6.2;   // pied de la mascotte, au sommet de la tour
function robot(): { corps: Part[]; lum: Lum[] } {
  const L = 12, W = 5, NOIR = 0x34343b, GRILLE = 0x3a3a42, METAL = 0x8d939b;
  const corps: Part[] = [...chassis(L, W, 4)], lum: Lum[] = [...bandeLED(L, W, 1.28, 0x39ff6a), [sol(4.5), 0xff3fd2, 0.22, 4.5]];
  corps.push([box(L, 0.3, W, 0, 1.4, 0), 0x2a2a30]);   // plancher
  // murs d'enceintes : 2 × 3 caissons à chaque coin, membranes vers l'avant (+x) à l'avant, vers l'arrière à l'arrière
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < (sx > 0 ? 1 : 2); i++) for (let k = 0; k < 3; k++) {   // à l'avant, une colonne : l'écran reste dégagé
    const x = sx * (L / 2 - 0.6), z = sz * (W / 2 - 0.55 - i * 1.05), y = 2.05 + k * 1.1;
    corps.push([box(1.1, 1.05, 1.0, x, y, z), NOIR]);
    corps.push([new THREE.CylinderGeometry(0.36, 0.36, 0.04, 10).rotateZ(Math.PI / 2).translate(x + sx * 0.56, y, z), GRILLE]);
    lum.push([new THREE.TorusGeometry(0.38, 0.025, 3, 10).rotateY(Math.PI / 2).translate(x + sx * 0.59, y, z), (i + k) % 2 ? 0xff3fd2 : 0x2fe4ff, 0.7]);   // liseré des membranes
  }
  // pont de mix à 3,6 m : poteaux, plancher, garde-corps, table de mix
  for (const x of [-3.5, 3.5]) for (const z of [-1.6, 1.6]) corps.push([box(0.15, 2.0, 0.15, x, 2.6, z), METAL]);
  corps.push([box(7.4, 0.2, 3.6, 0, 3.65, 0), 0x2a2a30], [box(7.4, 0.06, 0.06, 0, 4.7, 1.8), METAL], [box(7.4, 0.06, 0.06, 0, 4.7, -1.8), METAL], [box(0.06, 0.06, 3.6, -3.7, 4.7, 0), METAL]);
  for (let k = 0; k <= 8; k++) for (const z of [-1.8, 1.8]) corps.push([box(0.05, 1.0, 0.05, -3.7 + k * 7.4 / 8, 4.2, z), METAL]);
  corps.push([box(1.0, 0.9, 2.2, 2.6, 4.2, 0), NOIR]);
  lum.push([box(0.6, 0.03, 1.8, 2.6, 4.67, 0), 0x2fe4ff, 0.9]);   // platines éclairées
  // écran sur l'avant du pont, bandes de couleur
  const ECRAN = [0xff3fd2, 0x9b5cff, 0x2fe4ff, 0xff3fd2, 0xffb347, 0x9b5cff];
  ECRAN.forEach((c, i) => lum.push([box(0.04, 1.5, 2.7 / ECRAN.length, L / 2 + 0.03, 2.35, -1.35 + (i + 0.5) * 2.7 / ECRAN.length), c, 0.9]));
  corps.push([box(0.2, 1.8, 2.9, L / 2 - 0.08, 2.35, 0), NOIR]);   // cadre de l'écran
  // guirlandes le long du garde-corps
  for (let k = 0; k < 24; k++) for (const z of [-1.82, 1.82]) lum.push([new THREE.OctahedronGeometry(0.09).translate(-3.7 + k * 7.4 / 23, 4.74, z), k % 3 ? 0xffe2a8 : 0xff3fd2, 1]);
  // tour en treillis derrière la cabine, jusqu'au robot
  for (const x of [-2.4, -0.6]) for (const z of [-0.9, 0.9]) corps.push([box(0.12, ROBOT_H - 3.75, 0.12, x, (ROBOT_H + 3.75) / 2, z), METAL]);
  for (let y = 4.3; y < ROBOT_H; y += 0.8) corps.push([box(1.9, 0.08, 0.08, -1.5, y, 0.9), METAL], [box(1.9, 0.08, 0.08, -1.5, y, -0.9), METAL], [box(0.08, 0.08, 1.9, -2.4, y, 0), METAL], [box(0.08, 0.08, 1.9, -0.6, y, 0), METAL]);
  corps.push([box(2.2, 0.15, 2.2, -1.5, ROBOT_H, 0), METAL]);
  // la mascotte : le robot, à 75 %, pieds sur la tour
  const m = robotMascotte(), placer = (g: THREE.BufferGeometry) => g.translate(0, -1.25, 0).scale(0.75, 0.75, 0.75).translate(-1.5, ROBOT_H + 0.05, 0);
  for (const [g, c] of m.corps) corps.push([placer(g), c]);
  for (const [g, c, a, r] of m.lum) lum.push([placer(g), c, a, r]);
  return { corps, lum };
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

// --- Fleurs géantes : tige, feuilles, pétales lumineux translucides, cœur ---
function fleur(i: number, s: number): { corps: Part[]; lum: Lum[] } {
  const H = 4.6 * s, teinte = [0xff5ec4, 0x8f6bff, 0x2fe4ff][i % 3];
  const corps: Part[] = [[cyl(0.12 * s, 0.2 * s, H, 8, 0, H / 2, 0), 0x2f5a2c], [new THREE.SphereGeometry(0.42 * s, 10, 8).translate(0, H + 0.1, 0), 0xf2c94c]];
  for (const k of [0, 1]) corps.push([new THREE.SphereGeometry(0.9 * s, 8, 4).scale(1, 0.12, 0.42).translate(0.8 * s, 0, 0).rotateZ(0.5).rotateY(k * Math.PI + 0.7).translate(0, H * (0.35 + k * 0.2), 0), 0x3b7a35]);
  const lum: Lum[] = [[sol(3 * s), teinte, 0.22, 3 * s], [new THREE.SphereGeometry(0.55 * s, 10, 8).translate(0, H + 0.1, 0), 0xfff2dc, 0.35]];
  for (let k = 0; k < 8; k++) lum.push([new THREE.SphereGeometry(1, 8, 4).scale(1.3 * s, 0.16 * s, 0.55 * s).translate(1.2 * s, 0, 0).rotateZ(0.35).rotateY(k / 8 * Math.PI * 2).translate(0, H, 0), teinte, 0.55]);
  return { corps, lum };
}

// --- Manège de chaises volantes accroché au fût de l'obélisque (repère de l'obélisque, tourne autour de l'axe vertical) ---
function manege(): { corps: Part[]; lum: Lum[] } {
  const { z, bras, chaine, angle, n, toit } = MANEGE, ch = chaises(), corps: Part[] = [], lum: Lum[] = [];
  const TOILE = [0xc8362f, 0xf2e6cf], SIEGES = [0xffd60a, 0x2fe4ff, 0xff5ec4, 0x34c759];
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
export interface Festival { objets: THREE.Object3D[]; maj(t: number, cam?: THREE.Vector3): void }
/** Au-delà, la pieuvre n'est plus qu'une silhouette : tentacules et flammes ne sont plus recalculés. */
const PRES = 140;
// --- Vélos lumineux : chaque cycliste n'est que lumière — roues, cadre, et un costume de LED qui pédale. Traits tournés vers la
// caméra (comme les lasers), recalculés à chaque image dans un seul maillage. Repère du vélo : u vers l'avant, y vers le haut.
const SEG_VELO = 39, ROUE = 0.34, PLAT = 0.17;
/** Les vélos suivent les flammes dans le même maillage (un seul appel de dessin pour tout ce qui bouge en lumière). */
const NF = JETS * PAR + 1 + SOL_SEG; let O_ARTIFICE = 0, O_VELOS = 0;   // flammes, lumières et feu des éléphants, feu d'artifice, vélos
function velosGeo(): THREE.BufferGeometry {
  const n = VELOS.length * SEG_VELO * 4, idx: number[] = [];
  for (let k = 0; k < VELOS.length * SEG_VELO; k++) { const o = k * 4; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o, o + 2, o + 1, o + 2, o + 3, o + 1); }   // deux faces
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const col = new Float32Array(n * 4), c = new THREE.Color();
  VELOS.forEach((v, b) => { for (let k = 0; k < SEG_VELO; k++) { c.setHex(k < 27 ? v.roues : v.tenue); for (let e = 0; e < 4; e++) col.set([c.r, c.g, c.b, k < 20 ? 0.95 : 0.85], ((b * SEG_VELO + k) * 4 + e) * 4); } });
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
// traits du vélo dans son repère (u, y), dans l'ordre des couleurs : 20 pour les roues, 7 pour le cadre, 12 pour le cycliste
const traits = new Float32Array(SEG_VELO * 4);
let nTrait = 0;
function trait(u0: number, y0: number, u1: number, y1: number): void { const o = nTrait++ * 4; traits[o] = u0; traits[o + 1] = y0; traits[o + 2] = u1; traits[o + 3] = y1; }
function dessinVelo(a: number): void {
  nTrait = 0;
  for (let c = 0; c < 2; c++) for (let i = 0; i < 10; i++) { const cu = c ? 0.52 : -0.52; const a0 = i / 10 * Math.PI * 2 + a, a1 = a0 + Math.PI / 5; trait(cu + Math.cos(a0) * ROUE, ROUE + Math.sin(a0) * ROUE, cu + Math.cos(a1) * ROUE, ROUE + Math.sin(a1) * ROUE); }
  trait(-0.52, ROUE, -0.16, 0.92); trait(-0.52, ROUE, 0, 0.36); trait(0, 0.36, -0.16, 0.92); trait(-0.16, 0.92, 0.4, 0.95); trait(0, 0.36, 0.4, 0.95); trait(0.4, 0.95, 0.52, ROUE); trait(0.4, 0.95, 0.36, 1.1);
  // cycliste : buste, tête, bras, jambes (genou par la règle des deux segments de 0,48 m)
  trait(-0.12, 1.02, 0.14, 1.52);
  for (let i = 0; i < 6; i++) { const a0 = i / 6 * Math.PI * 2, a1 = a0 + Math.PI / 3; trait(0.2 + Math.cos(a0) * 0.12, 1.72 + Math.sin(a0) * 0.12, 0.2 + Math.cos(a1) * 0.12, 1.72 + Math.sin(a1) * 0.12); }
  trait(0.14, 1.52, 0.36, 1.1);
  for (let j = 0; j < 2; j++) {
    const ph = j * Math.PI, pu = Math.cos(-a * 1.6 + ph) * PLAT, py = 0.36 + Math.sin(-a * 1.6 + ph) * PLAT, du = pu + 0.12, dy = py - 1.02, d = Math.sqrt(du * du + dy * dy), m = Math.min(0.48, d / 2);
    const h = Math.sqrt(Math.max(0, 0.48 * 0.48 - m * m)), ku = -0.12 + du / 2 - dy / d * h, ky = 1.02 + dy / 2 + du / d * h;
    trait(-0.12, 1.02, ku, ky); trait(ku, ky, pu, py);
  }
}
/** Pose tous les vélos à l'instant t (sans `Math.hypot` : le V8 de Node 22 y crée un tableau à chaque appel), traits tournés vers `cam` (repère du monde rendu). */
function poserVelos(g: THREE.BufferGeometry, t: number, cam: THREE.Vector3): void {
  const pos = g.attributes.position.array as Float32Array;
  for (let b = 0; b < VELOS.length; b++) {
    const v = VELOS[b], p = posVelo(v, t, PV), ch = Math.cos(p.h), sh = Math.sin(p.h), y0 = groundAt(p.x, p.y);
    dessinVelo(abscisseVelo(v, t) / ROUE % (Math.PI * 2));
    for (let k = 0; k < SEG_VELO; k++) {
      const u0 = traits[k * 4], h0 = traits[k * 4 + 1], u1 = traits[k * 4 + 2], h1 = traits[k * 4 + 3];
      const ax = p.x + ch * u0, ay = y0 + h0, az = -(p.y + sh * u0), bx = p.x + ch * u1, by = y0 + h1, bz = -(p.y + sh * u1);
      const dx = bx - ax, dy = by - ay, dz = bz - az, cx = cam.x - ax, cy = cam.y - ay, cz = cam.z - az;
      let sx = dy * cz - dz * cy, sy = dz * cx - dx * cz, sz = dx * cy - dy * cx; const l = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1, w = (k < 20 ? 0.06 : 0.05) / l;
      sx *= w; sy *= w; sz *= w;
      const o = O_VELOS * 3 + (b * SEG_VELO + k) * 12;
      pos[o] = ax - sx; pos[o + 1] = ay - sy; pos[o + 2] = az - sz; pos[o + 3] = ax + sx; pos[o + 4] = ay + sy; pos[o + 5] = az + sz;
      pos[o + 6] = bx - sx; pos[o + 7] = by - sy; pos[o + 8] = bz - sz; pos[o + 9] = bx + sx; pos[o + 10] = by + sy; pos[o + 11] = bz + sz;
    }
  }
  g.attributes.position.needsUpdate = true;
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
const seul = (g: THREE.BufferGeometry) => { const m = new THREE.InstancedMesh(g, vcSmooth, 1); m.setMatrixAt(0, new THREE.Matrix4()); return m; };
const matLum = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });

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

export function* construireFestival(lanternesGeo?: THREE.BufferGeometry, debutDrones = 0, teinteLanternes?: THREE.Color): Generator<void, Festival> {
  if (teinteLanternes) for (let k = 0; k < 3; k++) COMP[k] = 0.55 / [teinteLanternes.r, teinteLanternes.g, teinteLanternes.b][k];
  const corps: THREE.BufferGeometry[] = [], lum: THREE.BufferGeometry[] = [];
  // quatre ou cinq morceaux par pièce (formes, couleurs, reflets du métal, corps posé, lumières) : le premier passage est à froid, chaque morceau reste court
  type Faire = () => { corps: Part[]; lum: Lum[]; metal?: true };
  const pieces: [{ x: number; y: number; h: number }, Faire][] = [
    [PIEUVRE, pieuvre], [SONO, sono], [ROBOT, robot], [ARCHES, arches], ...FLEUR.map((p: Piece, i) => [p, () => fleur(i, FLEURS[i][2])] as [Piece, Faire])];
  for (const [p, faire] of pieces) {
    const f = faire(); yield;
    const geo = colored(f.corps); yield;
    if (f.metal) for (let d = 0; d < geo.attributes.position.count; d += METAL_PAS) { metal(geo, aoPieuvre, d, d + METAL_PAS); yield; }   // reflets et ombres cuits, par morceaux
    corps.push(poser(eclaire(geo, f.metal ? METAL_ECLAT : ECLAT), p)); yield;
    lum.push(poser(lumieres(f.lum), p)); yield;
  }
  const fixes = seul(mergeGeometries(corps)!); fixes.name = 'festival-corps'; yield;
  const lumMat = matLum(), lumieresFixes = new THREE.Mesh(mergeGeometries(lum)!, lumMat); lumieresFixes.name = 'festival-lumieres'; yield;
  // pieuvre : tentacules et flammes, dans le repère de la pieuvre
  const N_ELEPHANTS = elephantsN(); O_ARTIFICE = NF + N_ELEPHANTS.lum; O_VELOS = O_ARTIFICE + ARTIFICE_N; yield;
  const bi = elephantsIdx(); yield;
  const tg = mergeGeometries([tentaculesGeo(), vide(N_ELEPHANTS.corps, 3, bi.corps)])!; for (const a of ['position', 'normal', 'color']) (tg.attributes[a] as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); yield;
  poserTentacules(tg, 0, 0); yield;
  const tentacules = seul(tg); tentacules.name = 'festival-tentacules'; tentacules.frustumCulled = false; tentacules.matrixAutoUpdate = false; tentacules.matrix.copy(REPERE);
  // feu de la pieuvre et vélos lumineux : un seul maillage, réécrit à chaque image
  const fg = mergeGeometries([flammesGeo(), vide(N_ELEPHANTS.lum, 4, bi.lum), vide(ARTIFICE_N, 4, artificeIdx()), velosGeo()])!; (fg.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); (fg.attributes.color as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  poserFlammes(fg, 0); poserVelos(fg, 0, CAM_DEFAUT); poserElephants(tg, O_CORPS, REPERE_INV, fg, NF, 0);
  const feux = new THREE.Mesh(fg, matLum()); feux.name = 'festival-feux'; feux.frustumCulled = false;
  yield;
  // manège : un groupe posé sur l'obélisque, qui tourne
  const m = manege(), g0 = groundAt(0, 0), ride = new THREE.Group(); ride.name = 'festival-manege'; ride.position.set(0, g0, 0); yield;
  const rc = seul(eclaire(colored(m.corps), 0.8)); rc.name = 'festival-manege-corps'; yield;
  const rl = new THREE.Mesh(lumieres(m.lum), matLum()); rl.name = 'festival-manege-lumieres';
  ride.add(rc, rl);
  yield;
  let feu = 0; const drEtAT = { allume: false };
  return {
    objets: [fixes, lumieresFixes, tentacules, feux, ride],
    maj(t, cam) {
      lumMat.opacity = 0.82 + 0.18 * Math.sin(t * 3.1);   // les lumières respirent
      ride.rotation.y = t * MANEGE.vitesse;
      poserVelos(fg, t, cam ?? CAM_DEFAUT); poserElephants(tg, O_CORPS, REPERE_INV, fg, NF, t);
      poserArtifice(fg.attributes.position.array as Float32Array, fg.attributes.color.array as Float32Array, O_ARTIFICE, t, cam ?? CAM_DEFAUT);
      if (lanternesGeo) poserDrones(lanternesGeo, debutDrones, t, drEtAT);
      if (cam && (cam.x - PIEUVRE.x) ** 2 + (cam.z + PIEUVRE.y) ** 2 > PRES * PRES) return;   // de loin, feu et bras restent tels quels
      poserTentacules(tg, t, feu); feu = poserFlammes(fg, t);   // le feu de l'image d'avant éclaire les bras
    },
  };
}
