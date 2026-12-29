// Le voiturier du palace (T860a, docs/personnages-memorables.md) : il juge ce qu'on conduit, quand on s'arrête près de lui. Course intacte :
// sifflet, courbette, portière ; ordinaire : demi-courbette ; cabossée : doigt ganté, mouchoir, « derrière » ; deux-roues : tenu à deux
// doigts ; à pied : les chaussures. Trois fois la même épave : chapeau bas. Rien ne dépend de l'allure de celui qui arrive.
import * as det from '../../maths';
import type { Ped } from '../../peds';
import { staticGap, STATICS } from '../../world';
import { alea, CALME, cap, type Caractere, type Caracteres, chezLui, type Conduite, cran, dire, type Entree, etape, geste, oublier, PAS, tourne, V_COURSE, V_MOTO, V_PIED, V_TROTT, va } from './etat';
import { POSTES, VOITURIER } from './postes';
import { G, P } from './textes';

// Étapes (c.e). c.n : cette venue est déjà jugée ; c.cas : comment ; c.k : rang de l'épave qu'il connaît ; (c.ax, c.ay, c.ah) : où la
// voiture (ou la personne) s'est arrêtée ; c.reste : de quel côté il l'aborde
export const FINI = 0, VEILLE = 1, SIFFLE = 2, APPROCHE = 3, GESTE = 4, SUITE = 5, RECULE = 6, APAISE = 7;
export const C_COURSE = 0, C_ORDINAIRE = 1, C_EPAVE = 2, C_CHAPEAU = 3, C_ROUES = 4, C_PIED = 5;
export const ARRET = 0.7;                // s à l'arrêt près de lui : une arrivée ; passer sans s'arrêter n'en est pas une
export const RAYON = 9, RAYON_PIED = 4;  // m : de son poste, en voiture ou sur deux roues ; à pied
export const SORTIE = 13;                // m : au-delà, la venue est finie, la suivante sera jugée
export const LATERAL = 1.7;              // m : de l'axe de la voiture à sa place près de la portière
const HATE = 1.8, APPROCHE_MAX = 8, IMMOBILE = 0.6;
const DUREE_GESTE = [1.6, 1.8, 2, 4, 4, 1.5], PORTIERE_S = 5;
const POSTE = POSTES[VOITURIER];

function flaneur(c: Caractere): void {
  c.face = POSTE.h;
  if (c.geste === G.DROIT) { if (c.tg > 7) geste(c, alea(c) < 0.5 ? G.TAPIS : G.SIFFLET); }
  else if (c.geste !== G.TAPIS && c.geste !== G.SIFFLET) geste(c, G.DROIT);
  else if (c.tg > (c.geste === G.TAPIS ? 3 : 1.5)) geste(c, G.DROIT);
}
function finit(c: Caractere): void { etape(c, VEILLE); c.n = 1; geste(c, G.DROIT); chezLui(c); }
const libre = (x: number, y: number): boolean => STATICS.every(o => staticGap(o, x, y) > 0.4);
/** Le point à `l` m de l'axe de la voiture arrêtée, du côté qu'il aborde. */
const flanc = (c: Caractere, l: number): [number, number] => [c.ax - det.sin(c.ah) * c.reste * l, c.ay + det.cos(c.ah) * c.reste * l];
/** Où il se rend : la portière, ou un pas devant la personne. */
function place(c: Caractere): [number, number] {
  if (c.cas !== C_ROUES) return flanc(c, LATERAL);
  const dx = POSTE.x - c.ax, dy = POSTE.y - c.ay, d = det.hypot(dx, dy) || 1;
  return [c.ax + dx / d * 1.1, c.ay + dy / d * 1.1];
}
/** La voiture jugée, où la personne, n'est plus là où elle s'était arrêtée. */
function repartie(c: Caractere, e: Entree): boolean {
  const d = det.hypot(e.x - c.ax, e.y - c.ay);
  if (c.cas === C_PIED) return d > 4;
  if (c.cas === C_ROUES) return d > 1.5;
  // le conducteur descendu, la voiture est restée là
  return e.voiture >= 0 && (d > 1.5 || e.v > 1);
}
function juge(c: Caractere, s: Caracteres, p: Ped, e: Entree): void {
  c.n = 1; c.ax = e.x; c.ay = e.y; c.ah = e.h;
  const n = -det.sin(e.h) * (p.st.x - e.x) + det.cos(e.h) * (p.st.y - e.y);
  c.reste = n >= 0 ? 1 : -1;
  if (!libre(...flanc(c, LATERAL))) c.reste = -c.reste;
  if (e.vehicule === V_PIED) c.cas = C_PIED;
  else if (e.voiture >= 0 && e.chocs > 0) {
    if (c.k !== e.voiture) oublier(c);
    c.k = e.voiture; cran(s, c); c.cas = c.temps >= 3 ? C_CHAPEAU : C_EPAVE;
  } else c.cas = e.vehicule === V_TROTT || e.vehicule === V_MOTO ? C_ROUES : e.vehicule === V_COURSE ? C_COURSE : C_ORDINAIRE;
  etape(c, c.cas === C_COURSE ? SIFFLE : c.cas === C_EPAVE || c.cas === C_ROUES ? APPROCHE : GESTE);
}

