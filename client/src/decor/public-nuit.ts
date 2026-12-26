// Le public de la scène-son, la nuit du festival (T443) : vingt-quatre personnes dessinées avec les corps de la foule du concert (jambes, pieds,
// visages, tenues de fête, boucles de danse, ombre au sol) au lieu des silhouettes de bâtons d'avant. `ajouterPublic` est appelée par la vue du
// concert (concert.ts) entre le début et la fin de sa foule : mêmes maillages, aucun appel de dessin de plus. Elle note où sont les mains ; le
// festival (decor/festival.ts) y pose les bâtons lumineux dans son maillage de lumières. Elle pose aussi l'ombre douce de ce qui bouge au sol :
// éléphants, cyclistes. Rien n'est créé d'une image à l'autre.
import * as THREE from 'three';
import { groundAt } from '@shared/world';
import { posVelo, ROBOT, VELOS } from '@shared/festival';
import { ELEPHANTS, posElephant } from '@shared/playa';
import { SH } from '../soleil';
import { TACHE } from '../contact';
import { FIN } from '../personnages/foule-fine';
import { fonduPersonne } from '../zones/recul';
import type { CrowdMesh } from '../people';

/** Tempo de la scène (battements par seconde). */
export const BEAT = 128 / 60;
const PONT = 6, SOL = 18;
export const PUBLIC_N = PONT + SOL, TACHES_NUIT = PUBLIC_N + 2 * ELEPHANTS.length + VELOS.length;
/** `on` : la nuit du festival. `mains` : par main (deux par personne), point tenu puis direction du bâton (repère du rendu) ; `tient` : 1 si elle en tient un et qu'elle est dessinée. */
export const PUBLIC = { on: false, mains: new Float32Array(PUBLIC_N * 12), tient: new Uint8Array(PUBLIC_N * 2) };

/** Boucle de danse de chacun : bras levés (2) pour deux sur trois, mains qui frappent (1), balancement (0). */
const BOUCLE = Uint8Array.from({ length: PUBLIC_N }, (_, i) => [2, 2, 1, 2, 0, 2][(i * 5 + (i >> 2)) % 6]);
const part = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const PX = new Float32Array(PUBLIC_N), PY = new Float32Array(PUBLIC_N), PH = new Float32Array(PUBLIC_N), PZ = new Float32Array(PUBLIC_N);
{ const c = Math.cos(ROBOT.h), s = Math.sin(ROBOT.h), [u0, v0, r0] = ROBOT.cercles[3];
  for (let i = 0; i < PUBLIC_N; i++) {
    const pont = i < PONT, k = i - PONT, a = k * 2.39996, r = (r0 - 0.12) * Math.sqrt((k + 0.4) / SOL);
    // sur le pont de la scène, deux rangées de trois tournées vers la place ; au sol, un groupe serré dans le cercle solide, tourné vers la scène
    const u = pont ? 0.28 + 0.62 * (i % 3) : u0 + r * Math.cos(a), v = pont ? (i < 3 ? 0.9 : -0.9) + 0.1 * (part(i) - 0.5) : v0 + r * Math.sin(a);
    PX[i] = ROBOT.x + u * c - v * s; PY[i] = ROBOT.y + u * s + v * c;
    PZ[i] = pont ? groundAt(ROBOT.x, ROBOT.y) + 3.75 : groundAt(PX[i], PY[i]);
    PH[i] = (pont ? ROBOT.h : ROBOT.h + Math.PI) + 0.7 * (part(i + 40) - 0.5);
  } }
/** Où se tient la personne i (repère du jeu, `z` : hauteur des pieds) : essais. */
export const placePublic = (i: number) => ({ x: PX[i], y: PY[i], z: PZ[i], h: PH[i], boucle: BOUCLE[i] });

/** Niveau de détail : [distance à la caméra (m), rang parmi le public] tenus pour le niveau fin, moyen ; au-delà le dernier, puis la silhouette. */
const NIVEAUX: readonly (readonly [number, number])[] = [[9, 9], [16, 16]], SILHOUETTE = 72, GARDE = 1, GARDE_RANG = 2;
const niveau = new Uint8Array(PUBLIC_N).fill(2), loin = new Uint8Array(PUBLIC_N), dist = new Float32Array(PUBLIC_N), ordre = Uint8Array.from({ length: PUBLIC_N }, (_, i) => i);
export function niveauPublic(d: number, rang: number, avant: number, fin: boolean): number {
  const o = avant === FIN ? 0 : avant === 0 ? 0 : avant === 1 ? 1 : 2;
  for (let n = 0; n < 2; n++) { const g = o <= n ? 1 : -1; if (d < NIVEAUX[n][0] + g * GARDE && rang < NIVEAUX[n][1] + (g > 0 ? GARDE_RANG : 0)) return n === 0 ? fin ? FIN : 0 : 1; }
  return 2;
}
/** Chaque modèle de corps en vue coûte un appel de dessin, et un second pour ses mèches au niveau fin (tous, sauf l'homme h1). Le public ne prend
 *  donc que quatre modèles (rangs de FOULE : h1, f1, f2, h5), presque toujours déjà en vue dans la foule de la place, et n'en montre au niveau fin que
 *  deux, h1 et f1, les deux tiers des gens : un appel de plus. Chacun s'habille comme un spectateur du même modèle. */
