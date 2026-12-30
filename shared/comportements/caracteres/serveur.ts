// Le serveur vexé (T856a) : il salue le premier et veut qu'on lui réponde 👋. Sinon il se vexe, tourne le dos et pivote pour qu'on ne voie
// jamais son visage ; trois 👋 dans son dos, et le café arrive enfin. Il ne connaît que les gens à pied.
import * as det from '../../maths';
import { E_HELLO } from '../../emote';
import type { Ped } from '../../peds';
import { alea, aParle, CALME, cap, type Caractere, type Caracteres, chezLui, cran, dire, dos, ecart, type Entree, etape, geste, oublier, PARLE, peutDire, REPLIQUE, repondre, tourne, V_PIED, va } from './etat';
import { POSTES, SERVEUR, TABLE } from './postes';
import { G, P } from './textes';

// Étapes (c.e) ; 0 : apaisé, d'où repart un câlin. c.n : 👋 reçus dans son dos
export const FINI: number = 0, VEILLE: number = 1, SALUE: number = 2, CONTENT: number = 3, VEXE: number = 4, PART: number = 5, CAFE: number = 6;
export const REPOND = 4;                 // s : le temps laissé pour répondre à son salut
export const REVIENT = 20;               // s au moins avant de saluer de nouveau quelqu'un qui a répondu, et qui s'est éloigné ; après le café : CALME
export const INSISTE = 15;               // s : rester là sans rien dire le vexe d'un cran de plus
const VEXATIONS = [P.BONJOUR_HEIN, P.CHEZ_VOUS, P.EN_PAUSE];
const ECART = 2.4, LARGE = 4.6;          // m : il s'éloigne d'autant, sans jamais quitter les abords de sa table
const PIVOT = 9;                         // rad/s : au plus, quand on lui tourne autour en courant
const J_ARRIVE_S = PARLE + 1;            // s après un 👋 dans son dos : passé ce délai sans avoir pu répondre, il ne répond plus
const ESSUIE_S = 6, PLATEAU_S = 5, AILLEURS_S = 3;
const POSTE = POSTES[SERVEUR];
const VERS_TABLE = det.atan2(TABLE.y - POSTE.y, TABLE.x - POSTE.x);

/** Tourne le dos ; sa vitesse suit celle dont on lui tourne autour, un peu au-dessus pour rattraper. */
function tourneLeDos(c: Caractere, p: Ped, e: Entree, dt: number): void {
  const f = dos(p, e.x, e.y), w = ecart(f, c.face) / dt;
  c.face = f; c.pivot = Math.max(5, Math.min(PIVOT, w * 1.3));
}
/** Rien à faire : il essuie une table propre, attend, et regarde ailleurs quand un client lève la main. */
function flaneur(c: Caractere): void {
  if (c.geste === G.ESSUIE) { if (c.tg > ESSUIE_S) geste(c, G.PLATEAU); }
  else if (c.geste === G.PLATEAU) {
    if (c.tg <= PLATEAU_S) c.face = POSTE.h;
    else if (alea(c) < 0.5) { geste(c, G.DETOURNE); c.face = POSTE.h + (alea(c) < 0.5 ? 1.3 : -1.3); }
    else geste(c, G.ESSUIE);
  }
  else if (c.geste !== G.DETOURNE || c.tg > AILLEURS_S) geste(c, G.ESSUIE);
  if (c.geste === G.ESSUIE) c.face = VERS_TABLE;
}