export const conduiteVoiturier: Conduite = (s: Caracteres, c: Caractere, p: Ped, e: Entree) => {
  const d = det.hypot(e.x - POSTE.x, e.y - POSTE.y);
  c.allure = c.e === APPROCHE || c.e === RECULE ? HATE : PAS;
  // début, ou après un câlin : qui est déjà là n'est pas jugé
  if (c.e === FINI) { c.n = d < SORTIE ? 1 : 0; etape(c, VEILLE); }
  if (c.e === APAISE) {
    c.face = POSTE.h; geste(c, G.DROIT);
    if (c.te > CALME) { oublier(c); c.k = -1; finit(c); }
    return;
  }
  if (c.e === VEILLE) {
    if (d > SORTIE) c.n = 0;
    const arrete = c.n === 0 && e.v < IMMOBILE && d < (e.vehicule === V_PIED ? RAYON_PIED : RAYON);
    // le temps à l'arrêt ; au moindre mouvement, il repart de zéro
    if (!arrete) c.te = 0;
    if (arrete && c.te >= ARRET) juge(c, s, p, e);
    else { flaneur(c); return; }
  }
  if (c.e !== RECULE && repartie(c, e)) {
    if (c.cas === C_PIED) { finit(c); return; }
    etape(c, RECULE);
  }
  if (c.e === RECULE) {
    // elle repart : il s'écarte, et siffle ce qui ne s'arrête pas
    geste(c, G.SIFFLET);
    const [x, y] = c.cas === C_ROUES ? [p.st.x, p.st.y] : flanc(c, 3);
    va(c, x, y); c.face = cap(p, e.x, e.y);
    if (c.te > 1.2) finit(c);
    return;
  }
  if (c.e === SIFFLE) {
    c.face = cap(p, c.ax, c.ay);
    if (!tourne(c, p)) { c.te = 0; return; }
    geste(c, G.SIFFLET);
    if (c.te > 1) etape(c, APPROCHE);
    return;
  }
  if (c.e === APPROCHE) {
    const [x, y] = place(c);
    geste(c, G.REPOS); va(c, x, y);
    if (det.hypot(p.st.x - x, p.st.y - y) < 0.3) etape(c, GESTE);
    else if (c.te > APPROCHE_MAX) {
      // pas la place d'arriver : d'où il est s'il est assez près, sinon il renonce
      if (det.hypot(p.st.x - c.ax, p.st.y - c.ay) < 3.5) { va(c, p.st.x, p.st.y); etape(c, GESTE); } else finit(c);
    }
    return;
  }
  // GESTE, SUITE : tourné vers ce qu'il juge. Parti trop loin de là (chute, place reprise), il laisse tomber
  const sur = c.cas === C_COURSE || c.cas === C_EPAVE || c.cas === C_ROUES;
  if (sur && det.hypot(p.st.x - c.ax, p.st.y - c.ay) > 5) { finit(c); return; }
  c.face = cap(p, c.ax, c.ay);
  if (c.e === GESTE) {
    const g = [G.COURBETTE, G.DEMI, G.DOIGT_GANT, G.CHAPEAU, G.DEUX_DOIGTS, G.CHAUSSURES][c.cas];
    if (c.geste !== g) { if (!tourne(c, p)) return; geste(c, g); c.te = 0; }
    if (c.te <= DUREE_GESTE[c.cas]) return;
    if (c.cas === C_COURSE || c.cas === C_EPAVE || c.cas === C_PIED) etape(c, SUITE);
    else if (c.cas === C_CHAPEAU) { etape(c, APAISE); chezLui(c); }
    else finit(c);
    return;
  }
  if (c.cas === C_COURSE) { geste(c, G.PORTIERE); if (c.te < 2) dire(s, c, P.MONSIEUR_DAME, p, e); if (c.te > PORTIERE_S) finit(c); return; }
  if (c.cas === C_EPAVE) { geste(c, G.MOUCHOIR); if (c.te < 2) dire(s, c, P.DERRIERE, p, e); if (c.te > 2.5) finit(c); return; }
  // à pied : les chaussures, vous, les chaussures
  if (c.te < 1.2) geste(c, G.DROIT);
  else { geste(c, G.CHAUSSURES); dire(s, c, P.LIVRAISON, p, e); if (c.te > 3) finit(c); }
};
