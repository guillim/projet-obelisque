// Nuit du festival : la grande tente du bain de gong (shared/tente.ts). Ici, la tente vue de dehors : toile ronde à arceaux, crème, qui
// luit d'un ambre doux, plus fort en bas ; douze arceaux sombres cousus de guirlandes, hublots ovales, auvent d'entrée relevé en rideau,
// deux lanternes et une rangée de chaussures devant l'entrée. Dessin original, aucun modèle du commerce, aucun panneau.
// Aucun maillage à elle : la toile va avec les sculptures (`festival-corps`), ses lueurs avec les lumières fixes (`festival-lumieres`),
// chacune derrière sa propre coupe de `fenetrer` (decor/festival.ts). Repère de pièce : x vers l'entrée, y vers le haut, z = −v.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { poserTente, TENTE } from '@shared/festival-tente';
import { box, colored, cyl, type Part } from './outils';

type Lum = [geo: THREE.BufferGeometry, c: number, a: number, radial?: number];
const R = TENTE.r, H = TENTE.mat, B = TENTE.bord;
/** Largeur angulaire de l'entrée dans la paroi (rad) ; nombre de pans. */
const PORTE = 0.34, PANS = 24;
/** Profil du toit, du bord au mât : rayon, hauteur. Arrondi, plus raide en bas. */
const TOIT: [number, number][] = [[R, B], [8.9, 3.1], [7.2, 4.0], [5.0, 4.62], [2.6, 5.02], [0.3, H]];
const CREME = 0xe4cc94, ARCEAU = 0x3a2c22;

