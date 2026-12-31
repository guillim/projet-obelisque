// L'influenceur (T870a, docs/personnages-memorables.md §6) : la même photo, « naturelle ». Trois pas devant son trépied, il court voir l'écran,
// recommence. Passer entre lui et le téléphone : « On la refait. », puis « Encore une. » et le trépied déplacé d'un doigt. La troisième fois,
// la seule bonne photo est celle où vous êtes : « En fait… restez. » ; vous partez, il vous suit avec le trépied, puis rentre.
// Le trépied ne se traverse pas : qui le touche (vous à pied ou au volant, un promeneur) le renverse, et il vient le relever.
import * as det from '../../maths';
import { CAR_OFF, CAR_R } from '../../car';
import { BODY_R, type Ped } from '../../peds';
import { WALKER_R } from '../../walker';
import { staticGap, STATICS } from '../../world';
import { cap, type Caractere, type Caracteres, type Conduite, cran, dire, type Entree, etape, geste, PAS, tourne, V_PIED, V_TROTT, va } from './etat';
import { INFLUENCEUR, POSTES } from './postes';
import { G, P } from './textes';

// Étapes (c.e). Le trépied : (c.ax, c.ay), cap c.ah (vers lui ; 0 : pas encore posé), c.cas 1 : il le porte, 2 : renversé (vers c.note). c.reste : la chute est faite (il se
// calme) ; (c.k, c.note) : où vous étiez quand il a dit de rester.
export const INIT = 0, RETOUR = 1, MARCHE = 2, COURT = 3, VERIFIE = 4, REFAIT = 5, TREPIED = 6, RESTE = 7, SUIT = 8, RENTRE = 9, RELEVE = 10;
export const PORTE = 1, A_TERRE = 2;
/** Ce qu'un corps doit approcher du pied pour le renverser : la pointe d'une jambe (m). */
export const JAMBES = 0.22;
const POSTE = POSTES[INFLUENCEUR];
/** Sa pose devant la fontaine : d'où il part, où il arrive, d'où il lit l'écran, et le trépied. */
export const DEPART = { x: POSTE.x + 1.7, y: POSTE.y - 0.8 }, FIN = { x: POSTE.x - 1.1, y: POSTE.y - 0.8 };
export const ECRAN = { x: POSTE.x - 1.2, y: POSTE.y - 3.3 }, PIED = { x: POSTE.x, y: POSTE.y - 3 };
/** Là où il accepte de vous suivre : à moins de SUIT_MAX du trépied, sans passer le bord du bassin derrière lui. */
export const SUIT_MAX = 14, SUIT_Y = 54.5, SUIT_ECART = 2.2;
const COURSE = 3, FLANE = 0.9, SUIT_S = 25;
/** Il ne touche au trépied (pousser, prendre, poser) qu'à portée de bras ; il s'arrête à BRAS m. */
export const PORTEE = 0.8, POUSSE = 0.3; const BRAS = 0.62;

