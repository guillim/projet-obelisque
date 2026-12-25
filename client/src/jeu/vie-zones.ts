// Vie de la zone ouverte (T270, docs/domaines/zones.md), côté jeu : pose les passants sur les places de réserve de la foule, les fait
// paraître sans apparition à la vue, et dessine les voitures garées sur les places de réserve de la flotte.
import * as THREE from 'three';
import * as det from '@shared/maths';
import { haltes, installer, retirer, ZGAREES_PAR, ZGENS_N, type Garee, type Peuple } from '@shared/comportements/vie-zones';
import { rangsGarees, vieOuverte } from '../zones/zones';
import { AI_N, cars, concertView, crowd, DT, fleet, fleetColors, parked } from './monde';
import { rendrePassants } from './foule';
import { grouperPassants } from './foule-memoire';
import { sortie } from './sorties';
import { partAuto } from '../zones/recul';
import type { Assis } from '@shared/comportements/assis';
import { descente, leveeAssise } from '@shared/siege';
import { chemin } from '@shared/comportements/lever';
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
      installer(crowd, v); grouperPassants(); concertView.sol();
      crowd.monte = new Float32Array(crowd.n).fill(1);
      attente.fill(1, 0, v.liste.length);
      // les gens assis paraissent avec leur siège, sans sortir du sol
      for (let i = fin; i < crowd.n; i++) crowd.monte[i] = crowd.assis?.[i] ? 1 : 0;
    }
  }
  if (peuple) haltes(crowd, DT);
}
const cadre = new THREE.Frustum(), PV = new THREE.Matrix4(), corps = new THREE.Sphere(new THREE.Vector3(), 1.2);
/** T281 : une zone a plus de passants et de voitures garées qu'on n'en montre. Sont animés et dessinés les ACTIFS passants les plus
 *  proches de la caméra, et jamais au-delà de DORT_M (la portée où une personne ne se lit plus, zones/recul.ts) ; les autres sont absents
 *  (`out` : ni marche ni dessin). MARGE_M d'hystérésis, et ils s'enfoncent ou sortent du sol en MONTEE s. */
export const ACTIFS = 75, DORT_M = 165, MARGE_M = 8;
/** Une voiture garée se dissout sur les FONDU_M derniers mètres de la portée : AUTO_M, ou moins quand les places d'un modèle sont prises. */
export const AUTO_M = 190, FONDU_M = 20;
const loin = new Float64Array(ZGENS_N), tri = new Float64Array(ZGENS_N);
/** Une image, avant la foule et la flotte : qui paraît, et les voitures garées. */
export function imageVieZone(camera: THREE.Camera, dt: number): void {
  avancerLevers(dt);
  dessinerGarees(camera.position.x, -camera.position.z, dt);
  const m = crowd.monte; if (!peuple || !m) return;
  camera.updateMatrixWorld(); cadre.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const fin = crowd.amb.fin, n = peuple.liste.length;
  for (let k = 0; k < n; k++) loin[k] = det.hypot(crowd.hx[fin + k] - camera.position.x, crowd.hy[fin + k] + camera.position.z);
  tri.set(loin); const t = tri.subarray(0, n).sort();
  const portee = Math.min(DORT_M, n > ACTIFS ? t[ACTIFS] : DORT_M);
  for (let k = 0; k < n; k++) {
    const i = fin + k;
    if (attente[k]) {
      if (loin[k] >= portee) continue;
      corps.center.set(crowd.hx[i], 0.9, -crowd.hy[i]);
      const vu = cadre.intersectsSphere(corps);
      if (vu && loin[k] < APPARAIT_D) continue;
      attente[k] = 0; crowd.out[i] = 0; m[i] = vu ? 0 : 1;
    } else if (crowd.out[i]) continue;   // sorti de la foule le temps d'un geste
    else if (loin[k] > portee + MARGE_M) {
      m[i] = Math.max(0, m[i] - dt / MONTEE);
      if (m[i] <= 0) { attente[k] = 1; crowd.out[i] = 1; }
    } else if (m[i] < 1) m[i] = Math.min(1, m[i] + dt / MONTEE);
  }
}
/** Voiture dessinée par chaque place de réserve (les ZGAREES_PAR premières : SUV, les suivantes : citadine), ou rien. */
const places: (Garee | null)[] = new Array(2 * ZGAREES_PAR).fill(null);
/** T286 : à l'ouverture de leur zone, les voitures garées ne paraissent pas d'un coup. Chacune grandit en ENTREE_S, les plus lointaines
 *  d'abord, les plus proches ENTREE_ETALE plus tard ; à la fermeture elles repartent dans l'ordre inverse. Leurs solides sont là dès
 *  l'ouverture : à moins de ENTREE_PRES m de la caméra une voiture est donc déjà entière à ENTREE_BANDE m près, sans attendre son tour. */