/** Teinte de la toile la nuit : crème, chauffée de l'intérieur, plus forte en bas (couleurs de sommets au-delà de 1). */
function lueurToile(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = geo.attributes.position, c = geo.attributes.color.array as Float32Array;
  for (let i = 0; i < p.count; i++) { const z = p.getY(i) / H, k = 1.32 - 0.55 * z; c[i * 3] *= k * 1.08; c[i * 3 + 1] *= k * 0.92; c[i * 3 + 2] *= k * 0.62; }
  return geo;
}
/** Une bande le long d'un profil (r, z) au cap phi (rad, repère de lathe : sinφ·r, z, cosφ·r), de largeur w, décollée de e. */
function bande(profil: [number, number][], phi: number, w: number, e: number): THREE.BufferGeometry {
  const s = Math.sin(phi), c = Math.cos(phi), pos: number[] = [];
  const pt = (r: number, z: number, d: number) => [s * (r + e) + c * d, z + e * 0.3, c * (r + e) - s * d];
  for (let i = 0; i + 1 < profil.length; i++) {
    const [r0, z0] = profil[i], [r1, z1] = profil[i + 1], a = pt(r0, z0, -w / 2), b = pt(r0, z0, w / 2), d = pt(r1, z1, w / 2), f = pt(r1, z1, -w / 2);
    pos.push(...a, ...b, ...d, ...a, ...d, ...f);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
/** Cap de lathe d'un cap de la pièce (0 = vers l'entrée, +x). */
const phiDe = (a: number) => Math.PI / 2 + a;
const surParoi = (a: number, r: number, z: number) => new THREE.Vector3(Math.cos(a) * r, z, -Math.sin(a) * r);

/** La tente vue de dehors : corps (déjà en couleurs de sommets, posé dans le repère de la pièce) et lumières. */
export function tenteDehors(): { corps: THREE.BufferGeometry; lum: Lum[] } {
  // toile : paroi ouverte à l'entrée, toit entier, chapeau du mât
  const paroi = new THREE.LatheGeometry([new THREE.Vector2(R, 0), new THREE.Vector2(R, B)], PANS, phiDe(0) + PORTE / 2, 2 * Math.PI - PORTE);
  const toit = new THREE.LatheGeometry(TOIT.map(([r, z]) => new THREE.Vector2(r, z)), PANS);
  const toile: Part[] = [[paroi, CREME], [toit, CREME], [cyl(0.32, 0.32, 0.25, 8, 0, H + 0.1, 0), 0xc29546]];
  // auvent relevé : un pan qui part du haut de l'entrée vers l'avant, et deux rouleaux de toile de part et d'autre
  const lp = 2 * R * Math.sin(PORTE / 2);
  toile.push([box(1.6, 0.04, lp + 0.5).rotateZ(-0.32).translate(R + 0.72, B + 0.12, 0), CREME]);
  for (const sg of [-1, 1]) toile.push([cyl(0.13, 0.13, B - 0.1, 8, R + 0.06, (B - 0.1) / 2, sg * (lp / 2 + 0.1)), 0xd8bc80]);
  const corps: THREE.BufferGeometry[] = [lueurToile(colored(toile))];
  // arceaux sombres sur le toit et la paroi, et le seuil
  const arceaux: Part[] = [];
  for (let k = 0; k < 12; k++) {
    const a = (k + 0.5) * Math.PI / 6;
    arceaux.push([bande([[R, 0], ...TOIT], phiDe(a), 0.12, 0.03), ARCEAU]);
  }
  // deux mâts de lanterne et une rangée de chaussures devant l'entrée
  for (const sg of [-1, 1]) arceaux.push([cyl(0.03, 0.04, 1.3, 6, R + 1.0, 0.65, sg * (lp / 2 + 0.55)), 0x2a2420]);
  const CH = [0x2b2b30, 0x6b4a32, 0xd9d4c8, 0x3c4f6a, 0x8a2f2f, 0x2b2b30, 0xb59a6a, 0x4a4a4f];
  for (let i = 0; i < 8; i++) { const z = -lp / 2 + 0.25 + i * (lp - 0.5) / 7, x = R + 0.45 + (i % 2) * 0.12; arceaux.push([box(0.28, 0.1, 0.24).rotateY(0.15 * ((i * 7) % 3 - 1)).translate(x, 0.05, z), CH[i]]); }   // une boîte par paire (T391)
  corps.push(colored(arceaux));
  // lumières (T391/T432 : lampes en tétraèdres, lanternes en octaèdres) : la lueur de l'entrée, les hublots, les guirlandes des arceaux, les lanternes et leur flaque au sol
  const lum: Lum[] = [];
  lum.push([new THREE.PlaneGeometry(lp - 0.1, B - 0.1).rotateY(Math.PI / 2).translate(R - 0.15, (B - 0.1) / 2, 0), 0xffb35a, 0.8]);
  for (let k = 0; k < 10; k++) {
    const a = (k + 1) * 2 * Math.PI / 11; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.5) continue;
    const p = surParoi(a, R + 0.03, 1.45);
    lum.push([new THREE.CircleGeometry(0.32, 10).scale(1, 1.5, 1).rotateY(a + Math.PI / 2).translate(p.x, p.y, p.z), 0xffc070, 0.75]);
  }
  for (let k = 0; k < 12; k++) {
    const a = (k + 0.5) * Math.PI / 6;
    for (const [r, z] of [[R, 1.2], [8.9, 3.15], [7.2, 4.05], [5.0, 4.67]] as [number, number][]) { const p = surParoi(a, r + 0.08, z); lum.push([new THREE.TetrahedronGeometry(0.08).translate(p.x, p.y, p.z), k % 2 ? 0xb46bff : 0xffc46a, 1]); }
  }
  for (const sg of [-1, 1]) lum.push([new THREE.OctahedronGeometry(0.16).translate(R + 1.0, 1.38, sg * (lp / 2 + 0.55)), 0xffc070, 1]);
  lum.push([new THREE.CircleGeometry(3.2, 20).rotateX(-Math.PI / 2).translate(R + 1.4, 0.06, 0), 0xffa040, 0.3, 3.2]);
  return { corps: mergeGeometries(corps)!, lum };
}

// --- Solide de nuit : ceux qui se trouvent sous la toile en sortent par le bord avant qu'elle ne devienne solide (jeu/tente.ts)
let ecarter: (() => void) | null = null;
export function quandLaTenteArrive(f: () => void): void { ecarter = f; }
/** Pose ou retire le solide de la tente avec la nuit. */
export function poserTenteNuit(n: boolean): void { if (n) ecarter?.(); poserTente(n); }
