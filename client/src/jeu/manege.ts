// Nuit du festival : le manège de l'obélisque, qui ne tourne que si l'on pédale (shared/festival-manege.ts, decor/festival.ts). Devant un
// des huit vélos fixes, MONTER devient MANÈGE ; en selle, PÉDALER (tenu) ou Espace (tenue) donne de l'effort : la couronne démarre lentement,
// prend de la vitesse, ralentit et s'arrête quand on lâche. DESCENDRE (ou E, Entrée, Échap). Mon personnage reste sur son vélo, à l'abri ;
// sa pose est celle du vélo du parc (personnages/selle.ts), pédalier au rythme de l'effort. Chaque téléphone a son manège.
import * as THREE from 'three';
import { flying } from '@shared/balloon';
import { G_VELO } from '@shared/montures';
import { elanManege, pasManege, POSTES, presPoste, RIDE } from '@shared/festival-manege';
import { look, touchesTenues } from '../input';
import type { Pose } from '../people';
import { viserSujet } from '../decor/efface';
import { body, camera, DT, meBody, walker, wPrev } from './monde';
import { setAbri, setVerrou } from './etat';
import { enEntree, mode, type UsageMonter } from './voiture';
import { lulled } from './calins';
import { busy } from './plaquage';
import { enPassage, monde } from './passage';

let poste = -1, pret = -1, tenuB = false, tenueD = false, duree = 0, lacet = 0, fov = 60, jauge = -1;
export const surManege = () => poste >= 0;
/** Ce que je fais : en selle, je pédale si le bouton ou Espace est tenu. */
const pedale = () => poste >= 0 && (tenuB || touchesTenues(['Space']));
/** Pour les tests et les crochets. */
export const etatManege = () => ({ poste, pret, pedale: pedale(), a: +RIDE.a.toFixed(3), w: +RIDE.w.toFixed(4), effort: +RIDE.effort.toFixed(3), chaise: +RIDE.chaise.toFixed(3), elan: +elanManege(RIDE).toFixed(3) });

export function enSelle(k: number): void {
  if (poste >= 0 || k < 0) return; const p = POSTES[k]; poste = k; duree = 0; lacet = 0; fov = camera.fov; tenuB = false;
  walker.x = wPrev.x = p.x; walker.y = wPrev.y = p.y; walker.h = wPrev.h = p.h; walker.vx = walker.vy = 0;
  setAbri(true); setVerrou(true); body.classList.add('pedalier');
}
export function descendre(): void {
  if (poste < 0) return; const p = POSTES[poste]; poste = -1; tenuB = false; setAbri(false); setVerrou(false); body.classList.remove('pedalier');
  walker.x = wPrev.x = p.x - 0.75 * Math.sin(p.h); walker.y = wPrev.y = p.y + 0.75 * Math.cos(p.h);   // à côté du vélo
  meBody.safe = Math.max(meBody.safe, 1.5); camera.up.set(0, 1, 0);
}
/** Le bouton PÉDALER : tenu, on pédale ; lâché, on s'arrête. */
export const tenirPedale = (on: boolean): void => { tenuB = on && poste >= 0; };

export const usageManege: UsageMonter = {
  pret: () => pret >= 0, prend: () => { if (pret < 0) return false; enSelle(pret); return true; },
  libelle: () => 'MANÈGE', aria: () => 'Prendre un vélo du manège, pour le faire tourner', icone: 'monter',
};

/** Un pas de simulation : le manège vit toute la nuit, mais ne tourne que de l'effort des cyclistes. */
export function pasManegeJeu(): void {
  pret = -1;
  if (monde !== 'nuit') { if (poste >= 0) descendre(); RIDE.w = RIDE.effort = 0; return; }
  if (poste < 0) { if (mode === 'foot' && !enPassage() && !enEntree() && !lulled() && !busy() && meBody.down <= 0 && meBody.stag <= 0 && !flying(meBody.fly)) pret = presPoste(walker.x, walker.y); }
  else if (mode !== 'foot') descendre();
  if (poste >= 0) {
    duree += DT;
    const d = touchesTenues(['KeyE', 'Enter', 'Escape']); if (d && !tenueD && duree > 0.5) descendre(); tenueD = d;
  }
  pasManege(RIDE, DT, pedale() ? 1 : 0);
  // la jauge du bouton : l'élan de la couronne (réécrite seulement quand elle change)
  const e = Math.round(elanManege(RIDE) * 50) / 50; if (e !== jauge) { jauge = e; body.style.setProperty('--elan-manege', String(e)); }
}

/** Ma pose en selle : celle du vélo du parc, le pédalier au rythme de l'effort. */
export function poseManege(o: Pose): void {
  if (poste < 0) return;
  o.trott = 1; o.trottGenre = G_VELO; o.trottPhase = RIDE.phase; o.trottRoulis = 0; o.trottTangage = 0; o.speed = 0; o.emo = undefined; o.selfie = undefined; o.hold = false;
}

// ---- Caméra : devant moi et de côté, basse, vers le socle : on voit son vélo, l'obélisque et la couronne qui passe au-dessus
const V = new THREE.Vector3();
/** Vrai quand elle a la main (rendu.ts). */
export function vueManege(dt: number): boolean {
  if (poste < 0) return false;
  viserSujet(0, 0, 0, 0, 0, false);
  lacet = Math.max(-1.4, Math.min(1.4, lacet - look.dx * 0.005)); look.dx = look.dy = 0; if (!look.active) lacet += -lacet * Math.min(1, dt * 0.6);
  const p = POSTES[poste], c = p.h + 0.5 + lacet, d = 5.4, e = elanManege(RIDE);
  camera.position.set(p.x + Math.cos(c) * d, 1.2 + 0.25 * e, -(p.y + Math.sin(c) * d));
  V.set(p.x * 0.7, 3.6, -p.y * 0.7); camera.lookAt(V);
  const but = 70 + 5 * e; fov += (but - fov) * Math.min(1, dt * 3); camera.fov = fov; camera.updateProjectionMatrix();
  return false;   // on me voit sur mon vélo
}
