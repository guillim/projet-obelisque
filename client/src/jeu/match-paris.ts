// T1400 : Paris caché pendant le match, puis remis à l'identique. Rien ne regroupe la ville : tout est enfant direct de la scène. On y éteint donc
// chaque objet, sauf les lumières, le ciel, les personnes (leurs maillages servent aux joueurs ; marqués `corps` par monde.ts) et ce que le
// match apporte. Même scène, mêmes lumières, même brume : aucun nouveau programme.
import * as THREE from 'three';
import { camera, scene } from './monde';

/** Ce que chaque objet caché était, ou voudrait être : ce qui s'allume pendant le match le restera à la sortie. */
const voulu = new Map<THREE.Object3D, boolean>();
let garder: readonly THREE.Object3D[] = [], voute: THREE.Object3D | null = null, caches = false;
const ouVoute = new THREE.Vector3();
// `match-dos`, `match-ombres` : les noms et numéros des maillots, les ombres des joueurs, que match/corps.ts ajoute à la scène
const garde = (o: THREE.Object3D): boolean => (o as THREE.Light).isLight === true || o === voute || o.userData.corps === true || garder.includes(o) || o.name === 'match-dos' || o.name === 'match-ombres';

/** `apporte` : les groupes du match, déjà dans la scène. */
export function cacherParis(apporte: readonly THREE.Object3D[]): void {
  if (caches) return;
  caches = true; garder = apporte; voute = scene.getObjectByName('ciel') ?? null; if (voute) ouVoute.copy(voute.position);
  balayer();
}
/** À chaque image : ce qui est arrivé ou s'est rallumé depuis s'éteint aussi (un lieu en chantier, un effet), et le ciel suit la caméra. */
export function balayer(): void {
  if (!caches) return;
  const l = scene.children;
  for (let i = 0; i < l.length; i++) { const o = l[i]; if (garde(o)) continue; if (o.visible || !voulu.has(o)) { voulu.set(o, o.visible); o.visible = false; } }
}
export function suivreCiel(): void { if (caches) voute?.position.set(camera.position.x, ouVoute.y, camera.position.z); }
export function rendreParis(): void {
  if (!caches) return;
  for (const [o, v] of voulu) o.visible = v;
  // imageDesZones ne replace la voûte que si une zone a été ouverte
  voute?.position.copy(ouVoute);
  voulu.clear(); garder = []; voute = null; caches = false;
}
