// T1400 : le pas et l'image du match, à la place de ceux de Paris (une ligne en tête de `step` et de `render`). Socle : la caméra de côté et
// l'ordre du tracé ; la partie D (T1399) y ajoute plans rapprochés, ralentis et pause. Rien n'est alloué par image.
import * as THREE from 'three';
import { pasMatch } from '@shared/match';
import { SITE, TERRAIN, type Manche } from '@shared/match-types';
import { sonsDuPas } from '../audio-match';
import { jumeler } from '../decor/devant';
import { look, readStick } from '../input';
import type { BallonVue, CorpsMatch, Parc } from '../match/types';
import { nowMs } from './etat';
import { leMatch } from './match-etat';
import { balayer, suivreCiel } from './match-paris';
import { donnerTraits } from './match-traits';
import { camera, people, renderer, scene, world } from './monde';

/** Ce que l'entrée a monté (match-entree.ts). */
export interface Plateau { parc: Parc; corps: CorpsMatch; ballon: BallonVue }
let plateau: Plateau | null = null, fovAvant = 0, images = 0, suivi = 0;
const manche: Manche = { x: 0, y: 0 }, vers = new THREE.Vector3();
// caméra : recul et hauteur (m), champ, avance du regard devant le ballon et marge au bout du terrain (m), rappel (1/s)
const RECUL = 26, HAUT = 14, FOV = 30, AVANCE = 3.5, BOUT = 14, RAPPEL = 3;

export function ouvrirVue(p: Plateau): void { plateau = p; images = 0; suivi = AVANCE; fovAvant = camera.fov; camera.fov = FOV; camera.updateProjectionMatrix(); }
/** Rend ce qui était monté, à libérer. */
export function fermerVue(): Plateau | null {
  const p = plateau; if (!p) return null;
  plateau = null; camera.fov = fovAvant; camera.updateProjectionMatrix(); return p;
}
/** Images du match tracées depuis l'entrée. */
export const imagesMatch = (): number => images;

export function pasDuMatch(): void {
  const m = leMatch()!, s = readStick(), n = Math.max(1, Math.sqrt(s.x * s.x + s.y * s.y));
  manche.x = s.x / n; manche.y = s.y / n;
  donnerTraits(m); pasMatch(m, manche); sonsDuPas(m);
}
export function imageMatch(alpha: number, dt: number): void {
  const m = leMatch()!, p = plateau!, b = m.balle, t = nowMs / 1000;
  // le glissé de caméra ne sert qu'à Paris : accumulé, il la ferait tourner d'un coup à la sortie
  look.dx = look.dy = 0; balayer();
  const bx = b.px + (b.x - b.px) * alpha, by = b.py + (b.y - b.py) * alpha, max = TERRAIN.demiL - BOUT;
  suivi += (Math.max(-max, Math.min(max, bx + AVANCE)) - suivi) * (images ? 1 - Math.exp(-RAPPEL * dt) : 1);
  const x = SITE.x + suivi, y = SITE.y + by * 0.6;
  camera.position.set(x, HAUT, -(y - RECUL)); camera.lookAt(vers.set(x, 1, -y)); camera.updateMatrixWorld();
  suivreCiel(); world.update(t, x, y); balayer();
  p.parc.image(t, dt); p.corps.poser(m, alpha, dt, t); p.ballon.image(m, alpha, camera);
  people.commit(camera.position.x, camera.position.z, camera);
  jumeler(renderer, camera, scene); renderer.render(scene, camera); images++;
}
