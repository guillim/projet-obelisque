// Zones (T195, docs/domaines/zones.md) : ce qui est mobile dans une zone ouverte, hors mon joueur. Règle du propriétaire : rien ne
// saute ni ne disparaît en vue. Une zone qui se ferme rend tout ce qu'elle contient au bornage de la place (un saut de 90 à 130 m) :
// donc elle ne se ferme pas tant qu'une voiture partagée, un promeneur ou un autre joueur y est (`zoneOccupee`), et, hors ligne, une
// voiture laissée libre dans la zone rentre à sa place par la règle du serveur (`rappelerVoitures`, server/index.ts) : 60 s après le
// départ de mon joueur de la zone, sa place libre, et seulement quand ni la voiture ni sa place ne sont en vue (`enVue`).
// Fermeture forcée (passage, nuit, banc : le joueur ne regarde plus la place de jour) : les voitures libres rentrent dans le pas.
import { CAR_SLOTS } from '@shared/proto';
import { enVue, horsPlaceEnZone, zoneEn, ZONES, type ZoneCat } from '@shared/zones';
import { net } from '../net';
import { aSaPlace, placeLibre } from './explosions';
import { cars, PED_N, pedSt } from './monde';
import { remotes } from './reseau';

/** Délai du rappel hors ligne (s) : celui du serveur (RAPPEL_MS). */
export const RAPPEL_S = 60;
const depuis: number[] = CAR_SLOTS.map(() => -1);
/** Bit de la zone du catalogue qui contient (x, y), au-delà de la place et ouverte ici ; 0 sinon. */
const bit = (x: number, y: number, voiture = false): number => { if (!horsPlaceEnZone(x, y)) return 0; const z = zoneEn(x, y, voiture); return z ? 1 << ZONES.indexOf(z) : 0; };
/** Mon joueur retient-il une voiture libre de la zone z ? Dans la même zone, oui ; dans une chaîne, une autre zone ne la retient pas (T381). */
const retient = (moi: ZoneCat | null, z: ZoneCat | null): boolean => moi !== null && (moi === z || (!moi.parent && !z?.parent));
/** Un pas, avant le cycle des zones : `s` mon joueur (ou la voiture qu'il conduit), `t` l'horloge du jeu (s), `force` vrai si la
 *  zone doit fermer tout de suite. Renvoie les zones où il reste quelque chose de mobile au-delà de la place (un bit par rang dans
 *  `ZONES` ; T280 : une zone occupée ne retient plus l'autre). */
export function zoneOccupee(s: { x: number; y: number }, t: number, force: boolean): number {
  let occupees = 0; const moi = horsPlaceEnZone(s.x, s.y) ? zoneEn(s.x, s.y, true) : null;
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i].s;
    if (c === s || !horsPlaceEnZone(c.x, c.y)) { depuis[i] = -1; continue; }
    if (!net.online && !retient(moi, zoneEn(c.x, c.y, true)) && !cars[i].remote) {
      if (depuis[i] < 0) depuis[i] = t;
      const [x, y] = CAR_SLOTS[i];
      if ((force || (t - depuis[i] >= RAPPEL_S && !enVue(s.x, s.y, c.x, c.y) && !enVue(s.x, s.y, x, y))) && placeLibre(i)) { aSaPlace(i); depuis[i] = -1; continue; }
    } else depuis[i] = -1;
    occupees |= bit(c.x, c.y, true);
  }
  for (let i = 0; i < PED_N; i++) occupees |= bit(pedSt[i].x, pedSt[i].y);
  for (const r of remotes) occupees |= bit(r.x, r.y);
  return occupees;
}
