// Les feuilles de records au dos des cabines (T775), branchées sur le tableau, la caméra et mon corps. Règles : jeu/feuilles-plan.ts ;
// peinture : decor/feuille-records.ts.
import * as THREE from 'three';
import { flying, holding } from '@shared/balloon';
import { hypot } from '@shared/maths';
import { CABINE_DEMI, TOUTES_CABINES } from '@shared/passage';
import { FEUILLE_Y, FEUILLES } from '../decor/feuille-records';
import { stick } from '../input';
import { duree } from './biathlon';
import { lulled, posing, remoteVisuals } from './calins';
import { acts } from './coups';
import { footYaw, lerpAngle, nowMs, setFootYaw, verrou } from './etat';
import { monSelfie } from './emoticones';
import { AFFICHEES, appuyer, auDos, avancer, contenu, COTE, doux, lecture, pasLecture, PRES, RECUL_LECTURE, visible } from './feuilles-plan';
import { camera, meBody, PED_N, people, peds, shown, SLOT_PED, walker } from './monde';
import { busy } from './plaquage';
import { envois } from './records';
import { remotes } from './reseau';
import { enTrott } from './trottinette';
import { enEntree, mode } from './voiture';
import { net } from '../net';

const epreuves = AFFICHEES.flatMap(a => a.epreuves.map(id => ({ i: a.i, id }))), vus: unknown[] = epreuves.map(() => null);
/** Repeint au plus une feuille : `meilleurs` rend la même liste tant que le tableau n'est pas remplacé, et `ecrire` ne fait rien à contenu égal. */
function rafraichir(): boolean {
  for (const { i } of AFFICHEES) {
    let neuf = false; epreuves.forEach((e, k) => { if (e.i === i && vus[k] !== envois.meilleurs(e.id)) { vus[k] = envois.meilleurs(e.id); neuf = true; } });
    if (neuf && FEUILLES.get(i)?.ecrire(contenu(i, id => envois.meilleurs(id), duree))) return true;
  }
  return false;
}
// au chargement, le tableau gardé par le téléphone (ou des lignes vides) : les toiles partent au GPU avec le reste du décor
while (rafraichir());

const q = lecture(), P = new THREE.Vector3(), V = new THREE.Vector3(), place = { s: 0, l: 0 }, lui = { s: 0, l: 0 };
/** À chaque pas : `paris`, la place de jour ; ailleurs, ou pendant un passage, ni feuille ni lecture. */
export function pasFeuilles(paris: boolean): void {
  rafraichir();
  for (const { i } of AFFICHEES) { const f = FEUILLES.get(i); if (f) f.maille.visible = paris && visible(i, camera.position.x, -camera.position.z, f.maille.visible); }
  if (!paris || verrou || mode !== 'foot') { oublierLecture(); return; }
  pasLecture(q, walker.x, walker.y, footYaw, !enEntree() && !enTrott() && !busy() && !lulled() && (posing.get(net.id) ?? 0) <= nowMs && !acts.has(net.id) && meBody.down <= 0 && meBody.stag <= 0
    && !flying(meBody.fly) && !holding(meBody.fly) && monSelfie().geste < 0, hypot(stick.x, stick.y) > 0.15);
}
export const regarder = (): void => appuyer(q);

/** Après la vue de jeu à pied : la caméra va lire la feuille ou en revient. Vrai si je suis dans l'image et ne dois pas être dessiné. */
export function cameraLecture(cam: THREE.Vector3, vise: THREE.Vector3, x: number, y: number, dt: number): boolean {
  avancer(q, dt); if (q.k <= 0) return false;
  const c = TOUTES_CABINES[q.i], k = doux(q.k), ux = Math.cos(c.h), uy = Math.sin(c.h), d = CABINE_DEMI + RECUL_LECTURE, z = FEUILLE_Y + (FEUILLES.get(q.i)?.maille.parent?.position.y ?? 0);
  // la vue de jeu se range derrière moi, face à la feuille : en repartant, le stick et l'image sont d'accord
  if (q.ouverte) setFootYaw(lerpAngle(footYaw, c.h, Math.min(1, dt * 4)));
  cam.lerp(P.set(c.x - ux * d, z, -(c.y - uy * d)), k); vise.lerp(V.set(c.x, z, -c.y), k);
  auDos(q.i, cam.x, -cam.z, place);
  const gene = (px: number, py: number): boolean => { auDos(q.i, px, py, lui); return hypot(cam.x - px, -cam.z - py) < PRES || (q.k > 0.6 && lui.s > 0 && lui.s < place.s + 0.4 && Math.abs(lui.l) < COTE); };
  for (let i = 0; i < PED_N; i++) if (shown(i) && gene(peds[i].st.x, peds[i].st.y)) people.hide(SLOT_PED + i);
  for (const r of remotes) { const v = remoteVisuals.get(r.id); if (v && gene(r.x, r.y)) people.hide(v.slot); }
  return gene(x, y);
}
/** Hors du mode à pied, ailleurs, pendant un passage : rien ne reste en suspens. */
export function oublierLecture(): void { q.offerte = -1; q.ouverte = false; q.k = 0; }
/** État du bouton et de la caméra ; feuilles dessinées. */
export const etatFeuilles = () => ({ ...q, vues: AFFICHEES.filter(a => FEUILLES.get(a.i)?.maille.visible).map(a => a.i) });
