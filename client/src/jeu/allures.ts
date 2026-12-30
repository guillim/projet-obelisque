// L'allure des personnages à caractère dans le jeu (T856b) : à chaque image, qui joue qui (`Caractere.rang`), donc sa tenue, ses gestes,
// ses objets, sa bulle et son bruit. Ce que chacun a de propre est dans personnages/caracteres/ ; rien à changer ici pour en ajouter un.
import * as THREE from 'three';
import { PARLE } from '@shared/comportements/caracteres/etat';
import { epingle, RANGS } from '@shared/comportements/caracteres/postes';
import { hypot } from '@shared/maths';
import { enNoel } from '../decor/noel';
import type { Pose } from '../people';
import { poseAsseoir } from '../personnages/assis';
import { APPUI, type Autour } from '../personnages/caracteres/allure';
import { buildBulle } from '../personnages/caracteres/bulle';
import { aPortee, buildObjets, lecteur } from '../personnages/caracteres/objets';
import { ALLURES } from '../personnages/caracteres/registre';
import { B } from '../personnages/squelette';
import { caracteres } from './caracteres';
import { creerVelo } from './velo-caractere';
import { camera, peds, people, scene, shown, SLOT_PED } from './monde';

/** Le vélo du seul qui en ait un (T866b). */
const velo = creerVelo();
export const dessinerVelo = velo.dessiner;
const bulle = buildBulle(scene), qui = Object.keys(ALLURES).map(Number).filter(n => ALLURES[n].objets), majs: ReturnType<NonNullable<(typeof ALLURES)[number]['objets']>>[] = [], fixes: ReturnType<NonNullable<(typeof ALLURES)[number]['fixes']>>[] = [];
const objets = buildObjets(scene, qui.map(n => a => { majs.push(ALLURES[n].objets!(a)); fixes.push(ALLURES[n].fixes?.(a) ?? (() => {})); })), os = lecteur((i, b, o, r) => people.os(i, b, o, r));
const sols = Object.keys(ALLURES).map(Number).filter(n => ALLURES[n].sol).map(n => ({ n, tenir: ALLURES[n].sol!(scene) }));
const pres = new Uint8Array(qui.length), enPlace = new Uint8Array(qui.length), dernier = new Int16Array(caracteres.c.length), tete = new THREE.Vector3(), M = new THREE.Matrix4(), repos = new THREE.Vector3(), but = { x: 0, y: 0, z: 0 }, autour: Autour = { s: caracteres, volume: 0 };
const volume = (c: { x: number; y: number }, portee = 14): number => Math.max(0, 1 - hypot(c.x - camera.position.x, c.y + camera.position.z) / portee);

/** Ajoute à la pose du promeneur i le geste du personnage qu'il joue. */
export function poseCaractere(i: number, q: Pose): void {
  if (epingle(i) && !enNoel()) for (const c of caracteres.c) if (c.rang === i) {
    q.carac = c.qui; q.geste = c.geste; q.gesteT = c.tg; q.maintien = APPUI;
    // assis (T865, caracteres/assis.ts) : debout devant son siège pour la simulation, le dessin l'y recule, sans appui debout
    const s = c.siege; if (s && c.assis > 0) { poseAsseoir(q, c.assis, s.x - s.dx, s.y - s.dy, s.z); q.maintien = 0; }
    if (c.velo) velo.poser(q, peds[i], c.velo);
    const A = ALLURES[c.qui]; if (!A?.vise) continue;
    q.viseCas = A.vise(c, peds[i], caracteres, but);
    const dx = but.x - q.x, dy = but.y - q.y, ch = Math.cos(q.h), sh = Math.sin(q.h); q.viseX = dx * ch + dy * sh; q.viseZ = dx * sh - dy * ch; q.viseY = but.z;
  }
}
const champ = new THREE.Frustum(), rond = new THREE.Sphere();
/** Le personnage (à 3 m près) ou ce qui reste à son poste (à 8 m près) est-il dans le champ ? `champ` est refait une fois par image. */
function viser(): void {
  camera.updateMatrixWorld(); champ.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}
function dansLeChamp(q: { x: number; y: number }, r: number): boolean { rond.center.set(q.x, 1, -q.y); rond.radius = r; return champ.intersectsSphere(rond); }
/** Après toutes les poses, caméra placée. */
export function renderAllures(dt: number): void {
  const la = !enNoel(); velo.suivre(dt);
  for (const r of RANGS) { let h = null; if (la) for (const c of caracteres.c) if (c.rang === r) h = ALLURES[c.qui]?.habit ?? null; people.habiller(SLOT_PED + r, h); }
  for (let k = 0; k < qui.length; k++) {
    const c = caracteres.c[qui[k]], slot = SLOT_PED + c.rang, lot = objets.lots[k]; lot.vider();
    enPlace[k] = la && aPortee(hypot(c.poste.x - camera.position.x, c.poste.y + camera.position.z), enPlace[k] === 1) ? 1 : 0;
    if (enPlace[k]) fixes[k](c, dt);
    const p = la && c.rang >= 0 && shown(c.rang) ? peds[c.rang] : null, corps = p ? people.habille(slot) : -1;
    pres[k] = p && corps >= 0 && aPortee(hypot(p.st.x - camera.position.x, p.st.y + camera.position.z), pres[k] === 1) ? 1 : 0;
    if (!pres[k] || !os.lire(slot)) continue;
    lot.habiller(os, corps, () => people.reposDe(slot)); autour.volume = volume(p!.st, ALLURES[c.qui].portee); majs[k](c, os, p!, dt, autour);
  }
  // le maillage commun part entier : un appel de moins quand rien de ce qui est posé n'est en vue
  viser(); let vu = false;
  for (let k = 0; k < qui.length && !vu; k++) { const c = caracteres.c[qui[k]]; vu = (pres[k] === 1 && dansLeChamp(peds[c.rang].st, 3)) || (enPlace[k] === 1 && dansLeChamp(c.poste, 8)); }
  objets.fin(vu);
  for (const q of sols) q.tenir(caracteres.c[q.n], caracteres, la, camera.position, dt);
  for (const c of caracteres.c) {
    if (c.geste === dernier[c.qui]) continue; dernier[c.qui] = c.geste;
    if (!la || c.rang < 0 || !ALLURES[c.qui]?.son) continue;
    const v = volume(peds[c.rang].st, ALLURES[c.qui].portee); if (v > 0) ALLURES[c.qui].son!(c.geste, v);
  }
  const s = la && caracteres.parleur >= 0 ? caracteres.c[caracteres.parleur] : null;
  if (s && s.rang >= 0 && s.phrase >= 0 && shown(s.rang) && people.os(SLOT_PED + s.rang, B.head, M, repos)) { repos.y += 0.2; tete.copy(repos).applyMatrix4(M); bulle.montrer(s.phrase, s.tp, PARLE, tete, camera); }
  else bulle.montrer(-1, 0, 1, tete, camera);
}
