// Vie de la zone ouverte (T270, docs/domaines/zones.md), côté jeu : pose les passants sur les places de réserve de la foule, les fait
// paraître sans apparition à la vue, et dessine les voitures garées sur les places de réserve de la flotte.
import * as THREE from 'three';
import * as det from '@shared/maths';
import { GENS, poserVitrines, VITRINES } from '@shared/comportements/enfants';
import { CHARGES_MAX, zoneOuverte } from '@shared/zones';
import { hauteurPlateau } from '@shared/pentes';
import { accorder, fermer, haltes, installer, placer, rangsDe, tenue, ZGAREES_PAR, ZGENS_N, type Garee, type Peuple } from '@shared/comportements/vie-zones';
import { rangsGarees, viesOuvertes } from '../zones/zones';
import { AI_N, cars, concertView, crowd, DT, fleet, fleetColors, parked } from './monde';
import { rendrePassants } from './foule';
import { enGp } from './gp-etat';
import { grouperPassants, oublierPassants } from './foule-memoire';
import { sortie } from './sorties';
import { partAuto } from '../zones/recul';
import { retours, type Assis } from '@shared/comportements/assis';
import { descente, descenteCote, leveeAssise } from '@shared/siege';
import { chemin } from '@shared/comportements/lever';
import { fontaineDe } from '@shared/comportements/margelles';
import { OSM_FOUNTAINS } from '@shared/map-data';
import type { Pose } from '../personnages/couche';
import { quitterPierre } from '../personnages/assis';

/** En vue, personne ne paraît à moins de APPARAIT_D m de la caméra ; au-delà il sort du sol en MONTEE s (le fondu de T193). */
export const APPARAIT_D = 45, MONTEE = 1.2;
/** Distance prêtée à un passant caché : hors de toute portée. */
const CACHE_M = 1e6;
/** Les rues dont les passants sont posés (deux, T441 ; celles d'un carrefour, T582). */
const la: Peuple[] = [];
/** 1 : pas encore paru. */
const attente = new Uint8Array(ZGENS_N);
/** T1251 : là où cette règle dit oui, aucun passant du lieu n'est montré (la piste de ski de la Butte) ; il s'efface puis revient comme s'il était loin. */
let cache: ((x: number, y: number) => boolean) | null = null;
export function cacherPassants(regle: typeof cache): void { cache = regle; }
export const vieLa = (): boolean => la.length > 0;
/** Un pas de simulation, avant celui de la foule. */
export function pasVieZone(): void {
  pasVitrines();
  const v = enGp() ? [] : viesOuvertes();
  for (let k = la.length - 1; k >= 0; k--) if (!v.includes(la[k])) {
    rendrePassants(rangsDe(crowd, la[k])); lever.fill(undefined);
    for (const i of fermer(crowd, la[k])) paraitre(i, 0);
    la.splice(k, 1); if (!la.length) crowd.monte = undefined; else concertView.sol();
  }
  for (let k = 0; k < v.length; k++) if (!la.includes(v[k])) {
    crowd.monte ??= new Float32Array(crowd.n).fill(1);
    // les gens assis paraissent avec leur siège, sans sortir du sol
    for (const i of installer(crowd, v[k])) paraitre(i, crowd.assis?.[i] ? 1 : 0);
    la.push(v[k]); grouperPassants(); concertView.sol();
  }
  if (la.length) haltes(crowd, DT);
}
/** T482 : les gens des vitrines vont et viennent avec leur lieu ; ils sont là dès l'ouverture, loin de toute porte. */
const vitrines = new Map([...new Set(VITRINES.map(v => v.zone))].map(z => [z, false]));
function pasVitrines(): void {
  for (const [zone, avant] of vitrines) {
    const on = zoneOuverte(zone); if (on === avant) continue;
    vitrines.set(zone, on); if (!on) rendrePassants(GENS.filter(p => VITRINES[p.v].zone === zone).map(p => crowd.vitr! + p.n));
    oublierPassants(poserVitrines(crowd, zone, on)); accorder(crowd, tenue(crowd));
  }
}
function paraitre(i: number, m: number): void { crowd.monte![i] = m; const k = i - crowd.amb.fin; if (k < ZGENS_N) attente[k] = 1; }
const cadre = new THREE.Frustum(), PV = new THREE.Matrix4(), corps = new THREE.Sphere(new THREE.Vector3(), 1.2);
/** T281 : une zone a plus de passants et de voitures garées qu'on n'en montre. Sont animés et dessinés les ACTIFS passants les plus
 *  proches de la caméra, et jamais au-delà de DORT_M (la portée où une personne ne se lit plus, zones/recul.ts) ; les autres sont absents
 *  (`out` : ni marche ni dessin). MARGE_M d'hystérésis, et ils s'enfoncent ou sortent du sol en MONTEE s. */
