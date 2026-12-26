// Margelles des deux fontaines de la place (T312) : où l'on s'assied (places offertes au joueur, `SIEGES_PLACE`) et les quelques
// personnes d'ambiance qui y sont déjà, dos à l'eau. Ce sont des gens assis comme ceux d'une zone (assis.ts). Déterministe, sans rendu.
import * as det from '../maths';
import { A_IDLE, type AmbCrowd } from '../ambiance';
import { OSM_FOUNTAINS } from '../map-data';
import type { LigneSiege } from '../siege';
import { installerAssis, type Assis } from './assis';
import { reserver } from './vie-zones';

// Profil du bassin (client/src/ornements.ts, `basinGeo`) : les rayons sont à l'échelle de la première fontaine pour les deux, les
// hauteurs ne sont pas mises à l'échelle. Dessus de la margelle 1,00 à 1,06 m, rebord extérieur au rayon 9,98 (7,78 m), mur à 9,745.
const ECH = OSM_FOUNTAINS[0][2] / 9.9;
/** Rayon du bassin (depuis l'axe de la fontaine) où est posé le bassin d'une personne assise : ses genoux passent le rebord. */
export const MARGELLE_R = 9.68 * ECH;
/** Hauteur de l'assise (m). */
export const MARGELLE_Z = 1.05;
/** Entre deux urnes (tous les 30°, à 15° près) : trois places au-dessus d'un médaillon, à 4,9° l'une de l'autre (0,65 m). */
export const PANNEAUX = 12, ECART_RAD = 4.9 * Math.PI / 180;

/** La place k (−1, 0, 1) du panneau j de la fontaine f, assis dos à l'eau. */
export function placeMargelle(f: number, j: number, k: number): { x: number; y: number; h: number } {
  const a = j * 2 * Math.PI / PANNEAUX + k * ECART_RAD, h = det.atan2(det.sin(a), det.cos(a));
  return { x: OSM_FOUNTAINS[f][0] + det.cos(h) * MARGELLE_R, y: OSM_FOUNTAINS[f][1] + det.sin(h) * MARGELLE_R, h };
}
export function lignesMargelles(): LigneSiege[] {
  const out: LigneSiege[] = [];
  for (let f = 0; f < OSM_FOUNTAINS.length; f++) for (let j = 0; j < PANNEAUX; j++) for (let k = -1; k <= 1; k++)
    out.push({ ...placeMargelle(f, j, k), z: MARGELLE_Z, dossier: false, places: 1, ecart: 0 });
  return out;
}

/** Qui est déjà assis : [fontaine (0 nord, 1 sud), panneau (30° chacun, 0 à l'est, 3 au nord), place]. Au nord une personne seule à
 *  l'ouest et une paire face au sud-est ; au sud une seule au nord-est, une paire face à l'obélisque, une seule au sud-ouest. */
export const GENS_MARGELLES: readonly (readonly [number, number, number])[] = [
  [0, 6, 0], [0, 11, 0], [0, 11, 1],
  [1, 1, 0], [1, 3, -1], [1, 3, 0], [1, 7, 1],
];
/** Devant la place : où l'on se tient une fois debout, puis où l'on s'écarte au pas (m). */
const DEBOUT = 0.9, LARGE = 1.5;
const GRP_MARGELLE = 400;
export function siegeMargelle(f: number, j: number, k: number): Assis {
  const p = placeMargelle(f, j, k), c = det.cos(p.h), s = det.sin(p.h);
  return { ...p, sx: p.x + c * DEBOUT, sy: p.y + s * DEBOUT, lx: p.x + c * LARGE, ly: p.y + s * LARGE, rond: { r: 0 }, levee: MARGELLE_Z };
}
export const assisMargelles = (): Assis[] => GENS_MARGELLES.map(([f, j, k]) => siegeMargelle(f, j, k));
/** La fontaine dont `s` est une place de la margelle. */
export const fontaineDe = (s: { x: number; y: number }): number =>
  OSM_FOUNTAINS.reduce((b, [x, y], f) => det.hypot(s.x - x, s.y - y) < det.hypot(s.x - OSM_FOUNTAINS[b][0], s.y - OSM_FOUNTAINS[b][1]) ? f : b, 0);

/** La foule `c` agrandie des gens des margelles, à la suite de ceux d'ambiance, qu'elle ne change pas. Avant `reserver` des zones. */
export function asseoirPlace(c: AmbCrowd): AmbCrowd {
  const l = assisMargelles(), out = reserver(c, l.length, 0), g = out.grid;
  out.amb.fin = out.n;
  installerAssis(out, c.n, l);
  // la zone ne se ferme pas sur eux : `sieges` ne tient que les sièges d'une zone
  out.sieges = undefined;
  for (let k = 0; k < l.length; k++) {
    const i = c.n + k; out.loop[i] = A_IDLE;
    // deux voisins d'un même panneau forment une paire : un numéro de groupe commun (mémoire, T345)
    const [bassin, panneau] = GENS_MARGELLES[k];
    if (GENS_MARGELLES.filter(([f, j]) => f === bassin && j === panneau).length > 1) out.amb.grp[i] = GRP_MARGELLE + bassin * PANNEAUX + panneau;
    // leur maille de la grille de présence : sans elle aucun corps ne les trouverait
    if (g) g.d[Math.floor((l[k].y - g.y0) / g.cell) * g.w + Math.floor((l[k].x - g.x0) / g.cell)] = 1;
  }
  return out;
}
