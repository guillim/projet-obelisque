// Le taxi qui râle (T858a, docs/personnages-memorables.md) : adossé à sa voiture garée, il veut le dernier klaxon (le vôtre plus un, six au
// plus, puis les bras au ciel) ; son lumineux passe au rouge quand on vient à pied ; sa voiture cognée, il en fait le tour, compte et écrit
// la note dans sa paume : elle monte toute la partie. Voiture partie, il garde sa place et klaxonne à la bouche.
import * as det from '../../maths';
import { IMPACTS_HS } from '../../explosion';
import type { Ped } from '../../peds';
import { PARKED } from '../../world';
import { alea, aParle, CALME, cap, type Caractere, type Caracteres, chezLui, type Conduite, cran, dire, type Entree, etape, geste, oublier, repondre, tourne, V_PIED, va } from './etat';
import { POSTES, TAXI, TAXI_GAREE } from './postes';
import { G, P } from './textes';

// Étapes (c.e) ; 0 : apaisé. c.n : vos coups dans la joute, c.k : ceux auxquels il a répondu (en tour : le point visé)
export const FLANE = 0, DUEL = 1, CIEL = 2, APAISE = 3, TOUR = 4, COMPTE = 5, ECRIT = 6, CRI = 7, GARDE = 8;
export const KLAXON_PAS = 0.45;          // s entre deux de ses coups
export const SILENCE = 0.8;              // s sans coup de votre part avant qu'il réponde
export const COUPS_MAX = 6;
export const MONTANT = 1002;             // ce que coûte un choc ; la note affichée dans sa paume vaut c.note × MONTANT
/** Lumineux rouge (sinon vert) : on est venu à pied et on n'est pas reparti. Sans objet quand sa voiture n'est plus là (PARKED[TAXI_GAREE].vide). */
export const feuRouge = (c: Caractere): boolean => c.rouge && c.pres;

const POSTE = POSTES[TAXI], AUTO = PARKED[TAXI_GAREE];
/** Le tour de sa voiture, en partant du poste et en y revenant : à l'écart de la caisse et de la voiture garée voisine. */
export const RONDE: readonly (readonly [number, number])[] = [[POSTE.x, POSTE.y], [51.5, 164.6], [51.5, 161.2], [54.5, 161.2], [57.6, 161.2], [57.6, 164.6], [POSTE.x, POSTE.y]];
const NOTES = [P.MILLE, P.QUATRE_MILLE, P.TROIS_MILLE, P.QUATRE_HUIT, P.CINQ_MILLE, P.SIX_MILLE];
/** La phrase du n-ième choc : au-delà de la table, le montant ne se dit plus, il se lit dans sa paume. */
export const phraseNote = (n: number): number => (n <= NOTES.length ? NOTES[n - 1] : n % 2 ? P.INTERETS : P.TVA);

const PATIENCE = 6, MONTRE_S = 2.5, SOUPIR_S = 2, RETRO_S = 4, ADOSSE_S = 8, DOIGTS_S = 2.5, ECRIT_S = 4, ECRIT_MAX = 9.5, CRI_S = 2.5, CIEL_S = 3.5;

function flaneur(c: Caractere, p: Ped): void {
  c.face = POSTE.h;
  if (c.geste === G.ADOSSE) {
    if (c.tg > ADOSSE_S) { const u = alea(c); geste(c, u < 0.34 ? G.MONTRE : u < 0.67 ? G.SOUPIR : G.RETRO); }
  } else if (c.geste === G.RETRO) { c.face = cap(p, AUTO.x, AUTO.y); if (c.tg > RETRO_S) geste(c, G.ADOSSE); }
  else if (c.geste !== G.MONTRE && c.geste !== G.SOUPIR) geste(c, G.ADOSSE);
  else if (c.tg > (c.geste === G.MONTRE ? MONTRE_S : SOUPIR_S)) geste(c, G.ADOSSE);
}
/** Sa distance au segment [RONDE[k - 1], RONDE[k]] : grande, il a été déplacé en route. */
function ecartRonde(p: Ped, k: number): number {
  const [ax, ay] = RONDE[k - 1], [bx, by] = RONDE[k], ux = bx - ax, uy = by - ay;
  const t = Math.max(0, Math.min(1, ((p.st.x - ax) * ux + (p.st.y - ay) * uy) / (ux * ux + uy * uy)));
  return det.hypot(p.st.x - ax - ux * t, p.st.y - ay - uy * t);
}
function faitLeTour(c: Caractere, p: Ped): void {
  if (ecartRonde(p, c.k) > 1.2) {
    // repoussé, tombé, revenu chez lui : il reprend au point le plus proche
    let mieux = 1e9;
    for (let k = 1; k < RONDE.length; k++) { const d = det.hypot(p.st.x - RONDE[k][0], p.st.y - RONDE[k][1]); if (d < mieux) { mieux = d; c.k = k; } }
  }
  geste(c, G.TOUR);
  if (det.hypot(p.st.x - RONDE[c.k][0], p.st.y - RONDE[c.k][1]) < 0.5) {
    if (c.k === RONDE.length - 1) { etape(c, COMPTE); return; }
    c.k++;
  }
  va(c, RONDE[c.k][0], RONDE[c.k][1]);
}
function termine(c: Caractere): void { c.n = c.k = c.reste = 0; etape(c, FLANE); chezLui(c); }

