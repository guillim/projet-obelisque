// Sons des corps dans le jeu (T116) : montre au guet (guet.ts) moi, les promeneurs et les autres joueurs tels qu'ils viennent
// d'être dessinés, et règle la rumeur d'après le monde alentour. Appelé après le rendu de l'image.
import { hypot } from '@shared/maths';
import { surfaceAt } from '@shared/world';
import { enMatch } from './match-etat';
import { SPEC_N } from '@shared/concert';
import { cars, concertView, crowd, meBody, PED_N, peds, pedSt, people, shown, SLOT_MAX, SLOT_ME, SLOT_PED, walker } from './monde';
import { driving, mode } from './voiture';
import { K_ME } from './coups';
import { remoteVisuals } from './calins';
import { remotes } from './reseau';
import { duoOf, keyOfRemote } from './plaquage';
import { creerGuet, voirFoule } from '../guet';
import { chuteSon, corpsPret, murmure, pasSon } from '../audio-corps';

const guet = creerGuet(SLOT_MAX + crowd.n, { pas: (x, y, vol, course) => pasSon(surfaceAt(x, y), vol, course), chute: chuteSon });
/** Rayon de la rumeur (m) et nombre de personnes pondérées qui la mettent au plus fort. */
const RAYON = 14, PLEINE = 30;
let avant = 0, attente = 0;
const foulee = (i: number): number => concertView.pas(i);

// part d'une personne dans la rumeur : 1 tout près, 0 au-delà de RAYON
const part = (dx: number, dy: number) => Math.max(0, 1 - hypot(dx, dy) / RAYON);

function gens(x: number, y: number): number {
  let s = 0;
  for (let i = 0; i < PED_N; i++) if (shown(i)) s += part(pedSt[i].x - x, pedSt[i].y - y);
  // foules : les spectateurs puis la foule d'ambiance, tels qu'ils sont dessinés (un promu compte déjà comme promeneur)
  for (let i = 0; i < crowd.n; i++) if (concertView.montre(i) && !crowd.out[i]) s += part(crowd.hx[i] + crowd.ox[i] - x, crowd.hy[i] + crowd.oy[i] - y);
  return s;
}

export function sonner(now: number): void {
  const dt = (now - avant) / 1000; avant = now;
  if (!corpsPret() || dt <= 0 || enMatch()) return;
  const pied = mode === 'foot', f = pied ? walker : cars[driving].s;
  guet.debut(dt, f.x, f.y);
  if (pied) guet.voir(SLOT_ME, walker.x, walker.y, people.foulee(SLOT_ME), meBody.tilt, (meBody.fly.alt < 0.05 || meBody.sur > 0) && meBody.z < 0.05, meBody.tk === 1 || !!duoOf(K_ME), true);
  for (let i = 0; i < PED_N; i++) {
    if (!shown(i)) continue;
    const p = peds[i];
    guet.voir(SLOT_PED + i, p.st.x, p.st.y, people.foulee(SLOT_PED + i), p.tilt, (p.fly.alt < 0.05 || p.sur > 0) && p.z < 0.05, p.tk === 1 || !!duoOf(i), false);
  }
  for (const r of remotes) {
    const rv = remoteVisuals.get(r.id); if (!rv || r.m !== 0) continue;
    guet.voir(rv.slot, r.x, r.y, people.foulee(rv.slot), r.tilt, r.fy < 0.05 && r.z < 0.05, !!duoOf(keyOfRemote(r.id)), false);
  }
  if (pied) voirFoule(guet, crowd, SPEC_N, crowd.n, SLOT_MAX, foulee, concertView.montre);
  // en voiture, les pas du dehors sont couverts par le moteur
  if (pied) guet.fin();
  // la rumeur change lentement : quatre comptes par seconde suffisent
  attente -= dt;
  if (attente <= 0) { attente = 0.25; murmure((gens(f.x, f.y) / PLEINE) ** 0.35 * (pied ? 1 : 0.4)); }
}
