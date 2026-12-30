// La chaisière (T871) : dix sous la chaise. Qui s'assied sur une chaise du jardin la voit arriver dans son dos, sans un bruit ; à la troisième
// chaise différente, le ruban de tickets traîne dans le sable. Il se lève avant qu'elle soit là : elle renonce. La chaise : `Entree.siege`.
import * as det from '../../maths';
import type { Ped } from '../../peds';
import type { Siege } from '../../siege';
import { staticGap, STATICS } from '../../world';
import { CALME, cap, type Caractere, type Caracteres, chezLui, type Conduite, cran, dire, type Entree, etape, geste, oublier, PAS, peutDire, tourne, va } from './etat';
import { CHAISIERE, POSTES } from './postes';
import { G, P } from './textes';

/** La hauteur d'assise d'une chaise (shared/siege.ts) : un banc ou une margelle ne lui doivent rien. */
export const ASSISE_CHAISE = 0.44;
export const PORTEE = 24;                // m : de son poste, les chaises qui sont les siennes
const ATTEND = 1.5;                      // s : assis depuis ce temps, elle se met en route
const HATE = 1.7, ARRIVE_MAX = 30, DOS = 0.85, DECHIRE_S = 1.5, ENCAISSE_S = 5, CALCUL_S = 5;
const POSTE = POSTES[CHAISIERE];

// Étapes (c.e) ; 0 : apaisé, d'où repart un câlin. c.n : chaises payées ; c.k et c.cas : les deux premières ; (c.ax, c.ay) : où elle va ;
// c.reste : 2, elle passe au large sur le flanc ; 1, par un point derrière
export const FINI = 0, VEILLE = 1, VIENT = 2, COTE = 3, RECLAME = 4, APAISE = 5;

/** Un nom pour une chaise, pour ne pas la compter deux fois. */
export const chaiseDe = (q: Siege): number => Math.round(q.x * 4) * 8192 + Math.round(q.y * 4);
const aElle = (e: Entree): Siege | null => { const q = e.siege; return q && Math.abs(q.z - ASSISE_CHAISE) < 0.005 && det.hypot(q.x - POSTE.x, q.y - POSTE.y) < PORTEE ? q : null; };
const libre = (x: number, y: number): boolean => STATICS.every(o => Math.abs(o.x - x) > 30 || Math.abs(o.y - y) > 30 || staticGap(o, x, y) > 0.38);
/** Un point libre à la distance `d` de la chaise, à l'angle `a` de son regard (π : dans son dos) ; rend vrai et l'écrit en (ax, ay). */
function point(c: Caractere, q: Siege, d: number, angles: readonly number[]): boolean {
  for (let i = 0; i < angles.length; i++) {
    const a = q.h + angles[i], x = q.x + det.cos(a) * d, y = q.y + det.sin(a) * d;
    if (libre(x, y)) { c.ax = x; c.ay = y; return true; }
  }
  return false;
}
const PI = 3.141592653589793, FLANC = 1.7, LARGE_D = 7;
const DERRIERE = [PI, PI - 0.5, PI + 0.5, PI - 1, PI + 1], FLANCS = [1.6, -1.6, 2, -2], LARGE = [PI - 0.8, PI + 0.8, PI];
/** Met en route : le dos du siège. De devant, elle contourne au large, de son côté, puis vient par derrière. */
function route(c: Caractere, p: Ped, q: Siege): void {
  const dx = p.st.x - q.x, dy = p.st.y - q.y;
  const devant = dx * det.cos(q.h) + dy * det.sin(q.h) > -0.3, cote = det.cos(q.h) * dy - det.sin(q.h) * dx > 0 ? 1 : -1;
  c.reste = devant && point(c, q, LARGE_D, [cote * FLANC, cote * (FLANC + 0.4)]) ? 2 : 0;
  if (!c.reste) dernier(c, q);
  va(c, c.ax, c.ay);
}
/** Le dernier pas : droit dans son dos. */
function dernier(c: Caractere, q: Siege): void {
  if (!point(c, q, DOS, DERRIERE) && !point(c, q, 1.4, DERRIERE)) { c.ax = q.x - det.cos(q.h); c.ay = q.y - det.sin(q.h); }
}
/** Rien à faire : elle aligne une chaise, compte les autres, note. */
function flaneur(c: Caractere): void {
  c.face = POSTE.h;
  if (c.geste !== G.ALIGNE && c.geste !== G.COMPTE_CHAISES && c.geste !== G.NOTE) geste(c, G.ALIGNE);
  else if (c.tg > 5) geste(c, c.geste === G.ALIGNE ? G.COMPTE_CHAISES : c.geste === G.COMPTE_CHAISES ? G.NOTE : G.ALIGNE);
}
function renonce(c: Caractere): void { etape(c, VEILLE); chezLui(c); geste(c, G.REPOS); }

