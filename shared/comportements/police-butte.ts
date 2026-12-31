// Les données des policiers de la Butte (T1247) : leurs rondes sur les voies ouvertes du lieu `butte`, les endroits de la chasse et les
// amendes pour rire. La règle est dans police.ts, qui ne sait rien de ce lieu. Cotes dans le repère du plan (`tools/lieux/commun/butte_plan.py` :
// u vers la droite, v vers la basilique), converties ici dans le monde.
import * as det from '../maths';
import type { LieuPolice } from './police';

const CAP = 30.25 * Math.PI / 180, C = det.cos(CAP), S = det.sin(CAP), OX = 526, OY = 2639;
/** Un point du plan de la butte dans le monde. */
export const enMonde = (u: number, v: number): { x: number; y: number } => ({ x: OX + u * C - v * S, y: OY + u * S + v * C });
const ronde = (u0: number, v0: number, u1: number, v1: number) => { const a = enMonde(u0, v0), b = enMonde(u1, v1); return { ax: a.x, ay: a.y, bx: b.x, by: b.y }; };

/** Sous les dernières marches, au bas de l'escalier du parvis : le portillon de départ. */
export const PORTILLON = { ...enMonde(3, 146), r: 2.5 };
/** Au pied de la butte, place Saint-Pierre : là où la chasse commence et où l'on est rendu après le carton, face à la butte. */
export const PIED_BUTTE = { ...enMonde(11, -44), h: Math.PI / 2 + CAP };

/** Aucune somme réelle ni nom : du comique. Le branchement les traduira (jeu/textes.ts), dans le même ordre. */
export const AMENDES: readonly string[] = [
  'SKI HORS-PISTE EN AGGLOMÉRATION : 11 €',
  'DÉFAUT DE FORFAIT : 3 CROISSANTS',
  'CHASSE-NEIGE SANS PERMIS : 7 €',
  'BÂTONS MAL RANGÉS : 2 BOUTONS',
  'BONNET NON DÉCLARÉ : 4 €',
  'NEIGE FRAÎCHE PIÉTINÉE : 1 FLOCON',
  'EXCÈS DE FLOCONS : 9 €',
  'TÉLÉSIÈGE FANTÔME : 1 ÉCHARPE',
];

/** Cinq rondes ; les trois premières restent quand ils ne sont plus que trois. Aucune ne traverse la piste de ski (u de 3,4 à 16,6 de
 *  v -21,5 à 144,5, fermée aux marcheurs pendant la neige, shared/neige-butte.ts) : chacune reste d'un côté. */
export const BUTTE_POLICE: LieuPolice = {
  rondes: [
    // la terrasse au-dessus du parterre, côté ouest
    ronde(-12, 48, 2, 48),
    // la rue du Cardinal-Dubois, sous le portillon
    ronde(-18, 122, 2, 124),
    // la rue Foyatier
    ronde(-56, 40, -56, 80),
    // la terrasse sous le grand mur, côté ouest
    ronde(-20, 86, 2, 86),
    // le bas du square, côté est
    ronde(18, 6, 28, 6),
  ],
  amendes: AMENDES.length,
};
