// T64d — le cube arc-en-ciel dans le jeu : la musique et la lumière sur l'horloge du concert, le niveau du son selon la place de
// l'auditeur, qui se trouvait là quand le cube apparaît, et la caméra, que le cube ne cache jamais longtemps.
import { hypot } from '@shared/maths';
import type * as THREE from 'three';
import { CUBE, CUBE_DEMI, cubePose, hauteurCube, horsCube, niveauTechno, sousLAutre, vueCube } from '@shared/cube';
import { SONO } from '@shared/festival';
import { STAGE } from '@shared/concert';
import { WALKER_R } from '@shared/walker';
import { horlogeCube, quandLeCubeArrive } from '../decor/cube';
import { baisserConcert, sourdineTempete } from '../audio';
import { majTechno } from '../techno';
import { cars, peds, walker } from './monde';
import { concertClock } from './foule';
import { imageTempeteA } from './tempete';

const o = { x: 0, y: 0 };
// Promeneurs, voitures partagées et joueur ressortent par la face la plus proche, à l'arrêt, avant que les solides n'arrivent
quandLeCubeArrive(() => {
  for (const p of peds) if (horsCube(p.st.x, p.st.y, WALKER_R + 0.05, o)) { p.st.x = o.x; p.st.y = o.y; p.st.vx = p.st.vy = 0; }
  for (const c of cars) if (horsCube(c.s.x, c.s.y, 2.8, o)) { c.s.x = c.px = o.x; c.s.y = c.py = o.y; c.s.vx = c.s.vy = 0; }
  if (horsCube(walker.x, walker.y, WALKER_R + 0.05, o)) { walker.x = o.x; walker.y = o.y; walker.vx = walker.vy = 0; }
});

/** Une fois par image : (x, y), l'auditeur (à pied ou en voiture). La tempête du campement (jeu/tempete.ts) avance ici, sur la même
 *  horloge, et rend la part qu'elle laisse à la musique. */
export function imageCube(x: number, y: number): void {
  const t = concertClock(), sourdine = imageTempeteA(x, y, t);
  horlogeCube(t);
  const kt = cubePose() ? niveauTechno(hypot(x - CUBE.x, y - CUBE.y), hypot(x - SONO.x, y - SONO.y)) : 0;
  const d = Math.max(0, 1 - hypot(x - STAGE.x, y - STAGE.y) / 60), kc = d * Math.sqrt(d);
  baisserConcert(kt > 0 ? sousLAutre(kc, kt) : 1); sourdineTempete(sourdine);
  majTechno((kc > 0 ? kt * sousLAutre(kt, kc) : kt) * sourdine, t);
}

// --- Caméra : elle entre dans le cube sans rien changer (ses faces ne se dessinent que du dehors : de l'intérieur on voit le joueur
// à travers) ; elle n'est rapprochée, en douceur dans les deux sens, que si un morceau du cube se tient entre elle et lui ---
// PRES : sur le cube la caméra reste à 9,2 m du joueur au plus. La caméra à pied recule avec la hauteur (9,1 m au sommet depuis T160, 10,5 avant : la borne ne sert plus que dans les chutes) et son
// suivi du cap, le même qu'au sol, y déplaçait l'image de 0,41 m par pas à chaque demi-tour.
const VERS = 18, RETOUR = 8, PRES = 9.2;
let recul = 1;
/** T1120 : autour du cube et dessus, la caméra à pied garde sa vue large et centrée (ses mouvements y sont réglés pour elle). */
export const presDuCube = (x: number, y: number): boolean => Math.abs(x - CUBE.x) < CUBE_DEMI + 8 && Math.abs(y - CUBE.y) < CUBE_DEMI + 8 && cubePose();
/** `pos` : la caméra voulue (repère de la scène), déplacée s'il le faut ; (x, y) : le joueur, `pieds` : sa vraie hauteur (m). On juge
 *  sur ses pieds, pas sur le point que la caméra suit (lissé, en retard dans une chute) : dans un saut du sommet ils passent sous
 *  l'arête 0,2 s avant la tête, et la caméra a ce temps d'avance pour venir se loger dans le cube. */
export function cameraCube(pos: THREE.Vector3, x: number, y: number, pieds: number, dt: number): void {
  if (!cubePose() || Math.abs(x - CUBE.x) > CUBE_DEMI + 16 || Math.abs(y - CUBE.y) > CUBE_DEMI + 16) { recul = 1; return; }
  const z = pieds + 0.05, dx = pos.x - x, dy = -pos.z - y, dz = pos.y - z, l = hypot(hypot(dx, dy), dz) || 1, k = Math.min(vueCube(x, y, z, pos.x, -pos.z, pos.y), pieds > 0.5 && hauteurCube(x, y) > 0 ? PRES / l : 1);
  // au plus VERS m/s vers le joueur (0,30 m par pas : pas de coupe), RETOUR m/s pour revenir
  recul = k < recul ? Math.max(k, recul - VERS * dt / l) : Math.min(k, recul + RETOUR * dt / l);
  if (recul < 1) pos.set(x + dx * recul, z + dz * recul, -(y + dy * recul));
}
