// Flâner et s'asseoir (T412), côté jeu : qui part est tiré de la foule et s'y lève (foule.ts, T341), qui arrive en est tiré et marche
// jusqu'au siège comme qui se rassied (rasseoir.ts, T352). Règle : shared/comportements/flaner.ts.
import { retours, type Assis } from '@shared/comportements/assis';
import { choisirArrivee, choisirDepart, flane, partie, pasFlane, pasRecherche, renonce, repartir, type Venue } from '@shared/comportements/flaner';
import { placeLevee } from '@shared/comportements/lever';
import { RESERVE_GARDEE, RETOURS_MAX } from '@shared/comportements/rasseoir';
import { specX, specY } from '@shared/concert';
import { car as carCfg } from '../tuning';
import { camera, crowd, DT, PED_AMB, peds, promo, PROMO_N } from './monde';
import { alentour, promote } from './foule';
import { corps } from './rasseoir';
import { INVITE } from './foule-memoire';

const dehors = (i: number) => promo.indexOf(i) >= 0;
const gens = (s: { sx: number; sy: number }) => corps(s.sx, s.sy, -1, -1).gens;
/** Sans place pour se lever, il reste assis : au suivant. */
function peutSeLever(s: Assis): boolean { const { voisins, autos } = alentour(); return !!placeLevee(s, voisins, autos, carCfg); }

/** Reste-t-il des places de réserve pour les gestes ? */
function placeDeReserve(): boolean { let libres = 0; for (let k = 0; k < PROMO_N; k++) if (promo[k] < 0) libres++; return libres > RESERVE_GARDEE; }
function enVenue(): number { let n = 0; for (let k = 0; k < PROMO_N; k++) if (promo[k] >= 0 && retours(crowd).get(promo[k])?.etat) n++; return n; }

export function pasFlaner(): void {
  const f = flane(crowd); if (!f) return;
  // en route puis dérouté (coup, voiture, place cédée, siège pris) : un passant comme un autre, là où il est, la place n'est plus tenue
  for (const [i, r] of retours(crowd)) if (r.flaneur && !r.etat) {
    const k = promo.indexOf(i), st = k >= 0 ? peds[PED_AMB + k].st : null;
    renonce(crowd, f, i, st ? st.x : specX(crowd, i), st ? st.y : specY(crowd, i));
  }
  const decider = pasFlane(crowd, f, DT);
  // la recherche d'une venue avance à chaque pas
  const v = pasRecherche(crowd, f, dehors);
  if (v) venir(v);
  if (!decider) return;
  // levé puis rendu à la foule : il repart
  for (const i of f.partants) if (!dehors(i) && (crowd.assis?.[i] || retours(crowd).has(i) || repartir(crowd, i))) f.partants.delete(i);
  if (!placeDeReserve()) return;
  const ox = camera.position.x, oy = -camera.position.z;
  const i = choisirDepart(crowd, f, ox, oy, peutSeLever);
  if (i >= 0) {
    if (promote(i, INVITE) >= 0) partie(crowd, f, i);
    return;
  }
  if (enVenue() < RETOURS_MAX) choisirArrivee(crowd, f, ox, oy, gens);
}
/** Le passant choisi quitte la foule et prend son allée, s'il reste de la place. */
function venir(v: Venue): void {
  if (!placeDeReserve() || enVenue() >= RETOURS_MAX || promote(v.i, INVITE) < 0) return;
  retours(crowd).set(v.i, { propre: v.siege, siege: v.siege, debout: true, etat: 1, t: 0, u: 0, flaneur: true, chemin: v.chemin, etape: 0 });
}
