// La dame du banc (T867) : votre style. Assise, elle juge ce que l'on fait et porte, jamais le corps. Au troisième passage elle se pousse et
// tapote le banc ; assis à côté d'elle, on juge les autres avec elle. S'asseoir et se relever : assis.ts.
import * as det from '../../maths';
import type { Siege } from '../../siege';
import { asseoir, lever } from './assis';
import { CALME, type Caractere, type Caracteres, type Conduite, cran, dire, type Entree, etape, geste, oublier, peutDire, V_PIED, V_TROTT } from './etat';
import type { Ped } from '../../peds';
import { G, P } from './textes';

/** Le milieu du premier banc des Champs-Élysées : (dx, dy) est son poste (client/test/caracteres-socle.test.ts, sur le vrai paquet). */
export const SIEGE_BANC: Siege = { x: -114.96, y: -15.81, h: Math.PI / 2, z: 0.46, dx: -114.96, dy: -14.96 };
const ECART = 0.55;                      // m : entre deux places du banc (shared/siege.ts)
/** Les deux bouts, où elle se pousse : ouest et est. */
export const BOUTS: readonly Siege[] = [-1, 1].map(k => ({ ...SIEGE_BANC, x: SIEGE_BANC.x + k * ECART, dx: SIEGE_BANC.dx + k * ECART }));
/** m : à moins de VUE elle peut vous juger ; elle le fait quand vous serez à PASSE dans ELAN secondes (de plus loin si l'on court : sinon on est
 *  déjà passé quand les lunettes descendent), ou dès que vous vous éloignez sans être venu si près. Un seul par passage, jusqu'à REPASSE. */
export const VUE = 8, PASSE = 4.4, REPASSE = 11;
const ELAN = 0.7, REPART = 0.5;
/** Le temps de voir, puis celui du geste, dont la phrase au moment où les yeux remontent (T933). */
const VOIT = 0.3, TOISE_S = 3.4;
const JUGE_S = 1.5, INVITE_S = 25, ENCORE = 14;

// Étapes (c.e) ; 0 : apaisé, d'où repart un câlin. c.n : ce passage est déjà compté ; c.reste : au plus près de ce passage (m, 0 : pas encore
// vu) ; c.cas : ce qu'elle a vu, dit même si l'on s'arrête pour la regarder ; c.vu : c'est dit
export const FINI = 0, VEILLE = 1, TOISE = 2, CRITIQUE = 3, INVITE = 4, AVEC = 5, APAISE = 6;

/** Ce qu'elle reproche : ce qu'on porte, puis ce qu'on fait ; -1 : rien (debout, ou au volant). */
export function grief(e: Entree): number {
  if (e.batte) return P.CES_CHAUSSURES;
  if (e.vehicule === V_TROTT) return P.CETTE_HEURE;
  if (e.vehicule !== V_PIED) return -1;
  return e.court ? P.ON_COURT : e.v > 0.5 ? P.HM : -1;
}
/** La place du joueur sur son banc : son abscisse, sinon NaN. */
const voisin = (e: Entree): number => {
  const q = e.siege;
  return q && Math.abs(q.y - SIEGE_BANC.y) < 0.2 && Math.abs(q.x - SIEGE_BANC.x) < ECART + 0.2 ? q.x : NaN;
};
/** Ce qu'elle suit des yeux quand personne n'approche : un point qui va et vient sur le trottoir devant elle (le dessin y tourne la tête). */
function balaie(c: Caractere, t: number): void {
  const u = (t / 9) % 2; c.ax = SIEGE_BANC.x + 8 * (u < 1 ? u * 2 - 1 : 3 - u * 2); c.ay = SIEGE_BANC.dy + 3;
}
function idle(s: Caracteres, c: Caractere): void {
  balaie(c, s.t);
  if (c.geste !== G.GUETTE && c.geste !== G.NON) geste(c, G.GUETTE);
  else if (c.tg > (c.geste === G.GUETTE ? 5 : 1.4)) geste(c, c.geste === G.GUETTE ? G.NON : G.GUETTE);
}
/** Se pousse au bout `b` : se lève, fait son pas, se rassied. Vrai quand elle y est. */
function pousse(c: Caractere, b: Siege): boolean {
  if (c.siege !== b) { if (c.assis > 0) { lever(c); return false; } asseoir(c, b); return false; }
  asseoir(c, b); return c.assis >= 1;
}
/** Le bout le plus loin de cette abscisse ; déjà à un bout, elle y reste s'il convient. */
const loinDe = (x: number): Siege => BOUTS[x < SIEGE_BANC.x ? 1 : x > SIEGE_BANC.x ? 0 : 1];