export function conduiteServeur(s: Caracteres, c: Caractere, p: Ped, e: Entree, dt: number): void {
  const la = c.pres && e.vehicule === V_PIED, bonjour = la && e.emote === E_HELLO;
  // tout oublié et le joueur au loin : sa scène repart de zéro, il saluera le premier qui revient
  if (c.e >= VEXE && c.temps === 0 && !c.pres) { c.n = 0; etape(c, VEILLE); chezLui(c); }
  if (c.e === FINI) {
    if (bonjour) { etape(c, CONTENT); c.face = cap(p, e.x, e.y); }
    else { flaneur(c); if (!c.pres && c.te > (c.n >= 3 ? CALME : REVIENT)) { c.n = 0; etape(c, VEILLE); } return; }
  }
  if (c.e === VEILLE) {
    if (bonjour) { etape(c, CONTENT); c.face = cap(p, e.x, e.y); }
    else if (la) etape(c, SALUE);
    else { flaneur(c); return; }
  }
  if (c.e === SALUE) {
    c.face = cap(p, e.x, e.y);
    if (bonjour) etape(c, CONTENT);
    else if (!la) { etape(c, VEXE); }
    // le temps de répondre ne court qu'une fois tourné vers le joueur
    else if (c.geste !== G.SALUE) { if (tourne(c, p)) { geste(c, G.SALUE); c.te = 0; } else geste(c, G.PLATEAU); return; }
    else if (c.te < REPOND) return;
    else etape(c, VEXE);
    if (c.e === VEXE) { seVexe(s, c, p, e); }
  }
  if (c.e === CONTENT) {
    if (c.geste !== G.HOCHE) { if (!tourne(c, p)) return; geste(c, G.HOCHE); oublier(c); c.te = 0; }
    if (!aParle(s, c, c.te)) repondre(s, c, P.QUAND_MEME, p, e);
    // une bulle en cours retarde la réponse : il l'attend
    if (c.te > (aParle(s, c, c.te) ? 2 : PARLE + 1)) etape(c, FINI);
    return;
  }
  if (c.e === CAFE) {
    c.face = VERS_TABLE;
    if (c.geste !== G.CAFE) { if (!tourne(c, p)) return; geste(c, G.CAFE); c.te = 0; }
    if (c.te > 1.5 && !aParle(s, c, c.te)) repondre(s, c, P.SERA_TOUT, p, e);
    if (c.te > (aParle(s, c, c.te) ? 5 : REPLIQUE + 5)) { oublier(c); etape(c, FINI); }
    return;
  }
  // VEXE ou PART. La mémoire est retombée (etat.ts, CALME) : il oublie tout et retourne à sa table
  if (c.temps === 0) { c.n = 0; etape(c, FINI); chezLui(c); return; }
  tourneLeDos(c, p, e, dt);
  if (bonjour && c.e === VEXE) {
    c.n++; c.date = s.t;
    if (c.n >= 3) { etape(c, CAFE); chezLui(c); return; }
    etape(c, PART); geste(c, G.PART); fuit(c, p, e);
  }
  // « J'arrive » répond au 👋 (c.date) : tout de suite, ou dès la fin de sa bulle
  if (c.n > 0 && s.t - c.date < J_ARRIVE_S && !aParle(s, c, s.t - c.date)) repondre(s, c, c.n === 1 ? P.J_ARRIVE : P.J_ARRIVE_2, p, e);
  if (c.e === PART) {
    // on lui passe devant : il s'arrête là et se remet à pivoter
    if (!c.marche ? c.te > 0.3 : ecart(cap(p, c.bx, c.by), cap(p, e.x, e.y)) < 1.4) { va(c, p.st.x, p.st.y); etape(c, VEXE); }
    return;
  }
  geste(c, G.DOS);
  if (c.temps < 3 && c.n === 0 && la && (c.arrive || c.te > INSISTE) && peutDire(s, c, p, e)) seVexe(s, c, p, e);
}
function seVexe(s: Caracteres, c: Caractere, p: Ped, e: Entree): void { cran(s, c); c.te = 0; dire(s, c, VEXATIONS[c.temps - 1], p, e); }
/** S'en va de l'autre côté, le long de la façade. */
function fuit(c: Caractere, p: Ped, e: Entree): void {
  const sens = p.st.x >= e.x ? 1 : -1, x = Math.max(POSTE.x - LARGE, Math.min(POSTE.x + LARGE, p.st.x + sens * ECART));
  va(c, x, POSTE.y);
}
