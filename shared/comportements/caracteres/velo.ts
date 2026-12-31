// Rouler sur une piste (T866) : vitesse de vélo, demi-tour sur place, arrêt net. La conduite appelle l'une de ces fonctions à chaque pas ;
// le pas commun (pas.ts) mène le corps, un piéton comme un autre. Le dessin lit `Caractere.velo`, et `p.phase` et `p.amp` pour le pédalier.
import * as det from '../../maths';
import type { Ped } from '../../peds';
import { cap, type Caractere, ecart, PAS, va } from './etat';

export const SANS_VELO = 0, EN_SELLE = 1, POUSSE = 2;
/** La piste au sud de l'obélisque (BIKE_LANES[0], client/src/decor/sol-texture.ts) ; y : où passe sa roue. */
export const PISTE = { x0: -55, x1: 35, y: -21.9 } as const;
export const V_VELO = 4.5;               // m/s
const ROULANT = 1;                       // m/s : lancé, il ne fait demi-tour que si le but est derrière lui
const DERRIERE = 1.6, DANS_L_AXE = 0.2;  // rad

/** Arrêt net : la cible sous ses pieds, il freine de toute sa force (7 m/s², soit 1,5 m depuis V_VELO). */
export function freiner(c: Caractere, p: Ped): void { va(c, p.st.x, p.st.y); }
/** En selle jusqu'à (x, y) ; le but dans le dos, il s'arrête et pivote d'abord. */
export function rouler(c: Caractere, p: Ped, x: number, y: number): void {
  c.velo = EN_SELLE; c.allure = V_VELO;
  const vers = cap(p, x, y);
  if (det.hypot(x - p.st.x, y - p.st.y) > 0.5 && ecart(p.st.h, vers) > (det.hypot(p.st.vx, p.st.vy) > ROULANT ? DERRIERE : DANS_L_AXE)) { c.face = vers; freiner(c, p); return; }
  va(c, x, y);
}
/** Descendu, il pousse son vélo à son pas jusqu'à (x, y). */
export function pousser(c: Caractere, x: number, y: number): void { c.velo = POUSSE; c.allure = PAS; va(c, x, y); }
