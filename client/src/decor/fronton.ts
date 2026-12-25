// Fronton des pavillons d'about des palais nord (T159). Jusque-là un prisme à trois côtés couché sur le flanc (une rotation d'un
// quart de tour au lieu d'un demi-tour, depuis le 16 déc.) : un coin pointant vers l'est au lieu d'un triangle. Ici : un tympan
// dans le plan de la frise, en retrait de deux rampants qui avancent comme la corniche, et un toit à deux pentes jusqu'au comble.
// L'ombre que le rampant ouest porte sur le tympan est cuite en couleurs de sommets pour le soleil de `soleil.ts`, comme les autres
// ombres de la façade (T84) : c'est elle qui fait lire le retrait. Pas de relief sculpté : à la caméra du jeu le tympan fait une
// dizaine de pixels de haut. T164 : cette ombre prend le relevé du mur de la loggia à mi-hauteur (`ombreTympan`). Avec l'ombre
// de mur nue elle se lisait à l'écran 68 / 67 / 71 contre 85 à 97 pour le mur de la loggia et 92 à 95 pour le haut des fûts : un
// triangle anthracite sous le ciel. Le tympan regarde la place au-dessus d'une corniche en plein soleil, qui lui renvoie sa lumière
// comme le sol de la loggia à son mur.
import * as THREE from 'three';
import { OMBRE_FACADE, type Monde } from '../soleil';
import { LOGGIA, ombreLoggia, ombrer } from '../facades';
import type { Part } from './outils';

/** Demi-largeur à la base (celle de la corniche du portique), flèche (1 pour 4,5 : la pente classique des frontons de la place),
 *  saillie des rampants devant le tympan, leur épaisseur, leur profondeur (celle de la corniche qui les porte). */
export const FRONTON = { demi: 7.5, fleche: 3.3, saillie: 0.7, rampant: 0.45, prof: 2.5, pierre: 0xe3e0d7, moulure: 0xe7e4dc, plomb: 0x8b9096 };

const tris = (p: number[]): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };

/** Part de lumière que le tympan garde dans l'ombre des rampants : celle du mur de la loggia à mi-hauteur (ombre de mur × 1,5). */
export const ombreTympan = (monde: Monde = 'jour'): [number, number, number] => ombreLoggia((LOGGIA.bas + LOGGIA.haut) / 2, monde);

/** Partie du tympan au soleil, dans son plan (x depuis l'axe, y depuis la base) : le tympan décalé de l'ombre que portent les
 *  rampants (`saillie` m devant lui), recoupé par sa base. Un triangle, dont le sommet est sous le faîte et à l'est. */
export function tympanAuSoleil(): [number, number][] {
  const { demi: d, fleche: f, saillie: s } = FRONTON, ex = OMBRE_FACADE.est * s, bas = OMBRE_FACADE.bas * s, p = f / d;
  return [[-d + ex + bas / p, 0], [d + ex - bas / p, 0], [ex, f - bas]];
}

/** Les pièces d'un fronton : axe en x, base à la hauteur y (dessus de la corniche), tympan dans le plan z, toit jusqu'à zFond. */
export function frontonParts(x: number, y: number, z: number, zFond: number, monde: Monde = 'jour'): Part[] {
  const { demi: d, fleche: f, saillie: s, rampant: e, prof } = FRONTON, a = Math.atan2(f, d), ca = Math.cos(a), sa = Math.sin(a);
  const [l1, l2, l3] = tympanAuSoleil(), W = [-d, 0], E = [d, 0], A = [0, f];
  const P = (q: number[], zz = z) => [x + q[0], y + q[1], zz];
  const ombre = [[W, l1, l3], [W, l3, A], [A, l3, E], [l3, l2, E]].flat().flatMap(q => P(q));
  // rampants : deux dalles couchées sur les pentes, prolongées au faîte pour s'y recouper (sans cela, une encoche en V)
  const L = Math.hypot(d, f), plus = e * sa / ca, zr = z + s - prof / 2, zArr = z + s - prof;
  const dalle = (c: number) => new THREE.BoxGeometry(L + plus, e, prof).rotateZ(-c * a)
    .translate(x + c * ((L - plus) / 2 * ca + e / 2 * sa), y + f - (L - plus) / 2 * sa + e / 2 * ca, zr);
  // toit derrière les rampants : deux pentes de plomb qui vont mourir dans le comble
  const pente = (c: number) => { const b = [c * d, 0], q = [P(b, zArr), P(A, zArr), P(A, zFond), P(b, zFond)]; return (c > 0 ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]]).flat(); };
  return [[tris([l1, l2, l3].flatMap(q => P(q))), FRONTON.pierre], [tris(ombre), ombrer(FRONTON.pierre, ombreTympan(monde))],
    [dalle(1), FRONTON.moulure], [dalle(-1), FRONTON.moulure], [tris([...pente(1), ...pente(-1)]), FRONTON.plomb]];
}
