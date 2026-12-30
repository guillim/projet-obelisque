// Le pas des personnages à caractère (T856a) : le seul endroit où leur est passé ce que fait le joueur (`Entree`).
import { lunging } from '@shared/actor';
import { solDe } from '@shared/comportements/caracteres/sol';
import { COURSE } from '@shared/comportements/caractere';
import { V_COURSE, V_MOTO, V_PIED, V_TROTT, V_VOITURE } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { type Moi, stepBoules } from '@shared/comportements/caracteres/boulistes';
import { TAXI, TAXI_GAREE } from '@shared/comportements/caracteres/postes';
import { hypot } from '@shared/maths';
import { GENRES } from '@shared/montures';
import { F1_SLOT, MOTO_SLOT } from '@shared/proto';
import { PARKED } from '@shared/world';
import { honk } from '../audio';
import { enNoel } from '../decor/noel';
import { batteEnMain } from './batte';
import { caracteres, degats, entree as e, noel } from './caracteres';
import { AI_N, allCarStates, cars, DT, meBody, pedGo, peds, pedVus, vie, walker, world } from './monde';
import { jeSuisAssis, monSiege } from './siege';
import { enTrott, maTrott } from './trottinette';
import { driving, mode } from './voiture';

noel.actif = enNoel;
const moi: Moi = { x: 0, y: 0, h: 0, vx: 0, vy: 0, frappe: false };
/** Coups de klaxon du taxi déjà joués (son compteur, `Caractere.klaxons`). */
let sonnes = 0;
/** À sa voiture, plus faible avec la distance (comme les voitures automatiques). */
function klaxonTaxi(): void {
  const n = caracteres.c[TAXI].klaxons; if (n === sonnes) return;
  sonnes = n; const a = PARKED[TAXI_GAREE]; honk(Math.max(0, 1 - hypot(a.x - e.x, a.y - e.y) / 40), 1.08);
}
/** Juste après stepNpcs (pas.ts) : leur consigne passe avant toute autre. */
export function pasCaracteres(): void {
  if (!enNoel()) {
    const auVolant = mode === 'car', st = auVolant ? cars[driving].s : walker;
    e.x = st.x; e.y = st.y; e.h = st.h; e.v = hypot(st.vx, st.vy);
    e.vehicule = auVolant ? (driving === F1_SLOT ? V_COURSE : driving === MOTO_SLOT ? V_MOTO : V_VOITURE) : enTrott() ? V_TROTT : V_PIED;
    e.voiture = auVolant ? driving : -1; e.chocs = auVolant ? degats.de(driving) : 0;
    e.siege = jeSuisAssis() ? monSiege.siege : null; e.batte = batteEnMain(); e.court = e.vehicule === V_PIED && e.v > COURSE;
    e.cycle = e.vehicule === V_TROTT && GENRES[maTrott.genre].nom === 'velo'; e.sol = solDe(e.x, e.y); e.vols = vie?.vols ?? [];
    e.taxiChocs = degats.de(cars.length + AI_N + TAXI_GAREE); e.taxiLa = !PARKED[TAXI_GAREE].vide;
    stepCaracteres(caracteres, peds, pedVus, pedGo, e, DT, undefined, world.props);
    klaxonTaxi();
    // le cochonnet et les boules, sous les pieds et les roues (T859a) ; un coup en cours (meBody.lg) porte plus loin
    moi.x = walker.x; moi.y = walker.y; moi.h = walker.h; moi.vx = walker.vx; moi.vy = walker.vy; moi.frappe = lunging(meBody);
    stepBoules(caracteres, peds, pedVus, auVolant ? null : moi, allCarStates, DT);
  }
  // de retour du monde de Noël, l'image a sauté aussi
  e.coupe = enNoel(); e.emote = -1; e.klaxon = 0;
}
