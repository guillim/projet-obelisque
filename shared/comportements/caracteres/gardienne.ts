// La gardienne qui vient de laver (T865) : son seuil mouillé. Qui marche dessus y laisse des traces ; elle les suit des yeux, les efface derrière
// lui, et à la troisième fois s'assied sur son seau, à côté de vous dans le champ de la caméra, jamais derrière votre dos. Qui fait le tour est remercié. Elle ne quitte pas son trottoir. Comme la foule, les traces
// sont propres à ce téléphone.
import * as det from '../../maths';
import { STATICS, staticGap } from '../../world';
import type { Ped } from '../../peds';
import { CALME, cap, type Caractere, type Caracteres, chezLui, type Conduite, cran, dire, type Entree, etape, geste, oublier, PAS, peutDire, tourne, V_PIED, va } from './etat';
import { GARDIENNE, POSTES } from './postes';
import { G, P } from './textes';

/** La surface lavée devant sa porte : centre et demi-côtés (m), lue par le dessin. Elle laisse 1,5 m côté chaussée et 1,2 m côté façade. */
export const MOUILLE = { x: 12, y: 230.4, hw: 1.2, hh: 1.5 } as const;
/** Elle ne va pas au-delà : entre les bornes et la façade, à quelques pas de sa porte. */
export const TROTTOIR = { x0: 10.45, x1: 14, y0: 224, y1: 237 } as const;
export const N_TRACES = 16;
/** s : une trace oubliée là a séché. */
export const SECHE = 30;
/** Une semelle : où, son cap, quand (heure `Caracteres.t`, âge = s.t - t0), pied (-1 gauche, 1 droit) ; effacée, ou jamais posée : vue = false. */
export interface Trace { x: number; y: number; h: number; t0: number; pied: number; vue: boolean }
const PAS_TRACE = 0.6, ECART_PIED = 0.12;
const MARQUE = 1.8;                      // m : les semelles marquent encore après avoir quitté le mouillé
const PASSAGE = 1;                       // s hors du mouillé : y revenir est une nouvelle fois
const PORTEE = 1.1;                      // m : la longueur de sa serpillière
const HATE = 1.8, FROTTE_S = 0.5, ASSISE_S = 20, TOUR_LARGE = 5, REMERCIE = 30;

// Étapes (c.e) ; 0 : apaisé, d'où repart un câlin. c.n : sa place dans la ronde au repos ; c.reste : le temps passé à ce point
export const FINI = 0, VEILLE = 1, REGARDE = 2, EFFACE = 3, PLANTE = 4, SEAU = 5, APAISE = 6, MERCI = 7;

interface Memoire { traces: Trace[]; suivante: number; lx: number; ly: number; px: number; py: number; reste: number; pied: number; dehors: number; sur: boolean; cote: number; remercie: number; neuf: boolean }
const memoires = new WeakMap<Caractere, Memoire>();
function memoire(c: Caractere): Memoire {
  let m = memoires.get(c);
  if (!m) memoires.set(c, m = { traces: Array.from({ length: N_TRACES }, () => ({ x: 0, y: 0, h: 0, t0: 0, pied: 1, vue: false })), suivante: 0, lx: 1e6, ly: 1e6, px: 1e6, py: 1e6, reste: 0, pied: 1, dehors: PASSAGE, sur: false, cote: 0, remercie: -1e9, neuf: false });
  return m;
}
/** Les traces, pour le dessin : un tableau fixe, à ne pas modifier. */
export const traces = (c: Caractere): readonly Trace[] => memoire(c).traces;
const mouille = (x: number, y: number): boolean => Math.abs(x - MOUILLE.x) <= MOUILLE.hw && Math.abs(y - MOUILLE.y) <= MOUILLE.hh;