function marche(c: Caractere, x: number, y: number, allure: number): void { c.allure = allure; va(c, x, y); }
const arrive = (c: Caractere, p: Ped): boolean => det.hypot(p.st.x - c.bx, p.st.y - c.by) < 0.5;
/** S'approche du trépied, ou de sa place, par le côté où il est ; vrai : sa main l'atteint. */
function aPortee(c: Caractere, p: Ped, x: number, y: number, allure: number): boolean {
  const dx = p.st.x - x, dy = p.st.y - y, d = det.hypot(dx, dy), k = d > 0.1 ? BRAS / d : 0;
  marche(c, x + dx * k, y + dy * k, allure); return d < PORTEE;
}
function pose(c: Caractere, x: number): void {
  const libre = STATICS.every(o => staticGap(o, x, PIED.y) > 0.5);
  c.ax = libre ? x : PIED.x; c.ay = PIED.y; c.ah = Math.PI / 2; c.cas = 0;
}
/** Êtes-vous entre le téléphone et lui ? */
function gene(c: Caractere, p: Ped, e: Entree): boolean {
  const ux = p.st.x - c.ax, uy = p.st.y - c.ay, l = ux * ux + uy * uy; if (l < 0.5) return false;
  const t = ((e.x - c.ax) * ux + (e.y - c.ay) * uy) / l;
  return t > 0.1 && t < 0.85 && det.hypot(e.x - c.ax - ux * t, e.y - c.ay - uy * t) < (e.vehicule === V_PIED ? 0.6 : 1.4);
}
/** Qui est dans les jambes du trépied debout ou couché (lui excepté) : son cap vers le trépied ; null : personne. */
function heurt(c: Caractere, p: Ped, e: Entree, tous: readonly Ped[]): number | null {
  const touche = (x: number, y: number, r: number): boolean => det.hypot(c.ax - x, c.ay - y) < r + JAMBES;
  if (e.vehicule === V_PIED || e.vehicule === V_TROTT) { if (touche(e.x, e.y, WALKER_R)) return det.atan2(c.ay - e.y, c.ax - e.x); }
  else {
    const fx = det.cos(e.h) * CAR_OFF, fy = det.sin(e.h) * CAR_OFF;
    for (let k = -1; k <= 1; k++) if (touche(e.x + fx * k, e.y + fy * k, CAR_R)) return det.atan2(c.ay - e.y - fy * k, c.ax - e.x - fx * k);
  }
  for (let i = 0; i < tous.length; i++) { const q = tous[i]; if (q !== p && !q.absent && touche(q.st.x, q.st.y, BODY_R)) return det.atan2(c.ay - q.st.y, c.ax - q.st.x); }
  return null;
}
/** À chaque pas, qu'il soit debout, à terre ou pris : debout au sol (pas dans sa main), le trépied tombe sous qui le touche. */
export function heurtTrepied(c: Caractere, p: Ped, e: Entree, tous: readonly Ped[]): void {
  if (!c.ah || c.cas) return;
  const h = heurt(c, p, e, tous); if (h !== null) { c.cas = A_TERRE; c.note = h; }
}
function reprend(c: Caractere): void { etape(c, RETOUR); marche(c, DEPART.x, DEPART.y, PAS); }

