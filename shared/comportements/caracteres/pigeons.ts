// La dame aux pigeons (T872a, docs/personnages-memorables.md §6) : elle sème des miettes. Qu'on fasse s'envoler son vol, elle se tourne
// lentement vers le coupable (pas toujours vous : `Flock.par`, `px`, `py`), le recompte, et son doigt finit sur vous. La troisième fois, elle
// jette ses miettes à vos pieds : tout le vol vous suit (`suivre`, shared/pigeons.ts) pendant 30 secondes.
import * as det from '../../maths';
import type { Ped } from '../../peds';
import { type Flock, suivre } from '../../pigeons';
import { alea, AUDIBLE, CALME, cap, type Caractere, type Caracteres, chezLui, type Conduite, cran, dire, type Entree, etape, geste, oublier, tourne, V_PIED, va } from './etat';
import { PIGEONS, POSTES } from './postes';
import { G, P } from './textes';

// Étapes (c.e). c.reste : son vol (rang + 1) ; c.vu : ses envols déjà vus ; c.note : l'heure du dernier regard ; c.cas : miettes jetées ; c.n : la volée suivait au pas d'avant ; (c.ax, c.ay) : le coupable.
export const SEME = 0, COUPABLE = 1, COMPTE = 2, INDEX = 3, APPROCHE = 4, JETTE = 5, APAISE = 6;
export const VOIT = 20;                  // m : d'elle, le coupable qu'elle remarque
export const SUITE_S = 30;
/** Elle compte quatre doigts, un tous les DOIGT s, tournée vers vous ; au cinquième, il manque Monique (T933). */
export const DOIGT = 0.55, MANQUE = 0.5 + 4 * DOIGT;
const COMPTE_S = 4.6;
const DEVANT = 3.4;                      // m : elle vient compter devant vous
const POSTE = POSTES[PIGEONS];

/** Son vol : celui dont le premier appui est le plus près de son poste, choisi une fois. */
function sonVol(c: Caractere, vols: readonly Flock[]): Flock | null {
  if (!c.reste) {
    let mieux = 25;
    for (let k = 0; k < vols.length; k++) { const d = det.hypot(vols[k].a[0] - POSTE.x, vols[k].a[1] - POSTE.y); if (d < mieux) { mieux = d; c.reste = k + 1; c.vu = vols[k].envols; } }
  }
  return vols[c.reste - 1] ?? null;
}
const ou = (f: Flock): [number, number] => (f.at ? f.b : f.a);
/** Vient à `m` mètres de vous, sans s'éloigner de plus de 8 m de sa place ; vrai : elle y est, ou n'ira pas plus loin. */
function presDe(c: Caractere, p: Ped, e: Entree, m: number): boolean {
  if (det.hypot(e.x - p.st.x, e.y - p.st.y) > m && det.hypot(p.st.x - POSTE.x, p.st.y - POSTE.y) < 8) { va(c, e.x, e.y); return false; }
  va(c, p.st.x, p.st.y); return true;
}
function seme(c: Caractere): void { etape(c, SEME); chezLui(c); }

export const conduitePigeons: Conduite = (s: Caracteres, c: Caractere, p: Ped, e: Entree) => {
  const f = sonVol(c, e.vols); if (!f) { geste(c, G.SEME); c.face = POSTE.h; return; }
  // ce qui s'est envolé pendant qu'elle ne regardait pas (joueur loin, à terre, pris) ne compte pas
  // le retour chez lui après vous avoir suivie est un envol aussi : il n'a pas de coupable
  const neuf = f.envols !== c.vu && s.t - c.note < 0.5 && f.suit <= 0 && !c.n;
  c.n = f.suit > 0 ? 1 : 0;
  c.vu = f.envols; c.note = s.t; c.pivot = 5;
  if (c.e === APAISE && (c.temps === 0 || c.te > CALME)) { oublier(c); etape(c, SEME); }
  if (c.e === SEME || c.e === APAISE) {
    if (neuf && det.hypot(f.px - p.st.x, f.py - p.st.y) < VOIT) {
      if (c.e === SEME) cran(s, c);
      c.ax = f.px; c.ay = f.py; etape(c, COUPABLE);
      return;
    }
    const [x, y] = ou(f);
    c.face = det.hypot(x - p.st.x, y - p.st.y) < 12 ? cap(p, x, y) : POSTE.h;
    if (c.geste !== G.SEME) geste(c, G.SEME);
    // le prénom de l'un, de temps en temps
    else if (c.tg > 7 + alea(c) * 6) { dire(s, c, P.GERARD, p, e); c.tg = 0; }
    return;
  }
  if (c.e === COUPABLE) {
    c.pivot = 1.4; c.face = cap(p, c.ax, c.ay); geste(c, G.COUPABLE);
    if (tourne(c, p) || c.te > 2.5) dire(s, c, P.PAS_FINI, p, e);
    // si c'est vous, elle vient d'abord sous votre nez, sans quitter son coin
    const vous = c.te > 2 && det.hypot(e.x - c.ax, e.y - c.ay) < 6 && e.vehicule === V_PIED, loin = vous && !presDe(c, p, e, DEVANT);
    if (c.te > (loin ? 8 : 4) && !f.live) { va(c, p.st.x, p.st.y); etape(c, COMPTE); }
    return;
  }
  if (c.e === COMPTE) {
    // sur ses doigts, face à vous si vous êtes là : de dos ou de profil, rien ne se lit
    [c.ax, c.ay] = ou(f); geste(c, G.COMPTE_VOL);
    c.face = det.hypot(e.x - p.st.x, e.y - p.st.y) < AUDIBLE ? cap(p, e.x, e.y) : cap(p, c.ax, c.ay);
    const dit = c.derniere === P.MONIQUE && s.t - c.dite <= c.te;
    if (!dit && c.te > MANQUE) dire(s, c, P.MONIQUE, p, e);
    // la phrase attend son tour (8 s entre deux), pas indéfiniment
    if (c.te > (dit ? COMPTE_S : 8)) etape(c, INDEX);
    return;
  }
  const d = det.hypot(e.x - p.st.x, e.y - p.st.y), [fx, fy] = ou(f);
  const peut = e.vehicule === V_PIED && d < AUDIBLE && det.hypot(e.x - fx, e.y - fy) < 25;
  if (c.e === INDEX) {
    c.face = cap(p, e.x, e.y); geste(c, G.INDEX_PIGEONS);
    if (c.te > 3) { if (c.temps >= 3 && peut) etape(c, APPROCHE); else seme(c); }
    return;
  }
  if (c.e === APPROCHE) {
    c.face = cap(p, e.x, e.y); geste(c, G.REPOS);
    // jusqu'à vos pieds, sans s'éloigner de plus de 8 m de sa place
    if (!presDe(c, p, e, 2.5) && c.te < 6) return;
    va(c, p.st.x, p.st.y);
    if (peut) { etape(c, JETTE); c.cas = 0; } else seme(c);
    return;
  }
  c.face = cap(p, e.x, e.y); geste(c, G.MIETTES);
  if (c.te < 0.8) return;
  if (!c.cas) { c.cas = 1; suivre(f, SUITE_S); }
  const dit = c.derniere === P.COURAGE && s.t - c.dite <= c.te;
  if (!dit) dire(s, c, P.COURAGE, p, e);
  // la phrase attend son tour (8 s entre deux)
  if (c.te > (dit ? 4 : 9)) { etape(c, APAISE); chezLui(c); }
};