export const conduiteTaxi: Conduite = (s: Caracteres, c: Caractere, p: Ped, e: Entree) => {
  const pied = c.pres && e.vehicule === V_PIED, calme = c.e === FLANE || c.e === DUEL || c.e === APAISE;
  if (!c.pres) c.rouge = false;
  else if (pied && !c.rouge) { c.rouge = true; if (calme && e.taxiLa) dire(s, c, P.DIRECTION, p, e); }
  // une voiture neuve a remplacé l'épave : les compteurs repartent, pas la note
  if (e.taxiChocs < c.vu) c.vu = e.taxiChocs;
  if (e.taxiLa && e.taxiChocs > c.vu) {
    c.vu = e.taxiChocs; c.note++; c.reste = 0;
    if (c.e === COMPTE || c.e === ECRIT) etape(c, COMPTE);
    else if (c.e !== TOUR && c.e !== CRI) { c.k = 1; etape(c, e.taxiChocs >= IMPACTS_HS ? CRI : TOUR); }
  }
  if (!e.taxiLa && c.e !== CRI && c.e !== GARDE) { c.reste = 0; etape(c, CRI); }
  // la mémoire de la joute est retombée
  if ((c.e === DUEL || c.e === APAISE) && c.temps === 0) termine(c);
  if (e.klaxon > 0 && e.taxiLa && (c.e === FLANE || c.e === DUEL)) {
    if (c.e === FLANE) { c.n = c.k = c.reste = 0; }
    c.n += e.klaxon; cran(s, c);
    // le silence à attendre repart de ce coup ; sa propre série, elle, continue
    if (c.reste === 0) etape(c, DUEL);
  }
  if (c.e === FLANE) { flaneur(c, p); return; }
  if (c.e === DUEL) {
    c.face = cap(p, e.x, e.y);
    if (c.reste > 0) {
      geste(c, G.KLAXON);
      if (c.te >= KLAXON_PAS) { c.te = 0; c.klaxons++; c.reste--; }
      return;
    }
    if (c.n > c.k) {
      if (c.te >= SILENCE) { c.reste = Math.min(COUPS_MAX, c.n + 1); c.k = c.n; c.te = KLAXON_PAS; }
      return;
    }
    if (c.k + 1 >= COUPS_MAX) { if (c.te > 0.6) etape(c, CIEL); return; }
    // la joute en suspens (elle s'oublie avec sa mémoire), il reprend ses occupations
    if (c.te > PATIENCE) flaneur(c, p); else if (c.te > 0.6) geste(c, G.ADOSSE);
    return;
  }
  if (c.e === CIEL) {
    c.face = cap(p, e.x, e.y); geste(c, G.CIEL);
    repondre(s, c, P.CONCERT, p, e);
    if (c.te > CIEL_S) { cran(s, c); etape(c, APAISE); }
    return;
  }
  if (c.e === APAISE) { c.face = POSTE.h; geste(c, G.ADOSSE); if (c.te > CALME) { oublier(c); termine(c); } return; }
  if (c.e === CRI) {
    c.face = cap(p, AUTO.x, AUTO.y);
    if (!tourne(c, p) && c.te < 1) return;
    geste(c, G.CIEL); repondre(s, c, P.MA_VOITURE, p, e);
    if (c.te > CRI_S) { if (e.taxiLa) { c.k = 1; etape(c, TOUR); } else etape(c, GARDE); }
    return;
  }
  if (c.e === TOUR) { faitLeTour(c, p); return; }
  if (c.e === COMPTE) {
    c.face = cap(p, e.x, e.y);
    if (c.geste !== G.DOIGTS) { if (tourne(c, p)) { geste(c, G.DOIGTS); c.te = 0; } return; }
    if (c.te > DOIGTS_S) etape(c, ECRIT);
    return;
  }
  if (c.e === ECRIT) {
    geste(c, G.PAUME);
    const id = phraseNote(c.note), dit = c.derniere === id && s.t - c.dite <= c.te;
    if (!dit && c.te > 0.8) repondre(s, c, id, p, e);
    if (c.te > (dit ? ECRIT_S : ECRIT_MAX)) termine(c);
    return;
  }
  // GARDE : il se plante au milieu de sa place vide
  if (e.taxiLa) { termine(c); return; }
  va(c, AUTO.x, AUTO.y);
  if (e.klaxon > 0) { geste(c, G.KLAXON); c.tg = 0; }
  // il mime le klaxon, et le répète tout haut dès qu'aucune bulle ne le gêne
  if (c.geste === G.KLAXON && !aParle(s, c, c.tg)) repondre(s, c, P.POUET, p, e);
  if (c.marche || det.hypot(p.st.x - AUTO.x, p.st.y - AUTO.y) > 0.6) return;
  c.face = POSTE.h;
  if (c.geste !== G.KLAXON || (c.tg > 1.2 && s.parleur < 0)) geste(c, G.GARDE_PLACE);
  if (pied && c.arrive) dire(s, c, P.MA_PLACE, p, e);
};
