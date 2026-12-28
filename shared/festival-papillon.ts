// Nuit du festival (shared/festival-papillon.ts) : le papillon à balançoire. Un grand papillon de rubans lumineux debout sur un portique ; dessous, une balançoire.
// Ses ailes ne battent que si quelqu'un se balance : l'angle de la balançoire les mène, avec le retard d'une lourde mécanique. Ici, sans
// rendu ni hasard : la place, les solides, le pendule, le couplage des ailes. Pièce originale, inspirée de l'idée d'un papillon de LED
// animé par une balançoire, sans reprendre aucune œuvre existante.
import * as det from './maths';
import { SOLIDS, STATICS, type SolidShape } from './world';

/** Sur le large trottoir du sud, côté Seine (hors des vues de nuit les plus chargées, hors des voies, loin des autres pièces) ;
 *  `h` : cap de la face avant (vers la place, au nord). */
export const PAPILLON = { x: 33, y: -160, h: Math.PI / 2 };
/** Portique : traverse à `haut` m, pieds en A à ±`pied` m (avant, arrière) et ±`large` m (côtés). Balançoire : corde `corde` m,
 *  assise à ±`demi` m de large. Papillon : corps de `bas` à `tete` m, ailes de `envergure` m de chaque côté. */
export const PORTIQUE = { haut: 5, pied: 1.7, large: 3.2, corde: 4.35, demi: 0.55, bas: 5.5, tete: 11.6, envergure: 6.8, centreAile: 8.4 };

/** Du repère de la pièce (u vers l'avant, v vers la gauche) au monde. */
export function versMonde(u: number, v: number, dans: { x: number; y: number }): { x: number; y: number } {
  const c = det.cos(PAPILLON.h), s = det.sin(PAPILLON.h);
  dans.x = PAPILLON.x + c * u - s * v; dans.y = PAPILLON.y + s * u + c * v; return dans;
}
/** Où l'on se tient pour s'asseoir : devant l'assise, au sol ; on peut s'asseoir à moins de PORTEE_BAL m. */
export const DEVANT_ASSISE = versMonde(0.9, 0, { x: 0, y: 0 }), ASSISE_SOL = versMonde(0, 0, { x: 0, y: 0 });
export const PORTEE_BAL = 1.6;
export const presBalancoire = (x: number, y: number) => det.hypot(x - DEVANT_ASSISE.x, y - DEVANT_ASSISE.y) < PORTEE_BAL;

// Solides : les quatre pieds du portique (posés et retirés avec la nuit, comme les pièces du festival)
const PIEDS: SolidShape[] = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => {
  const p = versMonde(a * PORTIQUE.pied, b * PORTIQUE.large, { x: 0, y: 0 });
  return { kind: 'circle', x: +p.x.toFixed(3), y: +p.y.toFixed(3), r: 0.22, tag: 'papillon', z: PORTIQUE.haut };
});
export const SOLIDES_PAPILLON: readonly SolidShape[] = PIEDS;
/** Pose ou retire les pieds du portique. Sans effet si c'est déjà fait. */
export function poserPapillon(on: boolean): void {
  for (const c of PIEDS) for (const liste of [STATICS, SOLIDS] as SolidShape[][]) { const i = liste.indexOf(c); if (on && i < 0) liste.push(c); else if (!on && i >= 0) liste.splice(i, 1); }
}

// ---- Le pendule et les ailes
/** `a` : angle de la balançoire (rad, positif vers l'avant) ; `w` : sa vitesse ; `aile` : repli de chaque aile (rad, 0 : à plat) ;
 *  `repos` : s avant la prochaine poussée permise. */
export interface Balancoire { a: number; w: number; aile: number; repos: number }
/** Frottement (1/s) : sans poussée, l'élan se perd de moitié en ~8 s. Poussée : vitesse ajoutée (rad/s), au plus une toutes les
 *  `repos` s ; l'angle ne dépasse pas `max`. */
export const PENDULE = { g: 9.81, frotte: 0.17, pousse: 0.55, repos: 0.35, max: 1.0 };
/** Ailes : repli au repos (`milieu`), de combien l'angle de la balançoire les ouvre ou les ferme (`gain` par rad), bornes, et retard
 *  de la mécanique (s). Vers l'avant, elles s'ouvrent ; vers l'arrière, elles se ferment. */
export const AILE = { milieu: 0.62, gain: 0.72, min: 0.08, max: 1.2, retard: 0.24 };
export const balancoireNeuve = (): Balancoire => ({ a: 0, w: 0, aile: AILE.milieu, repos: 0 });
/** La balançoire de la nuit, la même pour le décor et pour le jeu (chaque téléphone a la sienne). */
export const BAL: Balancoire = balancoireNeuve();
/** Un pas de `dt` s ; `pousse` : on pousse pendant ce pas (sans effet pendant le repos). Rien n'est alloué. Rend vrai si la poussée a pris. */
export function pasBalancoire(b: Balancoire, dt: number, pousse: boolean): boolean {
  let pris = false;
  b.repos = Math.max(0, b.repos - dt);
  if (pousse && b.repos <= 0) {
    // dans le sens où l'on va (vers l'avant si l'on est arrêté), plus fort près du bas de la course
    b.w += (b.w < 0 ? -1 : 1) * PENDULE.pousse * (0.4 + 0.6 * det.cos(b.a)); b.repos = PENDULE.repos; pris = true;
  }
  const L = PORTIQUE.corde;
  b.w += (-(PENDULE.g / L) * det.sin(b.a) - PENDULE.frotte * b.w) * dt;
  b.a += b.w * dt;
  if (b.a > PENDULE.max) { b.a = PENDULE.max; if (b.w > 0) b.w *= -0.3; } else if (b.a < -PENDULE.max) { b.a = -PENDULE.max; if (b.w < 0) b.w *= -0.3; }
  if (Math.abs(b.a) < 1e-5 && Math.abs(b.w) < 1e-5) b.a = b.w = 0;
  const cible = Math.min(AILE.max, Math.max(AILE.min, AILE.milieu - AILE.gain * b.a));
  b.aile += (cible - b.aile) * (1 - Math.exp(-dt / AILE.retard));
  return pris;
}
/** Élan (0..1) : de combien la balançoire est lancée (énergie rapportée à celle d'une course de `max`). Les lumières s'en servent. */
export function elan(b: Balancoire): number {
  const k = PENDULE.g / PORTIQUE.corde, e = 0.5 * b.w * b.w + k * (1 - det.cos(b.a)), m = k * (1 - det.cos(PENDULE.max));
  return Math.min(1, e / m);
}