export const conduiteInfluenceur: Conduite = (s: Caracteres, c: Caractere, p: Ped, e: Entree, _dt: number, tous: readonly Ped[]) => {
  if (c.temps === 0) c.reste = 0;
  c.pivot = 5;
  // renversé : il lâche ce qu'il faisait
  if (c.cas === A_TERRE && c.e !== RELEVE) { etape(c, RELEVE); geste(c, G.REPOS); }
  if (c.e === RELEVE) {
    c.face = cap(p, c.ax, c.ay);
    // le temps de le voir, puis il y va ; tant que quelqu'un reste dans les jambes, il attend
    if (c.te < 0.6 && c.geste !== G.TREPIED) { va(c, p.st.x, p.st.y); return; }
    const la = aPortee(c, p, c.ax, c.ay, COURSE);
    if (c.geste !== G.TREPIED) {
      geste(c, G.REPOS);
      if (la && tourne(c, p) && heurt(c, p, e, tous) === null) { geste(c, G.TREPIED); c.te = 0; }
      return;
    }
    va(c, p.st.x, p.st.y);
    if (c.te > 1) { c.cas = 0; geste(c, G.REPOS); reprend(c); }
    return;
  }
  if (c.e === INIT) {
    // au début, ou après un câlin : le trépied sous le bras, il le rapporte d'abord
    if (c.ah && c.cas === PORTE) { etape(c, RENTRE); aPortee(c, p, PIED.x, PIED.y, PAS); } else { pose(c, c.ah ? c.ax : PIED.x); reprend(c); }
    return;
  }
  if (c.e === MARCHE && !c.reste && gene(c, p, e)) {
    cran(s, c); va(c, p.st.x, p.st.y);
    etape(c, c.temps >= 3 ? RESTE : REFAIT);
    return;
  }
  if (c.e === RETOUR) {
    geste(c, G.REPOS); marche(c, DEPART.x, DEPART.y, PAS);
    if (arrive(c, p) || c.te > 12) { etape(c, MARCHE); marche(c, FIN.x, FIN.y, FLANE); }
    return;
  }
  if (c.e === MARCHE) {
    // l'air de rien ; à partir de la deuxième prise, il s'applique : « naturellement »
    geste(c, c.temps ? G.NATUREL : G.TROIS_PAS);
    if (arrive(c, p)) {
      // le regard au loin, dos au téléphone de trois quarts
      c.face = Math.PI; if (c.n === 0) { c.n = 1; c.te = 0; }
      if (c.te > 1.5) { c.n = 0; etape(c, COURT); marche(c, ECRAN.x, ECRAN.y, COURSE); }
    } else { c.n = 0; marche(c, FIN.x, FIN.y, FLANE); if (c.te > 12) etape(c, COURT); }
    return;
  }
  if (c.e === COURT) {
    geste(c, G.REPOS); marche(c, ECRAN.x, ECRAN.y, COURSE);
    if (arrive(c, p) || c.te > 8) etape(c, VERIFIE);
    return;
  }
  if (c.e === VERIFIE) {
    c.face = cap(p, c.ax, c.ay); geste(c, G.ECRAN);
    if (c.te > 2.5) reprend(c);
    return;
  }
  if (c.e === REFAIT) {
    va(c, p.st.x, p.st.y); c.face = cap(p, e.x, e.y);
    if (!tourne(c, p) && c.te < 1) return;
    geste(c, G.REFAIT);
    const id = c.temps < 2 ? P.ON_LA_REFAIT : P.ENCORE_UNE, dit = c.derniere === id && s.t - c.dite <= c.te;
    if (!dit) dire(s, c, id, p, e);
    if (c.te > (dit ? 2.2 : 6)) { if (c.temps === 2) etape(c, TREPIED); else reprend(c); }
    return;
  }
  if (c.e === TREPIED) {
    c.face = cap(p, c.ax, c.ay);
    if (c.geste !== G.TREPIED && !(aPortee(c, p, c.ax, c.ay, PAS) && tourne(c, p)) && c.te < 8) { geste(c, G.REPOS); return; }
    va(c, p.st.x, p.st.y);
    if (c.geste !== G.TREPIED) { geste(c, G.TREPIED); c.te = 0; return; }
    if (c.te > 1) { pose(c, c.ax === PIED.x ? PIED.x + POUSSE : PIED.x); reprend(c); }
    return;
  }
  if (c.e === RESTE) {
    // l'écran, vous, l'écran
    if (c.geste !== G.ECRAN && c.geste !== G.RESTEZ) { geste(c, G.ECRAN); c.te = 0; }
    if (c.geste === G.ECRAN) {
      va(c, p.st.x, p.st.y); c.face = cap(p, c.ax, c.ay);
      if (c.te > 1.8) { geste(c, G.RESTEZ); c.te = 0; c.k = e.x; c.note = e.y; }
      return;
    }
    c.face = cap(p, e.x, e.y); dire(s, c, P.RESTEZ, p, e);
    if (det.hypot(e.x - c.k, e.y - c.note) > 3) etape(c, SUIT);
    else if (c.te > 12) { c.reste = 1; reprend(c); }
    return;
  }
  if (c.e === SUIT) {
    const dx = e.x - p.st.x, dy = e.y - p.st.y, d = det.hypot(dx, dy);
    // il va d'abord prendre le trépied
    if (!c.cas && aPortee(c, p, c.ax, c.ay, COURSE)) c.cas = PORTE;
    if (c.cas === PORTE) { c.ax = p.st.x; c.ay = p.st.y; c.ah = p.st.h; geste(c, G.TREPIED_PORTE); } else geste(c, G.REPOS);
    // il ne vous suit ni trop loin (la chaussée est au-delà), ni derrière le bassin, ni au volant
    if (c.te > SUIT_S || e.y > SUIT_Y || det.hypot(e.x - PIED.x, e.y - PIED.y) > SUIT_MAX || (e.vehicule !== V_PIED && e.v > 2)) {
      c.reste = 1; etape(c, RENTRE); return;
    }
    if (c.cas !== PORTE) return;
    if (d > SUIT_ECART + (c.marche ? 0 : 0.8)) marche(c, e.x - dx / d * SUIT_ECART, e.y - dy / d * SUIT_ECART, 1.8);
    else { va(c, p.st.x, p.st.y); c.face = cap(p, e.x, e.y); }
    return;
  }
  const la = aPortee(c, p, PIED.x, PIED.y, PAS);
  if (c.cas === PORTE) { c.ax = p.st.x; c.ay = p.st.y; c.ah = p.st.h; geste(c, G.TREPIED_PORTE); }
  if (la || c.te > 25) { pose(c, PIED.x); reprend(c); }
};
