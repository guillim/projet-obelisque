// L'allure des personnages à caractère dans le jeu (T856b) : à chaque image, qui joue qui (`Caractere.rang`), donc sa tenue, ses gestes,
// ses objets, sa bulle et son bruit. Ce que chacun a de propre est dans personnages/caracteres/ ; rien à changer ici pour en ajouter un.
import * as THREE from 'three';
import { PARLE } from '@shared/comportements/caracteres/etat';
import { epingle, RANGS } from '@shared/comportements/caracteres/postes';
import { hypot } from '@shared/maths';
import { enNoel } from '../decor/noel';
import type { Pose } from '../people';
import { APPUI, type Autour } from '../personnages/caracteres/allure';
import { buildBulle } from '../personnages/caracteres/bulle';
import { aPortee, buildObjets, lecteur } from '../personnages/caracteres/objets';
import { ALLURES } from '../personnages/caracteres/registre';
import { B } from '../personnages/squelette';
import { caracteres } from './caracteres';
import { camera, peds, people, scene, shown, SLOT_PED } from './monde';

const PORTEE_SON = 14;
const bulle = buildBulle(scene), qui = Object.keys(ALLURES).map(Number).filter(n => ALLURES[n].objets), majs: ReturnType<NonNullable<(typeof ALLURES)[number]['objets']>>[] = [], fixes: ReturnType<NonNullable<(typeof ALLURES)[number]['fixes']>>[] = [];
const objets = buildObjets(scene, qui.map(n => a => { majs.push(ALLURES[n].objets!(a)); fixes.push(ALLURES[n].fixes?.(a) ?? (() => {})); })), os = lecteur((i, b, o, r) => people.os(i, b, o, r));
const pres = new Uint8Array(qui.length), enPlace = new Uint8Array(qui.length), dernier = new Int16Array(caracteres.c.length), tete = new THREE.Vector3(), M = new THREE.Matrix4(), repos = new THREE.Vector3(), but = { x: 0, y: 0, z: 0 }, autour: Autour = { s: caracteres, volume: 0 };
const volume = (c: { x: number; y: number }): number => Math.max(0, 1 - hypot(c.x - camera.position.x, c.y + camera.position.z) / PORTEE_SON);

/** Ajoute à la pose du promeneur i le geste du personnage qu'il joue. */
export function poseCaractere(i: number, q: Pose): void {
  if (epingle(i) && !enNoel()) for (const c of caracteres.c) if (c.rang === i) {
    q.carac = c.qui; q.geste = c.geste; q.gesteT = c.tg; q.maintien = APPUI;
    const A = ALLURES[c.qui]; if (!A?.vise) continue;
    q.viseCas = A.vise(c, peds[i], caracteres, but);
    const dx = but.x - q.x, dy = but.y - q.y, ch = Math.cos(q.h), sh = Math.sin(q.h); q.viseX = dx * ch + dy * sh; q.viseZ = dx * sh - dy * ch; q.viseY = but.z;
  }
}
/** Après toutes les poses, caméra placée. */
export function renderAllures(dt: number): void {
  const la = !enNoel();
  for (const r of RANGS) { let h = null; if (la) for (const c of caracteres.c) if (c.rang === r) h = ALLURES[c.qui]?.habit ?? null; people.habiller(SLOT_PED + r, h); }
  for (let k = 0; k < qui.length; k++) {
    const c = caracteres.c[qui[k]], slot = SLOT_PED + c.rang, lot = objets.lots[k]; lot.vider();
    enPlace[k] = la && aPortee(hypot(c.poste.x - camera.position.x, c.poste.y + camera.position.z), enPlace[k] === 1) ? 1 : 0;
    if (enPlace[k]) fixes[k](c);
    const p = la && c.rang >= 0 && shown(c.rang) ? peds[c.rang] : null, corps = p ? people.habille(slot) : -1;
    pres[k] = p && corps >= 0 && aPortee(hypot(p.st.x - camera.position.x, p.st.y + camera.position.z), pres[k] === 1) ? 1 : 0;
    if (!pres[k] || !os.lire(slot)) continue;
    lot.habiller(os, corps, () => people.reposDe(slot)); autour.volume = volume(p!.st); majs[k](c, os, p!, dt, autour);
  }
  objets.fin();
  for (const c of caracteres.c) {
    if (c.geste === dernier[c.qui]) continue; dernier[c.qui] = c.geste;
    if (!la || c.rang < 0 || !ALLURES[c.qui]?.son) continue;
    const v = volume(peds[c.rang].st); if (v > 0) ALLURES[c.qui].son!(c.geste, v);
  }
  const s = la && caracteres.parleur >= 0 ? caracteres.c[caracteres.parleur] : null;
  if (s && s.rang >= 0 && s.phrase >= 0 && shown(s.rang) && people.os(SLOT_PED + s.rang, B.head, M, repos)) { repos.y += 0.2; tete.copy(repos).applyMatrix4(M); bulle.montrer(s.phrase, s.tp, PARLE, tete, camera); }
  else bulle.montrer(-1, 0, 1, tete, camera);
}