const MODELES = [0, 1, 0, 5, 1, 3], FINS = 2, QUI = new Int16Array(PUBLIC_N); let habille = false;
function habiller(modele: ArrayLike<number>): void { for (let i = 0, k = 31; i < PUBLIC_N && k < 9000; k += 11) if (modele[k % modele.length] === MODELES[i % MODELES.length]) QUI[i++] = k % modele.length; }
const boule = new THREE.Sphere(new THREE.Vector3(), 1.3), main = new THREE.Vector3(), yeux = new THREE.Vector3(), sens = new THREE.Vector3(), lieu = { x: 0, y: 0, h: 0 };

/** Ajoute le public et les ombres du festival à la foule en cours. `t` : horloge du rendu (s) ; `part` : part du public montrée (garde-fou de fluidité) ;
 *  `modele`, `tenue` et `pas` : modèle et tenue des spectateurs, prêtés. */
export function ajouterPublic(mesh: CrowdMesh, champ: THREE.Frustum, cx: number, cy: number, t: number, part: number, modele: ArrayLike<number>, tenue: Float32Array, pas: number): void {
  const temps = t * BEAT, n = Math.ceil(PUBLIC_N * part);
  for (let i = 0; i < PUBLIC_N; i++) dist[i] = Math.sqrt((PX[i] - cx) ** 2 + (PY[i] - cy) ** 2);
  for (let a = 1; a < PUBLIC_N; a++) { const v = ordre[a], d = dist[v]; let b = a - 1; while (b >= 0 && dist[ordre[b]] > d) { ordre[b + 1] = ordre[b]; b--; } ordre[b + 1] = v; }
  if (!habille) { habiller(modele); habille = true; }
  let rang = 0;
  for (let k = 0; k < PUBLIC_N; k++) {
    const i = ordre[k], l = BOUCLE[i], d = dist[i]; PUBLIC.tient[i * 2] = PUBLIC.tient[i * 2 + 1] = 0;
    if (i >= n || fonduPersonne(d) <= 0) continue;
    boule.center.set(PX[i], PZ[i] + 1.1, -PY[i]); if (!champ.intersectsSphere(boule)) continue;
    const saut = l === 2 ? (0.07 + 0.05 * ((i * 0.618) % 1)) * Math.abs(Math.sin(Math.PI * (temps + i * 0.09))) : 0;
    const x = PX[i] + 0.05 * Math.sin(Math.PI * 0.5 * temps + i), y = PY[i], g = PZ[i] + saut, m = modele[QUI[i]], o = QUI[i] * pas, u = temps / 4 + i * 0.03, ph = u - Math.floor(u);
    if (loin[i] ? d < SILHOUETTE - 2 : d > SILHOUETTE + 2) loin[i] ^= 1;
    if (loin[i]) { mesh.loin(m, x, y, g, PH[i], -1, tenue, o); continue; }
    niveau[i] = niveauPublic(d, rang++, niveau[i], m < FINS && mesh.fin(m));
    mesh.add(m, niveau[i], x, y, g, PH[i], l, ph, tenue, o, 0);
    // l'ombre reste au sol quand la personne saute, et se resserre un peu
    if (i >= PONT) mesh.ombre(x, y, PZ[i], 1 - 1.6 * saut);
    if (l === 1) continue;
    for (let c = 0; c < (l === 2 ? 2 : 1); c++) {
      mesh.main(m, x, y, g, PH[i], l, ph, tenue, o, main, yeux, c === 1, sens);
      sens.multiplyScalar(0.55); sens.y += 0.7; sens.normalize();
      const q = (i * 2 + c) * 6, v = PUBLIC.mains; v[q] = main.x; v[q + 1] = main.y; v[q + 2] = main.z; v[q + 3] = sens.x; v[q + 4] = sens.y; v[q + 5] = sens.z; PUBLIC.tient[i * 2 + c] = 1;
    }
  }
  // éléphants : l'ovale doux de l'ombre unique, décalé à l'opposé de la lune, et le contact sombre sous le ventre ; cyclistes : la même, étroite
  for (let k = 0; k < ELEPHANTS.length; k++) { const p = posElephant(ELEPHANTS[k], t, lieu), T = ELEPHANTS[k].taille, a = 1.0 * T; const g = groundAt(p.x, p.y);
    mesh.tache(p.x + SH.dx * a, p.y + SH.dy * a, g, 6.2 * T, 3.9 * T, p.h, TACHE.OMBRE); mesh.tache(p.x, p.y, g, 5.2 * T, 3.0 * T, p.h, TACHE.CAISSE); }
  for (let k = 0; k < VELOS.length; k++) { const p = posVelo(VELOS[k], t, lieu); if ((p.x - cx) ** 2 + (p.y - cy) ** 2 < 3600) mesh.tache(p.x + SH.dx * 0.25, p.y + SH.dy * 0.25, groundAt(p.x, p.y), 2.0, 0.75, p.h, TACHE.OMBRE); }
}