export const conduiteChaisiere: Conduite = (s: Caracteres, c: Caractere, p: Ped, e: Entree) => {
  const q = aElle(e), id = q ? chaiseDe(q) : 0, due = q !== null && !(c.n > 0 && id === c.k) && !(c.n > 1 && id === c.cas);
  c.allure = c.e === VIENT || c.e === COTE ? HATE : PAS;
  if (c.e === FINI) { c.n = 0; etape(c, VEILLE); }
  if (c.temps === 0 && c.e === VEILLE) c.n = 0;
  if (c.e === APAISE) { flaneur(c); chezLui(c); if (c.te > CALME) { oublier(c); c.n = 0; etape(c, VEILLE); } return; }
  if (c.e === VEILLE) {
    flaneur(c);
    if (!due) c.te = 0;
    else if (c.te >= ATTEND) { route(c, p, q); etape(c, VIENT); }
    return;
  }
  // debout avant qu'elle soit là, ou pendant qu'elle réclame : elle en reste là
  if (c.e !== RECLAME && (!due || c.te > ARRIVE_MAX)) { renonce(c); return; }
  if (c.e === VIENT) {
    geste(c, G.REPOS);
    if (det.hypot(p.st.x - c.ax, p.st.y - c.ay) > 0.45) { va(c, c.ax, c.ay); return; }
    if (c.reste === 2) {
      // du flanc, au large, à l'arrière
      c.reste = point(c, q!, 5, LARGE) ? 1 : 0; if (!c.reste) dernier(c, q!);
      va(c, c.ax, c.ay); return;
    }
    if (c.reste) { c.reste = 0; dernier(c, q!); va(c, c.ax, c.ay); return; }
    // dans son dos ; sous son nez, si le côté est libre
    if (point(c, q!, 0.95, FLANCS) && libre((p.st.x + c.ax) / 2, (p.st.y + c.ay) / 2)) va(c, c.ax, c.ay); else va(c, p.st.x, p.st.y);
    etape(c, COTE);
    return;
  }
  if (c.e === COTE) {
    geste(c, G.REPOS);
    if (det.hypot(p.st.x - c.bx, p.st.y - c.by) > 0.45 && c.te < 5) return;
    va(c, p.st.x, p.st.y); etape(c, RECLAME);
    return;
  }
  // RECLAME : tournée vers lui ; le ticket, la somme, puis le ruban
  if (q === null && c.geste !== G.RUBAN_TRAINE && c.geste !== G.CALCULE) { renonce(c); return; }
  c.face = q ? cap(p, q.x, q.y) : p.st.h;
  if (c.geste !== G.DECHIRE && c.geste !== G.RECLAME && c.geste !== G.RUBAN && c.geste !== G.RUBAN_TRAINE && c.geste !== G.CALCULE) {
    if (!tourne(c, p) || !peutDire(s, c, p, e)) { c.te = 0; return; }
    geste(c, G.DECHIRE); c.te = 0;
  }
  if (c.geste === G.DECHIRE) {
    if (c.te <= DECHIRE_S) return;
    if (c.n === 0) c.k = id; else if (c.n === 1) c.cas = id;
    c.n++; cran(s, c); c.te = 0;
    geste(c, c.n >= 3 ? G.RUBAN_TRAINE : c.n === 2 ? G.RUBAN : G.RECLAME);
    dire(s, c, c.n >= 3 ? P.TRENTE_SOUS : c.n === 2 ? P.L_AUTRE : P.DIX_SOUS, p, e);
    return;
  }
  if (c.geste === G.RUBAN_TRAINE) { if (c.te > CALCUL_S) { geste(c, G.CALCULE); c.te = 0; } return; }
  if (c.geste === G.CALCULE) {
    dire(s, c, P.EN_EUROS, p, e);
    // la règle des 8 s peut la faire attendre : elle compte encore
    if (c.te > CALCUL_S && (c.derniere === P.EN_EUROS || c.te > 12)) { etape(c, APAISE); geste(c, G.REPOS); chezLui(c); }
    return;
  }
  if (c.te > ENCAISSE_S) renonce(c);
};
