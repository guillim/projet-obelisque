// Monter dans le traîneau du Père Noël (trajectoire et halte : shared/noel.ts ; dessin : decor/traineau.ts). Comme aux manèges de la foire
// (jeu/foire.ts), mon personnage simulé reste au quai, à l'abri ; sa pose et la caméra partent avec l'attelage, pour un tour au-dessus de la place.
import * as THREE from 'three';
import { ARRET, ATTELAGE, depuisArret, HALTE, RENNES, TRAINEAU_T, traineau } from '@shared/noel';
import { flying } from '@shared/balloon';
import { free } from '@shared/actor';
import { hypot } from '@shared/maths';
import { avancerTraineau, enNoel, heureTraineau } from '../decor/noel';
import { viserSujet } from '../decor/efface';
import { hohoho } from '../audio-noel';
import { look, touchesTenues } from '../input';
import type { Pose } from '../people';
import { lulled } from './calins';
import { nowMs, setAbri, setVerrou } from './etat';
import { body, camera, DT, el, meBody, walker } from './monde';
import { busy } from './plaquage';
import { placer } from './biathlon';
import { setAilleurs } from './foire';
import { enEntree, mode, type UsageMonter } from './voiture';
import { t } from './langue';

const SORTIR = ['KeyE', 'Enter', 'Escape'];
let abord = false, change = false, duree = 0, lacet = 0, assiette = 0, fov = 62, yeux = false, tenue = false, parti = false;
const ICI = traineau(0), ou = () => traineau(heureTraineau(nowMs / 1000), 0, ICI);
/** Il est posé, et j'en suis à portée. */
const aPortee = () => enNoel() && depuisArret(heureTraineau(nowMs / 1000)) < ARRET && Math.abs(walker.x - HALTE.x) < 3.4 && Math.abs(walker.y - HALTE.y) < 4;
let quai = false, voile: HTMLElement | null = null; const fondu = (f: () => void): void => { if (change) return; change = true; voile ??= el('fade'); voile.classList.add('on'); setTimeout(() => { f(); change = false; voile!.classList.remove('on'); }, 160); };
/** Monte à bord (tests : sans fondu) ; il repart aussitôt. */
export function monterTraineau(): void {
  if (abord || !enNoel()) return; const u = depuisArret(heureTraineau(nowMs / 1000)); if (u < ARRET - 1.4) avancerTraineau(ARRET - 1.4 - u);
  abord = true; parti = yeux = false; duree = lacet = assiette = 0; fov = camera.fov; walker.vx = walker.vy = 0; placer(HALTE.x + 2.6, HALTE.y - 2, Math.PI); setAbri(true); setVerrou(true); setAilleurs(true); body.classList.add('manege'); body.dataset.manege = '9'; hohoho();
}
export function quitterTraineau(): void { if (!abord) return; abord = false; walker.vx = walker.vy = 0; setAbri(false); setVerrou(false); setAilleurs(false); body.classList.remove('manege'); delete body.dataset.manege; }
export const descendreTraineau = (): void => { if (abord) fondu(quitterTraineau); };
export const vueTraineau_ = (): void => { yeux = !yeux; };
/** Du menu GLISSE : au bord de sa piste, où il arrive dans quelques secondes. */
export function appelerTraineau(): void {
  if (!enNoel() || abord || mode !== 'foot' || !free(meBody) || flying(meBody.fly)) return; const u = depuisArret(heureTraineau(nowMs / 1000)); if (u > ARRET - 5) avancerTraineau(((TRAINEAU_T - 5 - u) % TRAINEAU_T + TRAINEAU_T) % TRAINEAU_T);
  fondu(() => placer(HALTE.x + 3, HALTE.y - 1.2, Math.PI));
}
/** Le bouton MONTER à côté du traîneau posé (inscrit par jeu/actions/patinoire.ts). */
export const usageTraineau: UsageMonter = { pret: () => quai, prend: () => { if (!quai) return false; fondu(monterTraineau); return true; }, libelle: () => t('traineauSeul'), aria: () => t('traineauMonterAria'), icone: 'monter' };

