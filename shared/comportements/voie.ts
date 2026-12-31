// T242 (B433) : avant d'envoyer un promeneur quelque part (file du camion, monument, passage, flânerie), on joue sa marche à blanc,
// avec les poussées mêmes du décor et du mobilier : il contourne un mât, longe un mur, mais ne passe ni une balustrade ni une
// encoignure. Pas de recherche de chemin : le coût est celui de la distance (quelques dizaines de µs), une fois par destination.
// Les voitures qui roulent et les autres corps n'y comptent pas. Déterministe. Mémoire : environ 4 Ko de petits
// objets par marche, 6 avec le détour du camion (mesuré sous node), rendus au ramasse-miettes.
import * as det from '../maths';
import { collideStatics, makeWalker, WALKER_R } from '../walker';
import { borner } from '../zones';
import { pushFromProps, type Prop } from '../world';

const PAS = 0.35, FIN = 0.1;            // m entre deux points de la marche ; contre un objet, où un grand pas sauterait un creux
const PRISE = 3, AVANCE = 0.5;          // m de marche d'affilée sans quitter un rond de AVANCE m : il resterait là
const RAYON = 0.36;                     // m : un promeneur contre le mobilier (BODY_R de peds.ts, qui importe ce fichier)
const S = makeWalker(0, 0, 0), V = { x: 0, y: 0 };

/** Un promeneur tient-il debout en (x, y), sans que le décor, le mobilier ni le bord de la carte le repoussent ? */
export function degage(x: number, y: number, props: Prop[] | undefined): boolean {
  S.x = x; S.y = y; S.eau = false; collideStatics(S);
  if (props) pushFromProps(props, S, RAYON);
  borner(S, WALKER_R);
  return det.hypot(S.x - x, S.y - y) < 0.02;
}

/** Détour en chemin (celui du camion) : range dans `out` le point à viser depuis (x, y), false s'il n'y en a pas. */
export type Detour = (x: number, y: number, tx: number, ty: number, out: { x: number; y: number }) => boolean;

/** En marchant de (x, y) vers (tx, ty), arrive-t-on à moins de 0,6 m ? z : la zone où il est tenu, s'il y est ; via : relu à chaque
 *  pas, comme le promeneur le fait. */
export function marcheLibre(x: number, y: number, tx: number, ty: number, props: Prop[] | undefined, z: readonly number[] | null, via?: Detour): boolean {
  if (z && (x < z[0] || x > z[1] || y < z[2] || y > z[3])) z = null;
  S.x = x; S.y = y; S.eau = false;
  let ax = x, ay = y, n = 0, pas = PAS;
  for (let reste = 20 + 2 * det.hypot(tx - x, ty - y); reste > 0; reste -= pas) {
    const fin = det.hypot(tx - S.x, ty - S.y); if (fin <= 0.6) return true;
    const ou = via?.(S.x, S.y, tx, ty, V) ?? false, cx = (ou ? V.x : tx) - S.x, cy = (ou ? V.y : ty) - S.y, d = det.hypot(cx, cy), p = d > pas ? pas / d : 1;
    const qx = S.x, qy = S.y, px = S.x += cx * p, py = S.y += cy * p;
    collideStatics(S, qx, qy);
    if (props) pushFromProps(props, S, RAYON);
    n += pas; pas = S.x !== px || S.y !== py ? FIN : PAS;
    if (z) { S.x = Math.max(z[0], Math.min(z[1], S.x)); S.y = Math.max(z[2], Math.min(z[3], S.y)); }
    if (det.hypot(S.x - ax, S.y - ay) > AVANCE) { ax = S.x; ay = S.y; n = 0; } else if (n >= PRISE) return false;
  }
  return false;
}
