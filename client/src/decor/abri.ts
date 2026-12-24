// T252 — abri de bus générique (aucune marque, aucun texte lisible) : toit mince en débord, quatre poteaux fins, fond et
// demi-côté vitrés, caisson d'information à feuille pâle (bandeau, plan schématique, lignes d'horaires illisibles), banc à
// lattes de bois. Les vitrages sont opaques : leur teinte par sommet va du sombre au pied au reflet du ciel en haut (trois
// rangs de sommets), comme les vitres des véhicules de chantier. Tout rejoint le maillage fusionné du mobilier fixe
// (`mobilierFixe`, matériau `vcFlat`) : aucun appel de dessin, matériau ni texture de plus.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, colored, type Part } from './outils';
import { biseau, fondu, teinter } from './volumes';

/** Tailles (m) et teintes. Poteaux, vitrages et banc tiennent dans le solide de `SHELTERS` (4,6 × 1,5 m, `shared/world.ts`). */
export const ABRI = { long: 4.5, prof: 1.44, toit: 2.5, vitre: { bas: 0x34464f, haut: 0x96b6c7 }, cadre: 0x2b2e31, alu: 0xa3a9ad, bois: 0x9a7448, feuille: 0xe9e6dc } as const;
const vitrage = (g: THREE.BufferGeometry) => teinter(g, (_x, y) => fondu(ABRI.vitre.bas, ABRI.vitre.haut, Math.pow(Math.max(0, (y - 0.25) / 2.05), 1.4)));

/** L'abri dans son repère : x le long du trottoir, ouvert vers +z, pied à y = 0. */
export function abriBus(): THREE.BufferGeometry {
  const { cadre: N, alu, bois } = ABRI, X = ABRI.long / 2, Z = ABRI.prof / 2, H = ABRI.toit, parts: Part[] = [], vitres: THREE.BufferGeometry[] = [];
  // toit mince en débord sur le trottoir, rive d'aluminium
  parts.push([biseau(4.8, 0.055, 1.7, 0.02, 0, H, 0.06), 0x3b4045], [box(4.8, 0.03, 0.03, 0, H - 0.035, 0.895), alu]);
  // quatre poteaux fins, traverses haute et basse du fond, deux montants
  for (const sx of [-1, 1]) for (const z of [-Z, Z]) parts.push([box(0.06, H, 0.06, sx * X, H / 2, z), N]);
  parts.push([box(2 * X, 0.05, 0.045, 0, 2.33, -Z), N], [box(2 * X, 0.05, 0.045, 0, 0.22, -Z), N]);
  for (const sx of [-1, 1]) parts.push([box(0.04, 2.06, 0.035, sx * X / 3, 1.275, -Z), N]);
  // fond : trois vitrages ; côté amont : un demi-vitrage entre deux traverses
  const vitre = (w: number, x: number, z: number, ry: number) => { for (const s of [0, Math.PI]) vitres.push(vitrage(new THREE.PlaneGeometry(w, 2.05, 1, 2).translate(0, 1.275, 0.007).rotateY(ry + s).translate(x, 0, z))); };
  for (let k = -1; k <= 1; k++) vitre(2 * X / 3 - 0.07, k * 2 * X / 3, -Z, 0);
  vitre(0.95, -X, -Z + 0.5, Math.PI / 2);
  parts.push([box(0.045, 0.05, 0.98, -X, 2.33, -Z + 0.5), N], [box(0.045, 0.05, 0.98, -X, 0.22, -Z + 0.5), N]);
  // côté aval : caisson d'information, la même feuille sur ses deux faces (couches écartées de 4 mm : pas de scintillement)
  const cz = -0.04, ch = 1.95, cy = 1.3, cl = 1.2;
  parts.push([biseau(0.11, ch, cl, 0.022, X - 0.03, cy, cz), N]);
  for (const s of [-1, 1]) {
    const q = (w: number, h: number, y: number, z: number, c: number, k: number) => parts.push([new THREE.PlaneGeometry(w, h).rotateY(s * Math.PI / 2).translate(X - 0.03 + s * (0.061 + k * 0.004), y, cz + s * z), c]);
    q(cl - 0.14, ch - 0.16, cy, 0, ABRI.feuille, 0);
    q(cl - 0.14, 0.2, cy + ch / 2 - 0.18, 0, 0x345d7a, 1);
    q(cl - 0.3, 0.52, cy + 0.38, 0, 0xcdd8d0, 1);
    for (const [c, dy, dz] of [[0xc04a3a, 0.14, 0.02], [0x3b8a5c, 0, -0.05], [0x3a6ea8, -0.13, 0.03]]) q(cl - 0.42, 0.028, cy + 0.38 + dy, dz, c, 2);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) q(0.4, 0.03, cy - 0.1 - j * 0.16, (i - 0.5) * 0.5, 0x8b9093, 1);
  }
  // banc : trois lattes de bois sur deux pieds, dosseret contre le vitrage
  for (let k = 0; k < 3; k++) parts.push([box(2.2, 0.035, 0.105, -0.3, 0.47, -Z + 0.2 + k * 0.125), fondu(bois, 0x6f5232, k === 1 ? 0.3 : 0)]);
  for (const sx of [-1, 1]) parts.push([box(0.05, 0.45, 0.34, -0.3 + sx * 0.85, 0.225, -Z + 0.325), N]);
  parts.push([box(2.2, 0.1, 0.03, -0.3, 0.85, -Z + 0.07), bois]);
  return mergeGeometries([colored(parts), ...vitres])!;
}
