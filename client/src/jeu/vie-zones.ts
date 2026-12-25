// Vie de la zone ouverte (T270, docs/domaines/zones.md), côté jeu : pose les passants sur les places de réserve de la foule, les fait
// paraître sans apparition à la vue, et dessine les voitures garées sur les places de réserve de la flotte.
import * as THREE from 'three';
import * as det from '@shared/maths';
import { haltes, installer, retirer, ZGAREES_PAR, ZGENS_N, type Peuple } from '@shared/comportements/vie-zones';
import { gareesOuvertes, vieOuverte } from '../zones/zones';
import { AI_N, cars, concertView, crowd, DT, fleet, fleetColors, parked } from './monde';
import { rendrePassants } from './foule';
import type { Assis } from '@shared/comportements/assis';
import type { Pose } from '../personnages/couche';

/** En vue, personne ne paraît à moins de APPARAIT_D m de la caméra ; au-delà il sort du sol en MONTEE s (le fondu de T193). */
export const APPARAIT_D = 45, MONTEE = 1.2;
let peuple: Peuple | null = null;
/** 1 : pas encore paru. */
const attente = new Uint8Array(ZGENS_N);
export const vieLa = (): boolean => peuple !== null;
/** Un pas de simulation, avant celui de la foule. */
export function pasVieZone(): void {
  const v = vieOuverte();
  if (v !== peuple) {
    const fin = crowd.amb.fin;
    lever.fill(undefined);
    if (peuple) { rendrePassants(); retirer(crowd); crowd.monte = undefined; }
    peuple = v; attente.fill(0);
    if (v) {
      installer(crowd, v); concertView.sol();
      crowd.monte = new Float32Array(crowd.n).fill(1);
      attente.fill(1, 0, v.liste.length);
      // les gens assis paraissent avec leur siège, sans sortir du sol
      for (let i = fin; i < crowd.n; i++) crowd.monte[i] = crowd.assis?.[i] ? 1 : 0;
    }
  }
  if (peuple) haltes(crowd, DT);
}
const cadre = new THREE.Frustum(), PV = new THREE.Matrix4(), corps = new THREE.Sphere(new THREE.Vector3(), 1.2);
/** Une image, avant la foule et la flotte : qui paraît, et les voitures garées. */
export function imageVieZone(camera: THREE.Camera, dt: number): void {
  avancerLevers(dt);
  const n0 = cars.length + AI_N + parked.length, l = gareesOuvertes();
  // les places d'un modèle : les ZGAREES_PAR premières pour le SUV, les suivantes pour la citadine ; vides : hors du monde, jamais dessinées
  let a = 0, b = ZGAREES_PAR;
  if (l) for (let q = 0; q < l.length; q++) { const g = l[q], k = n0 + (g.model ? b++ : a++); fleetColors[k] = g.color; fleet.set(k, g.x, g.y, g.h, 0); }
  for (; a < ZGAREES_PAR; a++) fleet.set(n0 + a, 4000, 4000, 0, 0);
  for (; b < 2 * ZGAREES_PAR; b++) fleet.set(n0 + b, 4000, 4000, 0, 0);
  const m = crowd.monte; if (!peuple || !m) return;
  camera.updateMatrixWorld(); cadre.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const fin = crowd.amb.fin;
  for (let k = 0; k < peuple.liste.length; k++) {
    const i = fin + k;
    if (attente[k]) {
      const x = crowd.hx[i], y = crowd.hy[i]; corps.center.set(x, 0.9, -y);
      const vu = cadre.intersectsSphere(corps);
      if (vu && det.hypot(x - camera.position.x, y + camera.position.z) < APPARAIT_D) continue;
      attente[k] = 0; crowd.out[i] = 0; m[i] = vu ? 0 : 1;
    } else if (m[i] < 1) m[i] = Math.min(1, m[i] + dt / MONTEE);
  }
}

// --- Se lever (T280) : la simulation place aussitôt la personne devant son siège ; à l'image elle s'y lève en LEVER_S ---
export const LEVER_S = 0.45;
const lever: ({ dx: number; dy: number; t: number } | undefined)[] = [];
/** Le promeneur p vient de quitter le siège s. */
export function seLever(p: number, s: Assis): void { lever[p] = { dx: s.x - s.sx, dy: s.y - s.sy, t: 0 }; }
function avancerLevers(dt: number): void {
  for (let p = 0; p < lever.length; p++) { const l = lever[p]; if (l && (l.t += dt) >= LEVER_S) lever[p] = undefined; }
}
/** La pose du promeneur p, pendant qu'il se lève : du siège vers sa place debout. Un coup qui le couche l'emporte sur la pose assise. */
export function poseLever(p: number, q: Pose): Pose {
  const l = lever[p];
  q.assise = 0;
  if (!l) return q;
  const u = l.t / LEVER_S, k = 1 - u * u * (3 - 2 * u);
  q.x += l.dx * k; q.y += l.dy * k; q.speed = Math.max(q.speed, det.hypot(l.dx, l.dy) * 6 * u * (1 - u) / LEVER_S);
  q.assise = q.tilt ? 0 : k;
  return q;
}
