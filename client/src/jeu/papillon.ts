// Nuit du festival : la balançoire du papillon (shared/festival-papillon.ts, decor/papillon.ts). Devant l'assise, MONTER devient BALANÇOIRE ;
// assis, POUSSER (ou Espace) donne de l'élan, en rythme ; les ailes suivent la balançoire. DESCENDRE (ou E, Entrée, Échap) : on se relève
// devant l'assise. Comme aux manèges de la foire (jeu/foire.ts), mon personnage simulé reste au sol devant l'assise, à l'abri : seules sa
// pose et la caméra partent avec la balançoire. Rien n'est envoyé : chaque téléphone a sa balançoire, les autres me voient debout devant.
import * as THREE from 'three';
import { flying } from '@shared/balloon';
import { BAL, DEVANT_ASSISE, elan, PAPILLON, PORTIQUE, pasBalancoire, presBalancoire } from '@shared/festival-papillon';
import { look, touchesTenues } from '../input';
import type { Pose } from '../people';
import { viserSujet } from '../decor/efface';
import { body, camera, DT, meBody, walker, wPrev } from './monde';
import { setAbri, setVerrou } from './etat';
import { enEntree, mode, type UsageMonter } from './voiture';
import { lulled } from './calins';
import { busy } from './plaquage';
import { enPassage, monde } from './passage';
import { thud } from '../audio';

let assis = false, pret = false, pousse = false, tenueP = false, tenueD = false, duree = 0, lacet = 0, fov = 60;
export const surBalancoire = () => assis;
/** Pour les tests et les crochets. */
export const etatBalancoire = () => ({ assis, pret, a: +BAL.a.toFixed(3), w: +BAL.w.toFixed(3), aile: +BAL.aile.toFixed(3), elan: +elan(BAL).toFixed(3) });

export function asseoir(): void {
  if (assis) return; assis = true; duree = 0; lacet = 0; fov = camera.fov;
  walker.x = wPrev.x = DEVANT_ASSISE.x; walker.y = wPrev.y = DEVANT_ASSISE.y; walker.h = wPrev.h = PAPILLON.h + Math.PI; walker.vx = walker.vy = 0;
  setAbri(true); setVerrou(true); body.classList.add('balancoire');
}
export function relever(): void {
  if (!assis) return; assis = false; setAbri(false); setVerrou(false); body.classList.remove('balancoire');
  walker.h = wPrev.h = PAPILLON.h; meBody.safe = Math.max(meBody.safe, 1.5); camera.up.set(0, 1, 0);
}
/** POUSSER : retenu jusqu'au pas suivant (la règle du pendule dit si la poussée prend). */
export const pousser = (): void => { if (assis) pousse = true; };

export const usageBalancoire: UsageMonter = {
  pret: () => pret, prend: () => { if (!pret) return false; asseoir(); return true; },
  libelle: () => 'BALANÇOIRE', aria: () => "S'asseoir sur la balançoire du papillon", icone: 'monter',
};

/** Un pas de simulation : la balançoire vit toute la nuit (elle s'arrête d'elle-même quand personne ne pousse). */
export function pasBalancoireJeu(): void {
  pret = false;
  if (monde !== 'nuit') { if (assis) relever(); BAL.a = BAL.w = 0; return; }
  if (!assis) pret = mode === 'foot' && !enPassage() && !enEntree() && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly) && presBalancoire(walker.x, walker.y);
  else if (mode !== 'foot') relever();
  if (assis) {
    duree += DT;
    const p = touchesTenues(['Space']); if (p && !tenueP) pousse = true; tenueP = p;
    const d = touchesTenues(['KeyE', 'Enter', 'Escape']); if (d && !tenueD && duree > 0.5) relever(); tenueD = d;
  }
  if (pasBalancoire(BAL, DT, pousse && assis)) thud(0.18);
  pousse = false;
}

// ---- Pose et caméra
const W = new THREE.Matrix4(), T = new THREE.Matrix4(), R = new THREE.Matrix4(), O = new THREE.Vector3(), V = new THREE.Vector3();
/** La matrice de l'assise (repère du rendu), à l'angle courant. */
function assise(m: THREE.Matrix4): THREE.Matrix4 {
  return m.makeRotationY(PAPILLON.h).setPosition(PAPILLON.x, 0, -PAPILLON.y).multiply(T.makeTranslation(0, PORTIQUE.haut, 0)).multiply(R.makeRotationZ(BAL.a)).multiply(T.makeTranslation(-0.12, -PORTIQUE.corde + 0.04, 0));
}
/** Mon personnage, assis : la racine de son corps est celle de l'assise, face à l'avant. */
export function poseBalancoire(o: Pose): void {
  if (!assis) return; assise(W);
  o.wagon = W; o.assise = 1; o.speed = 0; o.tilt = 0; o.near = true; o.bras = 0.6; o.volant = 0; o.x = W.elements[12]; o.y = -W.elements[14]; o.lift = W.elements[13]; o.floor = 0;
}
/** La caméra de la balançoire : basse, devant, qui regarde le papillon de bas en haut ; le pouce la fait tourner autour. Vrai quand elle a la main. */
export function vueBalancoire(dt: number): boolean {
  if (!assis) return false;
  viserSujet(0, 0, 0, 0, 0, false);
  lacet = Math.max(-1.3, Math.min(1.3, lacet - look.dx * 0.005)); look.dx = look.dy = 0; if (!look.active) lacet += -lacet * Math.min(1, dt * 0.6);
  const c = PAPILLON.h + lacet, d = 12.5, e = elan(BAL);
  O.set(PAPILLON.x, 7.2, -PAPILLON.y);
  camera.position.set(O.x + Math.cos(c) * d, 1.5 + 0.3 * e, O.z - Math.sin(c) * d);
  V.set(O.x, 6.4, O.z); camera.lookAt(V);
  const but = 66 + 4 * e; fov += (but - fov) * Math.min(1, dt * 3); camera.fov = fov; camera.updateProjectionMatrix();
  return false;   // on me voit sur la balançoire
}