export const ENTREE_ETALE = 1.2, ENTREE_S = 0.8, ENTREE_PRES = 30, ENTREE_BANDE = 10;
/** Une longue image (le chantier de la zone) ne saute pas l'entrée. */
const ENTREE_PAS = 0.05;
/** Une entrée par rue (T381 : deux à la fois dans une chaîne). */
interface Rang { l: Garee[]; entree: number; ouverte: boolean }
const rangs: Rang[] = [], rangDe = new WeakMap<Garee, Rang>();
const borne = (k: number): number => k <= 0 ? 0 : k >= 1 ? 1 : k;
/** Part (0 à 1) d'une voiture garée vue à `d` mètres, l'entrée étant à `t` secondes. */
export function partEntree(d: number, t: number, ouverte: boolean): number {
  const k = borne((t - ENTREE_ETALE * borne(1 - d / AUTO_M)) / ENTREE_S), lisse = k * k * (3 - 2 * k);
  return ouverte ? Math.max(lisse, borne((ENTREE_PRES - d) / ENTREE_BANDE)) : lisse;
}
function dessinerGarees(cx: number, cy: number, dt: number): void {
  const n0 = cars.length + AI_N + parked.length, ouvertes = rangsGarees();
  for (let i = 0; i < ouvertes.length; i++) {
    const l = ouvertes[i]; if (rangs.some(r => r.l === l)) continue;
    // la même rue rouverte pendant que ses voitures repartaient : elles reprennent où elles en étaient
    const k = rangs.findIndex(r => r.l[0].cle === l[0].cle), r: Rang = { l, entree: k < 0 ? 0 : rangs[k].entree, ouverte: true };
    if (k < 0) rangs.push(r); else rangs[k] = r;
    for (const g of l) rangDe.set(g, r);
  }
  for (let i = rangs.length - 1; i >= 0; i--) {
    const r = rangs[i]; r.ouverte = ouvertes.includes(r.l);
    r.entree = Math.max(0, Math.min(ENTREE_ETALE + ENTREE_S, r.entree + (r.ouverte ? 1 : -1) * Math.min(dt, ENTREE_PAS)));
    if (!r.ouverte && r.entree <= 0) rangs.splice(i, 1);
  }
  for (let model = 0; model < 2; model++) {
    const d = new Map<Garee, number>();
    for (const r of rangs) for (const g of r.l) if (!sortie(g.cle) && (g.model ? 1 : 0) === model) d.set(g, det.hypot(g.x - cx, g.y - cy));
    const t = [...d.values()].sort((a, b) => a - b), portee = Math.min(AUTO_M, t[ZGAREES_PAR] ?? AUTO_M), k0 = model * ZGAREES_PAR;
    for (let q = k0; q < k0 + ZGAREES_PAR; q++) { const g = places[q]; if (g && !((d.get(g) ?? Infinity) < portee)) places[q] = null; }
    for (const [g, x] of d) if (x < portee && !places.includes(g)) { const q = places.indexOf(null, k0); if (q >= 0 && q < k0 + ZGAREES_PAR) places[q] = g; }
    for (let q = k0; q < k0 + ZGAREES_PAR; q++) {
      const g = places[q], k = n0 + q;
      if (!g) { fleet.set(k, 4000, 4000, 0, 0); fleet.fond(k, 0); continue; }   // vide : hors du monde, jamais dessinée
      const x = d.get(g)!, r = rangDe.get(g)!;
      fleetColors[k] = g.color; fleet.set(k, g.x, g.y, g.h, 0); fleet.fond(k, Math.min(1, (portee - x) / FONDU_M) * partEntree(x, r.entree, r.ouverte) * partAuto(g.x, g.y));
    }
  }
}

// --- Se lever (T280) : la simulation place aussitôt la personne devant son siège ; à l'image elle s'y lève en LEVER_S ---
export const LEVER_S = 0.45, LEVER_HAUT_S = 0.7;
const lever: ({ dx: number; dy: number; h: number; z: number; t: number } | undefined)[] = [];
/** Le promeneur p vient de quitter le siège s pour se tenir en `ou`. */
export function seLever(p: number, s: Assis, ou: { x: number; y: number }): void { lever[p] = { dx: s.x - ou.x, dy: s.y - ou.y, h: s.h, z: s.levee ?? 0, t: 0 }; }
function avancerLevers(dt: number): void {
  for (let p = 0; p < lever.length; p++) { const l = lever[p]; if (l && (l.t += dt) >= (l.z ? LEVER_HAUT_S : LEVER_S)) lever[p] = undefined; }
}
/** La pose du promeneur p, pendant qu'il se lève : du siège vers sa place debout. Un coup qui le couche l'emporte sur la pose assise. */
export function poseLever(p: number, q: Pose): Pose {
  const l = lever[p];
  q.assise = q.appui = 0;
  if (!l) return q;
  const dur = l.z ? LEVER_HAUT_S : LEVER_S, u = l.t / dur, c = Math.cos(l.h), n = Math.sin(l.h), av = l.dx * c + l.dy * n, tr = l.dy * c - l.dx * n;
  // T341 : droit devant une margelle, les mains poussent, les pieds arrivent au sol, puis l'on se redresse
  const travers = Math.abs(tr) > 0.05, k = chemin(u, travers), d = descente(travers ? 0 : l.z, u), kr = d.haute ? d.recul : k.kr, m = 1 - u * u * (3 - 2 * u);
  if (l.z) q.floor = (q.floor ?? 0) + (d.haute ? d.levee : leveeAssise(l.z, k.kr));
  q.x += av * kr * c - tr * k.kt * n; q.y += av * kr * n + tr * k.kt * c; q.speed = Math.max(q.speed, det.hypot(l.dx, l.dy) * 6 * u * (1 - u) / dur);
  q.assise = q.tilt ? 0 : d.haute ? d.assise : m; q.appui = q.tilt || !d.haute ? 0 : d.mains;
  return q;
}
