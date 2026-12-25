// Flâner et s'asseoir (T412), côté jeu : qui part est tiré de la foule et s'y lève (foule.ts, T341), qui arrive en est tiré et marche
// jusqu'au siège comme qui se rassied (rasseoir.ts, T352). Règle : shared/comportements/flaner.ts.
import { retours } from '@shared/comportements/assis';
import { choisirArrivee, choisirDepart, flane, partie, pasFlane, repartir } from '@shared/comportements/flaner';
import { placeLevee } from '@shared/comportements/lever';
import { RESERVE_GARDEE, RETOURS_MAX } from '@shared/comportements/rasseoir';
import { car as carCfg } from '../tuning';
import { camera, crowd, DT, promo, PROMO_N } from './monde';
import { alentour, promote } from './foule';
import { corps } from './rasseoir';
import { INVITE } from './foule-memoire';

const dehors = (i: number) => promo.indexOf(i) >= 0;
const gens = (s: { sx: number; sy: number }) => corps(s.sx, s.sy, -1, -1).gens;

export function pasFlaner(): void {
  const f = flane(crowd); if (!f) return;
  // en route puis dérouté (coup, voiture, place cédée, siège pris partout) : un passant comme un autre, la place n'est plus tenue
  for (const [i, r] of retours(crowd)) if (r.flaneur && !r.etat) retours(crowd).delete(i);
  if (!pasFlane(crowd, f, DT)) return;
  // levé puis rendu à la foule : il repart
  for (const i of f.partants) if (!dehors(i) && (crowd.assis?.[i] || retours(crowd).has(i) || repartir(crowd, i))) f.partants.delete(i);
  let libres = 0, enRoute = 0;
  for (let k = 0; k < PROMO_N; k++) { if (promo[k] < 0) libres++; else if (retours(crowd).get(promo[k])?.etat) enRoute++; }
  if (libres <= RESERVE_GARDEE) return;
  const ox = camera.position.x, oy = -camera.position.z;
  const i = choisirDepart(crowd, f, ox, oy);
  if (i >= 0) {
    const s = crowd.assis![i]!, { voisins, autos } = alentour();
    // sans place pour se lever, il reste assis et l'on réessaie
    if (placeLevee(s, voisins, autos, carCfg) && promote(i, INVITE) >= 0) partie(crowd, f, i);
    return;
  }
  if (enRoute >= RETOURS_MAX) return;
  const v = choisirArrivee(crowd, f, ox, oy, gens, dehors);
  if (!v || promote(v.i, INVITE) < 0) return;
  retours(crowd).set(v.i, { propre: v.siege, siege: v.siege, debout: true, etat: 1, t: 0, u: 0, flaneur: true });
}