/** Les pas du joueur : pose les traces, dit s'il vient d'entrer sur le mouillé (`neuf`) ou d'en faire le tour (vrai). */
function suit(m: Memoire, s: Caracteres, e: Entree, dt: number): boolean {
  let tour = false; m.neuf = false;
  const pied = e.vehicule === V_PIED, saut = det.hypot(e.x - m.px, e.y - m.py) > 1;
  m.px = e.x; m.py = e.y;
  // un saut (voyage, ou elle n'a rien suivi pendant un moment) : on repart d'ici
  if (saut) { m.reste = 0; m.cote = 0; m.sur = false; }
  const sur = pied && mouille(e.x, e.y);
  if (sur) { if (!m.sur && m.dehors >= PASSAGE) m.neuf = true; m.dehors = 0; m.reste = MARQUE; m.cote = 0; }
  else m.dehors += dt;
  m.sur = sur;
  for (let i = 0; i < N_TRACES; i++) if (m.traces[i].vue && s.t - m.traces[i].t0 > SECHE) m.traces[i].vue = false;
  if (saut || !pied || (!sur && m.reste <= 0)) { m.lx = e.x; m.ly = e.y; }
  else if (m.neuf || det.hypot(e.x - m.lx, e.y - m.ly) >= PAS_TRACE) {
    const v = det.hypot(e.x - m.lx, e.y - m.ly);
    const t = m.traces[m.suivante]; m.suivante = (m.suivante + 1) % N_TRACES; m.pied = -m.pied;
    t.x = e.x + det.sin(e.h) * ECART_PIED * m.pied; t.y = e.y - det.cos(e.h) * ECART_PIED * m.pied; t.h = e.h; t.t0 = s.t; t.pied = m.pied; t.vue = true;
    if (!sur) m.reste -= v;
    m.lx = e.x; m.ly = e.y;
  }
  // le tour : d'un bord à l'autre de la flaque, à côté, sans y avoir mis le pied
  if (pied && !sur && Math.abs(e.x - MOUILLE.x) < TOUR_LARGE && Math.abs(e.y - MOUILLE.y) > MOUILLE.hh) {
    const cote = e.y > MOUILLE.y ? 1 : -1;
    if (m.cote === -cote && m.reste <= 0 && Math.abs(e.y - MOUILLE.y) < MOUILLE.hh + 1.5) tour = true;
    m.cote = cote;
  } else if (Math.abs(e.x - MOUILLE.x) >= TOUR_LARGE || Math.abs(e.y - MOUILLE.y) > MOUILLE.hh + 4) m.cote = 0;
  return tour;
}
/** La plus ancienne trace à effacer, à portée de son trottoir ; null : plus rien. */
function aEffacer(m: Memoire): Trace | null {
  let best: Trace | null = null;
  for (let i = 0; i < N_TRACES; i++) {
    const t = m.traces[i];
    if (!t.vue) continue;
    if (t.x < TROTTOIR.x0 - PORTEE || t.x > TROTTOIR.x1 + PORTEE || t.y < TROTTOIR.y0 - PORTEE || t.y > TROTTOIR.y1 + PORTEE) continue;
    if (!best || t.t0 < best.t0) best = t;
  }
  return best;
}
/** Celle qu'elle vise en ce moment, pour le dessin de sa serpillière ; null : aucune. */
export const viseTrace = (c: Caractere): Trace | null => aEffacer(memoire(c));
/** Va près de ce point sans quitter son trottoir. */
const vaSurTrottoir = (c: Caractere, x: number, y: number): void => va(c, Math.max(TROTTOIR.x0, Math.min(TROTTOIR.x1, x)), Math.max(TROTTOIR.y0, Math.min(TROTTOIR.y1, y)));

/** Son seau, la troisième fois (m) : de côté et un peu au-delà de vous, vu de la caméra, pour que votre corps ne la cache pas. */
export const SEAU_COTE = 1.5, SEAU_LONG = 0.8;
// la porte cochère dans son dos : elle ne s'assied pas devant
const devantPorte = (x: number, y: number): boolean => x > 12.9 && Math.abs(y - POSTES[GARDIENNE].y) < 1.2;
const PT = { x: 0, y: 0 };
/** Des deux côtés de vous, ramenés sur son trottoir, celui qui reste le plus décalé ; la porte et les pleins comptent contre. */
function seau(e: Entree): typeof PT {
  let mieux = -1e9;
  for (let k = -SEAU_COTE; k <= SEAU_COTE; k += 2 * SEAU_COTE) {
    const x = Math.max(TROTTOIR.x0, Math.min(TROTTOIR.x1, e.x + e.cdx * SEAU_LONG - e.cdy * k)), y = Math.max(TROTTOIR.y0, Math.min(TROTTOIR.y1, e.y + e.cdy * SEAU_LONG + e.cdx * k));
    const vu = Math.abs((y - e.y) * e.cdx - (x - e.x) * e.cdy) - (devantPorte(x, y) ? 0.6 : 0) - (STATICS.every(o => staticGap(o, x, y) > 0.35) ? 0 : 2);
    if (vu > mieux) { mieux = vu; PT.x = x; PT.y = y; }
  }
  return PT;
}
/** Au repos : elle lave ici, là, recule à sa porte, admire, voit une trace, recommence. */
const RONDE: readonly { x: number; y: number; g: number; s: number }[] = [
  { x: 12.4, y: 231.3, g: G.LAVE, s: 5 }, { x: 12.1, y: 229.6, g: G.LAVE, s: 5 }, { x: POSTES[GARDIENNE].x, y: POSTES[GARDIENNE].y, g: G.ADMIRE, s: 3 }, { x: 11.5, y: 230.8, g: G.FROTTE, s: 2.5 },
];
function ronde(c: Caractere, p: Ped, dt: number): void {
  const r = RONDE[c.n % RONDE.length]; va(c, r.x, r.y);
  if (det.hypot(p.st.x - r.x, p.st.y - r.y) > 0.45) { c.reste = 0; geste(c, G.REPOS); return; }
  c.face = c.poste.h; geste(c, r.g);
  if ((c.reste += dt) > r.s) { c.n++; c.reste = 0; }
}