/** Un pas de simulation. */
export function pasTraineau(): void {
  quai = false; if (!enNoel()) { quitterTraineau(); return; }
  if (!abord) {
    quai = mode === 'foot' && !change && !enEntree() && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly) && aPortee();
    // posé, il arrête un corps : la caisse, puis les rennes devant elle
    const s = ou(); if (s.z < 0.4 && mode === 'foot') { const c = Math.cos(s.h), n = Math.sin(s.h), dx = walker.x - s.x, dy = walker.y - s.y, a = dx * c + dy * n, l = dy * c - dx * n, large = a > 2.3 ? 1.15 : 1.05; if (a > -2 && a < 1.9 + RENNES / 2 * ATTELAGE && Math.abs(l) < large) { const p = (l < 0 ? -large : large) - l; walker.x -= n * p; walker.y += c * p; } }
    return;
  }
  if (mode !== 'foot') { quitterTraineau(); return; }
  duree += DT; const u = depuisArret(heureTraineau(nowMs / 1000)); if (u > ARRET + 1) { if (!parti) hohoho(0.8); parti = true; } if (parti && u < ARRET && u > 0.5) descendreTraineau();
  const k = touchesTenues(SORTIR); if (k && !tenue && duree > 0.5) descendreTraineau(); tenue = k;
}

const E = new THREE.Euler(0, 0, 0, 'YZX'), W = new THREE.Matrix4(), T = new THREE.Matrix4(), O = new THREE.Vector3(), V = new THREE.Vector3();
function repere(): THREE.Matrix4 { const s = ou(); return W.makeRotationFromEuler(E.set(s.roulis, s.h, s.pente)).setPosition(s.x, s.z + 0.05 * Math.sin(heureTraineau(nowMs / 1000) * 3) * s.allure, -s.y); }
/** Mon personnage, assis à la gauche du Père Noël. */
export function poseTraineau(o: Pose): void {
  if (!abord) return; repere().multiply(T.makeTranslation(-0.16, 0.44, -0.29)); o.wagon = W; o.assise = 1; o.speed = 0; o.tilt = 0; o.near = true; o.bras = 0; o.volant = 0; o.x = W.elements[12]; o.y = -W.elements[14]; o.lift = W.elements[13]; o.floor = 0;
}
/** La caméra du traîneau ; vrai quand mon corps est caché (vue « yeux »). */
export function vueTraineau(dt: number): boolean {
  if (!abord) return false; viserSujet(0, 0, 0, 0, 0, false);
  lacet -= look.dx * 0.005; assiette = Math.max(-0.9, Math.min(0.9, assiette + look.dy * 0.004)); look.dx = look.dy = 0; if (look.tapes > 0) { look.tapes = 0; if (duree > 0.6) yeux = !yeux; }
  repere(); const s = ICI, h = s.h + lacet, c = Math.cos(h), n = Math.sin(h);
  if (yeux) { O.set(0.05, 1.75, -0.29).applyMatrix4(W); camera.position.copy(O); V.set(O.x + c * 8, O.y - 0.9 - assiette * 6, O.z - n * 8); }
  else { O.set(-0.3, 1.5, 0).applyMatrix4(W); camera.position.set(O.x - c * 5.6 - n * 1.5, Math.max(1.2, O.y + 1.5 + assiette * 3.5), O.z + n * 5.6 - c * 1.5); V.set(O.x + c * 4, O.y - 0.5 - assiette * 1.5, O.z - n * 4); }
  camera.up.set(0, 1, 0); camera.lookAt(V); fov += ((yeux ? 74 : 66 + 5 * s.allure) - fov) * Math.min(1, dt * 3); camera.fov = fov; camera.updateProjectionMatrix(); return yeux;
}
/** Distance de moi au traîneau, à vol d'oiseau (m), et son état : pour les tests. */
export const etatTraineau = () => { const s = ou(); return { abord, quai, parti, u: depuisArret(heureTraineau(nowMs / 1000)), ...s, d: hypot(hypot(s.x - walker.x, s.y - walker.y), s.z) }; };