export const conduiteBanc: Conduite = (s: Caracteres, c: Caractere, p: Ped, e: Entree) => {
  const d = det.hypot(e.x - SIEGE_BANC.dx, e.y - SIEGE_BANC.dy), x = voisin(e);
  if (c.e === FINI) { c.n = d < REPASSE ? 1 : 0; etape(c, VEILLE); }
  if (c.e !== INVITE && c.e !== AVEC) asseoir(c, c.siege ?? SIEGE_BANC);
  if (d > REPASSE) c.n = c.reste = 0;
  // le joueur s'assied sur son banc : la fin, quoi qu'elle faisait
  if (x === x && c.e !== AVEC) { etape(c, AVEC); c.n = 1; }
  if (c.e === AVEC) {
    if (x !== x) {
      // elle se pousse encore : on attend qu'elle se rasseye
      if (c.assis >= 1 || c.te > 3) { etape(c, APAISE); geste(c, G.GUETTE); }
      else asseoir(c, c.siege ?? SIEGE_BANC);
      return;
    }
    // trop près de lui (elle est au milieu, ou à sa place) : elle prend le bout le plus loin
    const b = !c.siege || c.siege === SIEGE_BANC || Math.abs(c.siege.x - x) < 0.3 ? loinDe(x) : c.siege;
    if (!pousse(c, b)) { c.te = 0; return; }
    balaie(c, s.t);
    if (peutDire(s, c, p, e) && c.te > 1) { dire(s, c, P.CELUI_LA, p, e); geste(c, G.JUGE); c.date = s.t; c.te = -ENCORE; }
    if (c.geste === G.JUGE) { if (c.tg > 3) geste(c, G.GUETTE); }
    else if (c.geste !== G.GUETTE) geste(c, G.GUETTE);
    else if (c.tg > 4) geste(c, G.JUGE);
    return;
  }
  if (c.e === APAISE) { idle(s, c); if (c.te > CALME) { oublier(c); etape(c, VEILLE); c.n = d < REPASSE ? 1 : 0; } return; }
  if (c.e === INVITE) {
    c.ax = e.x; c.ay = e.y;
    if (!c.siege || c.siege === SIEGE_BANC) c.k = e.x < SIEGE_BANC.x ? 1 : 0;
    if (!pousse(c, c.siege && c.siege !== SIEGE_BANC ? c.siege : BOUTS[c.k])) { geste(c, G.GUETTE); c.te = 0; return; }
    geste(c, G.TAPOTE);
    if (c.te > INVITE_S || (d > REPASSE && c.te > 4)) { etape(c, APAISE); geste(c, G.GUETTE); }
    return;
  }
  if (c.e === VEILLE) {
    if (d < VUE && (!c.reste || d < c.reste)) c.reste = d;
    if (c.n === 0 && d < VUE && grief(e) >= 0 && (d < PASSE + ELAN * e.v || d > c.reste + REPART)) { c.n = 1; c.cas = grief(e); c.vu = 0; cran(s, c); etape(c, TOISE); }
    else { idle(s, c); if (c.n === 0 && d < VUE) { c.ax = e.x; c.ay = e.y; } return; }
  }
  c.ax = e.x; c.ay = e.y;
  if (c.e === TOISE) {
    if (c.te < VOIT) { geste(c, G.GUETTE); return; }
    // les lunettes en main, des chaussures à la tête ; le verdict tombe quand les yeux arrivent au visage
    geste(c, G.TOISE);
    if (!c.vu && c.te > VOIT + JUGE_S && dire(s, c, c.cas, p, e)) c.vu = 1;
    if (c.te > VOIT + TOISE_S) { etape(c, CRITIQUE); geste(c, c.vu && c.cas !== P.HM ? G.NON : G.PINCE); }
    return;
  }
  // CRITIQUE ; au troisième passage, elle se pousse
  if (c.te > 1.5) etape(c, c.temps >= 3 ? INVITE : VEILLE);
};
