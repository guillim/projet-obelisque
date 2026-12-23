// Lanternon de l'horloge de l'Hôtel de la Marine (T123, B139) : édicule de pierre au faîte du comble du palais est, au pied du mât
// du grand drapeau. Cadran blanc tourné vers la place, deux ailerons couverts de plomb, corniche, couverture cintrée.
// Notre dessin d'après la silhouette réelle, pas un relevé. Un maillage à couleurs de sommets sur la pierre des palais (`vcFlatP` :
// même teinte de soleil, même nuit) : un draw call quand le toit de la Marine est dans le champ. Hors d'atteinte : rien de solide.
import * as THREE from 'three';
import { OSM_REF } from '@shared/map-data';
import { OMBRE_PALAIS, ombrer } from '../facades';
import { box, colored, cyl, type Part, vcFlatP } from './outils';
import type { Decor } from './contexte';

const EST = OSM_REF.north.eastPalace;
/** Pied du lanternon (repère du rendu) : axe du palais est, faîte du comble, à l'aplomb du mât du drapeau (`drapeaux`, palais.ts).
 *  `cadran` : rayon du cadran ; `heure` : aiguilles arrêtées sur l'heure du soleil de la place (fin d'après-midi d'été). */
export const LANTERNON = { x: (EST[0] + EST[1]) / 2, y: 25.55, z: -OSM_REF.north.facadeY - 6, cadran: 0.85, heure: [17, 35] as const };

const PIERRE = 0xe3e0d7, CLAIR = 0xeae7df, PLOMB = 0x767d84, SOMBRE = 0x26282b, BLANC = 0xf1efe8;
/** Le lanternon, pied à l'origine, cadran vers +z (la place). */
export function lanternonGeo(): THREE.BufferGeometry {
  const R = LANTERNON.cadran, YC = 1.72, ZF = 0.95, HAUT = 3.37;
  const demi = (r: number, l: number) => new THREE.CylinderGeometry(r, r, l, 10, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.72, 1);
  const disque = (r: number, z: number) => cyl(r, r, 0.06, 18).rotateX(Math.PI / 2).translate(0, YC, z);
  const aiguille = (l: number, w: number, tour: number) => box(w, l, 0.02, 0, l / 2 - 0.08, 0).rotateZ(-tour * 2 * Math.PI).translate(0, YC, ZF + 0.09);
  const [h, mn] = LANTERNON.heure;
  const P: Part[] = [
    [box(3.6, 0.3, 2.5, 0, 0.15, 0), PLOMB],
    [box(2.5, 2.45, 1.9, 0, 1.525, 0), PIERRE],
    // frise à l'ombre de la corniche (même part de lumière que les ombres cuites des palais)
    [box(2.5, 0.3, 1.9, 0, 2.9, 0), ombrer(PIERRE, OMBRE_PALAIS)],
    [box(2.8, 0.2, 2.2, 0, 3.15, 0), CLAIR], [box(3.0, 0.12, 2.4, 0, 3.31, 0), 0xd9d5cd],
    // couverture cintrée en plomb et son tympan de pierre, collier du mât
    [demi(1.3, 2.2).translate(0, HAUT, 0), PLOMB], [demi(1.12, 0.08).translate(0, HAUT, 1.12), CLAIR],
    [cyl(0.14, 0.2, 0.5, 6, 0, HAUT + 1.05, 0), PLOMB],
    // cadran : cercle sombre, émail blanc, quatre index, deux aiguilles
    [disque(R + 0.13, ZF + 0.03), SOMBRE], [disque(R, ZF + 0.05), BLANC],
    [aiguille(0.5, 0.09, (h % 12 + mn / 60) / 12), SOMBRE], [aiguille(0.76, 0.06, mn / 60), SOMBRE],
  ];
  for (let k = 0; k < 4; k++) P.push([box(0.07, 0.2, 0.02, 0, R - 0.17, 0).rotateZ(k * Math.PI / 2).translate(0, YC, ZF + 0.085), SOMBRE]);
  for (const s of [-1, 1]) P.push(
    [box(0.3, 2.75, 0.1, s * 1.1, 1.675, ZF + 0.04), CLAIR],
    // aileron : massif bas, rampant de plomb qui descend vers l'extérieur
    [box(0.75, 1.25, 1.5, s * 1.62, 0.925, 0), PIERRE], [box(0.4, 0.62, 1.5, s * 1.45, 1.86, 0), PIERRE],
    [box(1.0, 0.1, 1.56).rotateZ(-s * 0.714).translate(s * 1.62, 1.88, 0), PLOMB]);
  return colored(P);
}

/** Lanternon de l'horloge sur le comble de l'Hôtel de la Marine. */
export function lanternon(d: Decor): void {
  d.add(lanternonGeo(), vcFlatP, LANTERNON.x, LANTERNON.y, LANTERNON.z).name = 't123-lanternon';
}