export const ACTIFS = 75, DORT_M = 165, MARGE_M = 8;
/** T441 : jamais plus de MONTRES passants montrés à la fois, ceux que la marge retient et ceux qui s'enfoncent compris (98 au plus dans une rue
 *  seule avant, et 8 assis ; à deux rues, 16 assis) : un nouveau attend que l'un d'eux soit parti. */
export const MONTRES = 90;
/** Une voiture garée se dissout sur les FONDU_M derniers mètres de la portée : AUTO_M, ou moins quand les places d'un modèle sont prises. */
export const AUTO_M = 190, FONDU_M = 20;
const loin = new Float64Array(ZGENS_N), tri = new Float64Array((CHARGES_MAX + 2) * ZGENS_N), pose = Array.from({ length: CHARGES_MAX + 1 }, () => new Uint8Array(ZGENS_N)), loinDe = pose.map(() => new Float64Array(ZGENS_N));
/** T441 : la place de réserve à donner à un passant sans place : une vide, sinon celle du dormeur le plus loin au-delà de `lim` ; -1 : aucune.
 *  Jamais celle de qui est assis ou a quitté un siège. */
function placeLibre(lim: number): number {
  const t = tenue(crowd), fin = crowd.amb.fin; let q = -1;
  for (let k = 0; k < ZGENS_N; k++) {
    if (!t.de[k]) return k;
    if (attente[k] && loin[k] > lim && !crowd.assis?.[fin + k] && !retours(crowd).has(fin + k)) { lim = loin[k]; q = k; }
  }
  return q;
}
/** Une image, avant la foule et la flotte : qui paraît, et les voitures garées. */
export function imageVieZone(camera: THREE.Camera, dt: number): void {
  avancerLevers(dt);
  dessinerGarees(camera.position.x, -camera.position.z, dt);
  const m = crowd.monte; if (!la.length || !m) return;
  camera.updateMatrixWorld(); cadre.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const fin = crowd.amb.fin, cx = camera.position.x, cy = -camera.position.z, t = tenue(crowd);
  let n = 0;
  for (let r = 0; r < la.length; r++) pose[r].fill(0);
  for (let k = 0; k < ZGENS_N; k++) {
    const p = t.de[k]; if (!p) { loin[k] = Infinity; continue; }
    const r = la.indexOf(p); if (r >= 0) pose[r][t.qui[k]] = 1;
    tri[n++] = loin[k] = cache?.(crowd.hx[fin + k], crowd.hy[fin + k]) ? CACHE_M : det.hypot(crowd.hx[fin + k] - cx, crowd.hy[fin + k] - cy);
  }
  for (let r = 0; r < la.length; r++) for (let q = 0; q < la[r].liste.length; q++) if (!pose[r][q]) {
    const p = la[r].liste[q]; const x = p.x + p.ux * p.s, y = p.y + p.uy * p.s; tri[n++] = loinDe[r][q] = cache?.(x, y) ? CACHE_M : det.hypot(x - cx, y - cy);
  }
  tri.subarray(0, n).sort();
  const portee = Math.min(DORT_M, n > ACTIFS ? tri[ACTIFS] : DORT_M), lache = Math.min(portee + MARGE_M, n > MONTRES ? tri[MONTRES] : Infinity);
  let montres = 0; for (let k = 0; k < ZGENS_N; k++) if (t.de[k] && !attente[k]) montres++;
  // T441 : à deux rues, un passant à portée mais sans place prend celle d'un autre, hors de portée donc déjà absent
  for (let r = 0; r < la.length; r++) for (let q = 0; q < la[r].liste.length; q++) if (!pose[r][q] && loinDe[r][q] < portee) {
    const k = placeLibre(portee + MARGE_M); if (k < 0) break;
    placer(crowd, fin + k, la[r], q); oublierPassants([fin + k]); paraitre(fin + k, 0); concertView.sol(fin + k); loin[k] = loinDe[r][q];
  }
  for (let k = 0; k < ZGENS_N; k++) {
    const i = fin + k; if (!t.de[k]) continue;
    if (attente[k]) {
      if (loin[k] >= portee || montres >= MONTRES) continue;
      corps.center.set(crowd.hx[i], 0.9 + hauteurPlateau(crowd.hx[i], crowd.hy[i]), -crowd.hy[i]);
      const vu = cadre.intersectsSphere(corps);
      if (vu && loin[k] < APPARAIT_D) continue;
      montres++; attente[k] = 0; crowd.out[i] = 0; m[i] = vu ? 0 : 1;
    } else if (crowd.out[i]) continue;   // sorti de la foule le temps d'un geste
    else if (loin[k] > lache) {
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
  const n0 = cars.length + AI_N + parked.length, ouvertes = enGp() ? [] : rangsGarees();
  for (let i = 0; i < ouvertes.length; i++) {
    const l = ouvertes[i]; if (rangs.some(r => r.l === l)) continue;
    // T702 : la vue lointaine montrait déjà ces voitures, elles y sont dès cette image ;
    // la même rue rouverte pendant que ses voitures repartaient : elles reprennent où elles en étaient
    const k = rangs.findIndex(r => r.l[0].cle === l[0].cle), r: Rang = { l, entree: l[0].vue ? ENTREE_ETALE + ENTREE_S : k < 0 ? 0 : rangs[k].entree, ouverte: true };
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
export const LEVER_S = 0.45, LEVER_HAUT_S = 0.7, LEVER_COTE_S = 1.15;
const lever: ({ dx: number; dy: number; h: number; z: number; R: number; t: number } | undefined)[] = [];
/** Rayon (m) de la margelle où s est assis. */
const rayon = (s: Assis): number => { const [x, y] = OSM_FOUNTAINS[fontaineDe(s)]; return det.hypot(s.x - x, s.y - y); };
/** Le promeneur p vient de quitter le siège s pour se tenir en `ou`. */
export function seLever(p: number, s: Assis, ou: { x: number; y: number }): void { lever[p] = { dx: s.x - ou.x, dy: s.y - ou.y, h: s.h, z: s.levee ?? 0, R: s.levee ? rayon(s) : 0, t: 0 }; }
/** Au-delà (m), la place debout n'est pas droit devant le siège. */
const COTE = 0.05;
const dureeLever = (l: { dx: number; dy: number; h: number; z: number }): number => !l.z ? LEVER_S : Math.abs(l.dy * Math.cos(l.h) - l.dx * Math.sin(l.h)) > COTE ? LEVER_COTE_S : LEVER_HAUT_S;
function avancerLevers(dt: number): void {
  for (let p = 0; p < lever.length; p++) { const l = lever[p]; if (l && (l.t += dt) >= dureeLever(l)) lever[p] = undefined; }
}
/** La pose du promeneur p, pendant qu'il se lève : du siège vers sa place debout. Un coup qui le couche l'emporte sur la pose assise. */
export function poseLever(p: number, q: Pose): Pose {
  const l = lever[p];
  // assis d'une autre façon (un personnage sur son banc, jeu/allures.ts) : sa pose reste
  if (!l) return q;
  const dur = dureeLever(l), u = l.t / dur, c = Math.cos(l.h), n = Math.sin(l.h), av = l.dx * c + l.dy * n, tr = l.dy * c - l.dx * n;
  // T341 : devant une margelle, les mains poussent, les pieds arrivent au sol, puis l'on se redresse ; place prise : on glisse d'abord de côté
  const travers = Math.abs(tr) > COTE, dc = travers ? descenteCote(l.z, u, tr, l.R) : null, d = dc ?? descente(l.z, u), k = chemin(u, travers), kr = d.haute ? d.recul : k.kr, cote = dc?.haute ? dc : null, kt = cote ? cote.kt : k.kt, recul = av * kr - (cote ? cote.creux : 0), m = 1 - u * u * (3 - 2 * u);
  q.x += recul * c - tr * kt * n; q.y += recul * n + tr * kt * c;
  // les jambes marchent vers l'avant ; en glissant assis, elles pendent
  q.speed = Math.max(q.speed, cote ? Math.abs(av) * 6 * cote.v * (1 - cote.v) / (0.6 * dur) : det.hypot(l.dx, l.dy) * 6 * u * (1 - u) / dur);
  if (d.haute) return quitterPierre(q, d);
  if (l.z) q.lift = (q.lift ?? 0) + leveeAssise(l.z, k.kr);
  q.assise = q.tilt ? 0 : m;
  return q;
}