export const conduiteGardienne: Conduite = (s: Caracteres, c: Caractere, p: Ped, e: Entree, dt: number) => {
  const m = memoire(c), tour = suit(m, s, e, dt), la = c.pres;
  c.allure = c.e === EFFACE || c.e === PLANTE ? HATE : PAS;
  if (c.e === FINI) { etape(c, VEILLE); c.n = 0; m.neuf = false; }
  if (c.e === APAISE) { if (c.te > CALME) { oublier(c); etape(c, VEILLE); } ronde(c, p, dt); return; }
  // une nouvelle fois sur le mouillé
  if (m.neuf && c.e !== SEAU && c.e !== PLANTE) { cran(s, c); etape(c, c.temps >= 3 ? PLANTE : REGARDE); }
  else if (tour && (c.e === VEILLE || c.e === EFFACE) && s.t - m.remercie > REMERCIE && peutDire(s, c, p, e)) { m.remercie = s.t; etape(c, MERCI); }
  if (c.e === VEILLE) { ronde(c, p, dt); return; }
  if (c.e === MERCI) {
    va(c, p.st.x, p.st.y); c.face = cap(p, e.x, e.y);
    if (c.geste !== G.MERCI) { if (!tourne(c, p)) { c.te = 0; return; } geste(c, G.MERCI); c.te = 0; }
    dire(s, c, P.MERCI, p, e);
    if (c.te > 2.5) { etape(c, VEILLE); chezLui(c); }
    return;
  }
  if (c.e === REGARDE) {
    // elle s'arrête, se tourne, suit les semelles des yeux jusqu'aux chaussures
    va(c, p.st.x, p.st.y); c.face = cap(p, e.x, e.y);
    if (c.geste !== G.SEMELLES && c.geste !== G.LEVEZ) { if (!tourne(c, p)) { c.te = 0; return; } geste(c, G.SEMELLES); c.te = 0; }
    if (c.te > 0.9) { if (c.temps >= 2) geste(c, G.LEVEZ); dire(s, c, c.temps >= 2 ? P.LEVEZ : P.LAVER, p, e); }
    if (c.te > 2) etape(c, EFFACE);
    return;
  }
  if (c.e === EFFACE) {
    const t = aEffacer(m);
    if (!t) {
      // plus une trace : elle attend un instant et rentre
      va(c, p.st.x, p.st.y); geste(c, G.ADMIRE);
      if (c.te > 1.5) { etape(c, VEILLE); chezLui(c); }
      return;
    }
    const dx = t.x - p.st.x, dy = t.y - p.st.y, d = det.hypot(dx, dy);
    c.face = det.atan2(dy, dx);
    if (d > PORTEE) { vaSurTrottoir(c, t.x - dx / d * 0.7, t.y - dy / d * 0.7); geste(c, G.EFFACE); c.te = 0; return; }
    va(c, p.st.x, p.st.y); geste(c, G.EFFACE);
    if (c.te > FROTTE_S) { t.vue = false; c.te = 0; }
    return;
  }
  if (c.e === PLANTE) {
    // elle plante sa serpillière à côté de vous (c.ax, c.ay : où vous étiez quand elle a choisi l'endroit)
    if (c.te < 0.05 || det.hypot(e.x - c.ax, e.y - c.ay) > 0.5) { const q = seau(e); c.ax = e.x; c.ay = e.y; va(c, q.x, q.y); }
    c.face = cap(p, e.x, e.y); geste(c, G.EFFACE);
    if (det.hypot(c.bx - p.st.x, c.by - p.st.y) <= 0.25 || c.te > 4) { va(c, p.st.x, p.st.y); etape(c, SEAU); }
    return;
  }
  // SEAU : la serpillière plantée, assise sur son seau, bras croisés
  c.face = cap(p, e.x, e.y);
  if (c.geste !== G.SEAU) { if (!tourne(c, p)) { c.te = 0; return; } geste(c, G.SEAU); c.te = 0; }
  dire(s, c, P.A_VOUS, p, e);
  if (c.te > ASSISE_S || (!la && c.te > 3)) { etape(c, APAISE); chezLui(c); c.n = 0; }
};
