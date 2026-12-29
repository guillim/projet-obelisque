// Les deux boulistes (T859a ; `c.qui` : TIREUR ou POINTEUR). La partie tourne seule : ils lancent tour à tour, vont mesurer, ne sont
// pas d'accord, ramassent. Qui pousse le cochonnet les fige : ils le regardent, puis regardent le coupable, et l'un le remet en place.
// La troisième fois ils sont d'accord, épaule contre épaule ; puis ils se disputent de nouveau et se calment deux minutes.
// Deux moitiés : la conduite de chacun (appelée par pas.ts, seulement debout, libre et près du joueur) fait avancer la partie ;
// stepBoules (appelée après stepCaracteres) fait rouler cochonnet et boules sous ce qui les touche et note le coupable.
// `c.temps` des deux : les fois où le cochonnet a été poussé (0 à 3).
import * as det from '../../maths';
import { free } from '../../actor';
import type { CarState } from '../../car';
import type { Ped } from '../../peds';
import { staticGap, STATICS } from '../../world';
import { alea, cap, type Caractere, type Caracteres, chezLui, type Conduite, cran, dire, ecart, etape, geste, oublier, va } from './etat';
import { COCHONNET, POINTEUR, TIREUR } from './postes';
import { G, P } from './textes';

/** Phases de la partie (Partie.ph). */
export const JEU = 0, MESURE = 1, FIGE = 2, VOIT = 3, COUPABLE = 4, ACCORD = 5, DISPUTE = 6, REMET = 7;
/** Qui a poussé (Partie.qui). */
export const PERSONNE = 0, MOI = 1, PIETON = 2, VOITURE = 3;
export const LANCERS = 4;                // boules jouées par manche
export const LANCE_A = 0.9, VOL = 1.1, TOUR_S = 2.8;   // s : la boule quitte la main, son vol, un lancer entier
export const MESURE_S = 10, FIGE_S = 1.2, VOIT_S = 1.6, COUPABLE_S = 2, ACCORD_S = 6, DISPUTE_S = 8;
export const RAYON = 3.5;                // m : cochonnet et boules ne sortent pas de ce cercle autour du cochonnet au repos
export const TOUCHE = 0.4;               // m : un corps touche le cochonnet ou une boule (rayon d'un corps et de la boule)
export const FRAPPE = 0.9;               // m : un coup de pied ou de poing en cours porte jusque-là devant lui
const VMAX = 4, FREIN = 2.5;             // m/s et m/s² : le cochonnet roule au plus 3,2 m
const MARCHE_MAX = 10;                   // s : au-delà, qui n'arrive pas renonce
const EPAULE = 0.8;                      // m entre les deux, épaule contre épaule
// où chacun se met pour mesurer, depuis le cochonnet (au sud-ouest : le mur est à l'est)
const ECARTS = [[-0.75, -0.25], [0.05, -0.75]];

/** Une boule : sa place (z : sa hauteur en vol), et si elle est en jeu (sinon dans la main ou la poche : pas dessinée au sol). */
export interface Boule { x: number; y: number; z: number; la: boolean; x0: number; y0: number; x1: number; y1: number; t: number; vx: number; vy: number }
export interface Partie {
  /** Le cochonnet : sa place, sa hauteur, sa vitesse ; `porte` : qui le tient (TIREUR, POINTEUR), -1 : il est au sol. */
  x: number; y: number; z: number; vx: number; vy: number; porte: number;
  /** Les boules : 0 et 1 au tireur, 2 et 3 au pointeur. */ boules: Boule[];
  /** Phase, temps passé dedans (s), son étape (REMET : 0 il va le chercher, 1 il le porte, 2 il mesure). */ ph: number; pt: number; et: number;
  /** Lancers faits dans la manche, et rang de la manche. */ tour: number; manche: number;
  /** Le coupable : MOI, PIETON ou VOITURE, son rang, et où il est. */ qui: number; qi: number; qx: number; qy: number;
  /** Répliques dites dans la phase ; chacun est arrivé à sa place (tireur, pointeur). */ dit: number; pret: boolean[];
  /** REMET : `pt` au dernier pas de marche ; heure du dernier pas des vols, et du temps commun. */ depuis: number; vu: number; vuChrono: number;
}
const PARTIES = new WeakMap<Caracteres, Partie>();
const boule = (): Boule => ({ x: 0, y: 0, z: 0, la: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, vx: 0, vy: 0 });
/** La partie de ces boulistes : ce que lit le dessin. */
export function partie(s: Caracteres): Partie {
  let q = PARTIES.get(s);
  if (!q) PARTIES.set(s, q = { x: COCHONNET.x, y: COCHONNET.y, z: 0, vx: 0, vy: 0, porte: -1, boules: [boule(), boule(), boule(), boule()], ph: JEU, pt: 0, et: 0,
    tour: 0, manche: 0, qui: PERSONNE, qi: -1, qx: COCHONNET.x, qy: COCHONNET.y, dit: 0, pret: [false, false], depuis: 0, vu: -1, vuChrono: -1 });
  return q;
}
/** Le cochonnet est-il hors de sa place ? */
export const deplace = (q: Partie): boolean => det.hypot(q.x - COCHONNET.x, q.y - COCHONNET.y) > 0.05;
const incident = (ph: number): boolean => ph >= FIGE;
function phase(q: Partie, ph: number): void { q.ph = ph; q.pt = 0; q.et = 0; q.dit = 0; q.depuis = 0; q.pret[0] = q.pret[1] = false; }
/** Ramasse les boules et rejoue. */
function rejoue(q: Partie): void { for (const b of q.boules) b.la = false; q.tour = 0; q.manche++; phase(q, JEU); }

// --- ce qui roule ---------------------------------------------------------------------------------------------------------------
type Objet = { x: number; y: number; vx: number; vy: number };
const libre = (x: number, y: number): boolean => { for (let k = 0; k < STATICS.length; k++) if (staticGap(STATICS[k], x, y) < 0.04) return false; return true; };
/** Roule, freine, bute contre le décor et le bord du terrain. */
function roule(o: Objet, dt: number): void {
  const v = det.hypot(o.vx, o.vy); if (v === 0) return;
  const w = Math.max(0, v - FREIN * dt), x = o.x + o.vx * dt, y = o.y + o.vy * dt; o.vx *= w / v; o.vy *= w / v;
  if (det.hypot(x - COCHONNET.x, y - COCHONNET.y) > RAYON || !libre(x, y)) o.vx = o.vy = 0; else { o.x = x; o.y = y; }
}
/** Un corps (rayon `r`) en (x, y) à la vitesse (vx, vy) : l'objet est poussé devant lui. Vrai s'il a été chassé par un mouvement. */
function corps(o: Objet, x: number, y: number, vx: number, vy: number, r: number): boolean {
  const dx = o.x - x, dy = o.y - y, d = det.hypot(dx, dy); if (d >= r) return false;
  const nx = d > 0.001 ? dx / d : 1, ny = d > 0.001 ? dy / d : 0, v = det.hypot(vx, vy);
  const sx = x + nx * r, sy = y + ny * r;
  if (det.hypot(sx - COCHONNET.x, sy - COCHONNET.y) <= RAYON && libre(sx, sy)) { o.x = sx; o.y = sy; }
  if (v < 0.2) return false;
  const w = Math.min(VMAX, Math.max(det.hypot(o.vx, o.vy), v * 1.2)); o.vx = nx * w; o.vy = ny * w;
  return true;
}
/** Une voiture est un rectangle de 4,4 m sur 1,9 m. */
function voiture(o: Objet, c: CarState): boolean {
  const ch = det.cos(c.h), sh = det.sin(c.h), dx = o.x - c.x, dy = o.y - c.y, u = dx * ch + dy * sh, t = dy * ch - dx * sh;
  if (Math.abs(u) >= 2.25 || Math.abs(t) >= 1) return false;
  // le point de son axe le plus proche sert de centre : l'objet sort par le côté
  const a = Math.max(-1.25, Math.min(1.25, u));
  return corps(o, c.x + ch * a, c.y + sh * a, c.vx, c.vy, det.hypot(u - a, t) + 0.05 + Math.max(0, 1 - Math.abs(t)));
}
/** Le joueur à pied (null au volant) : `frappe` pendant qu'il donne un coup, `h` son cap. */
export interface Moi { x: number; y: number; h: number; vx: number; vy: number; frappe: boolean }

/** Un pas de ce qui roule. À appeler après stepCaracteres. Rien n'est calculé quand le joueur est à plus de 30 m des deux. */
export function stepBoules(s: Caracteres, peds: readonly Ped[], shown: number, moi: Moi | null, autos: readonly CarState[], dt: number): void {
  const a = s.c[TIREUR], b = s.c[POINTEUR];
  if (a.rang < 0 || b.rang < 0 || (a.loin && b.loin)) return;
  const q = partie(s);
  // un câlin (pas.ts remet c.e à 0, et lui seul) désarme les deux, sans attendre que le câliné soit rentré
  if (a.e === 0 || b.e === 0) {
    oublier(a); oublier(b); etape(a, 1); etape(b, 1);
    if (incident(q.ph)) { q.porte = -1; q.z = 0; rejoue(q); chezLui(a); chezLui(b); }
  }
  if (q.porte >= 0) { const c = s.c[q.porte]; if (!free(peds[c.rang])) { q.porte = -1; q.z = 0; } }
  let qui = PERSONNE, qi = -1;
  for (let n = -1; n < q.boules.length; n++) {
    const o: Objet = n < 0 ? q : q.boules[n];
    if (n < 0 ? q.porte >= 0 : !q.boules[n].la || q.boules[n].t < VOL) continue;
    if (moi) {
      let pousse = corps(o, moi.x, moi.y, moi.vx, moi.vy, TOUCHE);
      if (moi.frappe) { const ch = det.cos(moi.h), sh = det.sin(moi.h); pousse = corps(o, moi.x + ch * FRAPPE / 2, moi.y + sh * FRAPPE / 2, ch * 3, sh * 3, FRAPPE / 2 + 0.1) || pousse; }
      if (pousse && n < 0) { qui = MOI; qi = -1; }
    }
    for (let j = 0; j < shown; j++) {
      if (j === a.rang || j === b.rang) continue;
      const st = peds[j].st; if (Math.abs(st.x - o.x) < TOUCHE && Math.abs(st.y - o.y) < TOUCHE && corps(o, st.x, st.y, st.vx, st.vy, TOUCHE) && n < 0) { qui = PIETON; qi = j; }
    }
    for (let j = 0; j < autos.length; j++) { const c = autos[j]; if (Math.abs(c.x - o.x) < 3 && Math.abs(c.y - o.y) < 3 && voiture(o, c) && n < 0) { qui = VOITURE; qi = j; } }
    roule(o, dt);
  }
  if (qui !== PERSONNE) pousse(s, q, peds, qui, qi);
  // le coupable se suit des yeux, où qu'il aille
  if (q.qui === MOI && moi) { q.qx = moi.x; q.qy = moi.y; }
  else if (q.qui === PIETON) { q.qx = peds[q.qi].st.x; q.qy = peds[q.qi].st.y; }
  else if (q.qui === VOITURE && autos[q.qi]) { q.qx = autos[q.qi].x; q.qy = autos[q.qi].y; }
}
/** Le cochonnet vient d'être chassé : un nouvel incident, sauf pendant un autre ou tant qu'ils sont calmés. */
function pousse(s: Caracteres, q: Partie, peds: readonly Ped[], qui: number, qi: number): void {
  const calmes = s.c[TIREUR].temps >= 3 || s.c[POINTEUR].temps >= 3;
  if (incident(q.ph) && !(q.ph === REMET && q.et === 2)) { if (q.ph < ACCORD) { q.qui = qui; q.qi = qi; } return; }
  if (calmes) return;
  q.qui = qui; q.qi = qi; phase(q, FIGE);
  // ils se figent où ils sont, même en train de rentrer
  fige(s, s.c[TIREUR], peds); fige(s, s.c[POINTEUR], peds);
}
function fige(s: Caracteres, c: Caractere, peds: readonly Ped[]): void { cran(s, c); arret(c, peds[c.rang]); }

// --- la conduite de chacun --------------------------------------------------------------------------------------------------
/** Va là ; vrai une fois arrivé. */
function rend(c: Caractere, p: Ped, x: number, y: number): boolean {
  if (det.hypot(c.bx - x, c.by - y) > 0.1) { va(c, x, y); c.marche = true; c.bloque = c.essais = 0; return false; }
  return !c.marche && det.hypot(p.st.x - c.bx, p.st.y - c.by) < 0.5;
}
function arret(c: Caractere, p: Ped): void { va(c, p.st.x, p.st.y); c.marche = false; }
/** Les vols avancent une fois par pas, quel que soit celui des deux qui passe le premier. */
function vols(q: Partie, t: number, dt: number): void {
  if (q.vu === t) return;
  q.vu = t;
  for (const b of q.boules) {
    if (!b.la || b.t >= VOL) continue;
    b.t = Math.min(VOL, b.t + dt); const k = b.t / VOL;
    b.x = b.x0 + (b.x1 - b.x0) * k; b.y = b.y0 + (b.y1 - b.y0) * k; b.z = 4 * 1.2 * k * (1 - k) + (1 - k);
  }
}
/** Lance la boule suivante de ce joueur : le pointeur près du cochonnet ; le tireur chasse aussi la plus proche de l'autre. */
function lance(q: Partie, c: Caractere, p: Ped): void {
  const tireur = c.qui === TIREUR, b = q.boules[(tireur ? 0 : 2) + (q.tour >> 1) % 2];
  const a = alea(c) * 2 * Math.PI, r = tireur ? 0.3 + alea(c) * 0.6 : 0.15 + alea(c) * 0.45;
  b.la = true; b.t = 0; b.vx = b.vy = 0; b.x = b.x0 = p.st.x; b.y = b.y0 = p.st.y; b.z = 1; b.x1 = q.x + det.cos(a) * r * 0.8; b.y1 = q.y + det.sin(a) * r * 0.8;
  if (!libre(b.x1, b.y1)) { b.x1 = q.x - r; b.y1 = q.y; }
  if (!tireur) return;
  for (const o of q.boules.slice(2)) if (o.la && det.hypot(o.x - q.x, o.y - q.y) < 1) { o.vx = -1.6; o.vy = (alea(c) - 0.5) * 2; break; }
}

export const conduiteBouliste: Conduite = (s, c, p, e, dt) => {
  const q = partie(s), moi = c.qui === TIREUR ? 0 : 1, autre = s.c[c.qui === TIREUR ? POINTEUR : TIREUR];
  vols(q, s.t, dt);
  // un câlin (pas.ts remet c.e à 0) désarme les deux ; et deux minutes passées, l'incident est oublié
  if (incident(q.ph) && c.temps === 0 && autre.temps === 0 && q.ph !== REMET) rejoue(q);
  const versCochonnet = cap(p, q.x, q.y), versCoupable = cap(p, q.qx, q.qy);
  // chacun des deux mène la moitié des manches
  const meneur = (q.manche % 2 === 0) === (c.qui === POINTEUR);

  if (q.ph === JEU) {
    const aLui = (q.tour % 2 === 0) === (c.qui === POINTEUR);
    chezLui(c);
    c.face = versCochonnet;
    if (!aLui) { geste(c, G.REPOS); return; }
    if (c.marche) return;
    // il ne lance qu'une fois tourné vers le cochonnet
    if (q.pt === 0 && ecart(p.st.h, c.face) > 0.2) { geste(c, G.REPOS); return; }
    geste(c, c.qui === TIREUR ? G.TIRE : G.POINTE);
    const avant = q.pt; q.pt += dt;
    if (avant < LANCE_A && q.pt >= LANCE_A) lance(q, c, p);
    if (q.pt >= TOUR_S) { q.pt = 0; if (++q.tour >= LANCERS) phase(q, MESURE); }
    return;
  }
  if (q.ph === MESURE) {
    const [dx, dy] = ECARTS[moi], la = rend(c, p, q.x + dx, q.y + dy); q.pret[moi] = la;
    c.face = versCochonnet;
    geste(c, !la ? G.REPOS : meneur ? G.ACCROUPI : G.MESURE);
    // « Elle est bonne. » de l'un, puis « Elle est pas bonne. » de l'autre : jamais ensemble
    if (la && meneur && q.dit === 0 && q.pt > 1.5 && dire(s, c, P.BONNE, p, e)) q.dit = 1;
    if (la && !meneur && q.dit === 1 && dire(s, c, P.PAS_BONNE, p, e)) q.dit = 2;
    if (!meneur) return;
    q.pt += dt;
    // on ne mesure pas plus de deux fois la durée, arrivés ou non
    if ((q.pt > MESURE_S && q.pret[1 - moi]) || q.pt > 2 * MESURE_S) {
      chezLui(c); chezLui(autre);
      if (deplace(q)) { q.qui = PERSONNE; phase(q, REMET); } else rejoue(q);
    }
    return;
  }
  if (q.ph === FIGE || q.ph === VOIT || q.ph === COUPABLE) {
    arret(c, p); geste(c, G.FIGE);
    c.face = q.ph === FIGE ? p.st.h : q.ph === VOIT ? versCochonnet : versCoupable;
    // le temps ne court qu'une fois : au premier des deux qui est là
    if (q.ph !== FIGE || det.hypot(q.vx, q.vy) === 0) chrono(q, s.t, dt);
    if (q.ph === FIGE && q.pt > FIGE_S) phase(q, VOIT);
    else if (q.ph === VOIT && q.pt > VOIT_S) phase(q, COUPABLE);
    else if (q.ph === COUPABLE && q.pt > COUPABLE_S) phase(q, Math.max(c.temps, autre.temps) >= 3 ? ACCORD : REMET);
    return;
  }
  if (q.ph === ACCORD) {
    // côte à côte, en travers du regard vers le coupable, chacun de son côté du milieu
    const vx = q.qx - COCHONNET.x, vy = q.qy - COCHONNET.y, d = det.hypot(vx, vy) || 1, k = (moi ? -1 : 1) * EPAULE / 2;
    const la = rend(c, p, COCHONNET.x - 0.4 - vy / d * k, COCHONNET.y - 1 + vx / d * k); q.pret[moi] = la;
    c.face = versCoupable; geste(c, la ? G.BRAS_CROISES : G.REPOS);
    const ensemble = q.pret[0] && q.pret[1];
    if (la && meneur && ensemble && q.dit === 0 && q.pt > 1 && dire(s, c, P.ETAIT_BONNE, p, e)) q.dit = 1;
    chrono(q, s.t, dt, ensemble || q.pt > MARCHE_MAX);
    if ((q.pt > ACCORD_S && q.dit === 1) || q.pt > 2 * MARCHE_MAX) phase(q, DISPUTE);
    return;
  }
  if (q.ph === DISPUTE) {
    arret(c, p); c.face = cap(p, autre.bx, autre.by); geste(c, meneur ? G.MESURE : G.POINTE);
    if (meneur && q.dit === 0 && dire(s, c, P.PAS_BONNE, p, e)) q.dit = 1;
    if (!meneur && q.dit === 1 && dire(s, c, P.BONNE, p, e)) q.dit = 2;
    chrono(q, s.t, dt);
    // la chute est passée : deux minutes de calme à partir d'ici
    if ((q.pt > 2 && q.dit === 2) || q.pt > DISPUTE_S) { c.date = autre.date = s.t; phase(q, REMET); }
    return;
  }
  remet(s, q, c, p, dt);
};
/** Le temps d'une phase commune avance une fois par pas. */
function chrono(q: Partie, t: number, dt: number, court = true): void { if (court && q.vuChrono !== t) { q.vuChrono = t; q.pt += dt; } }

/** L'un va chercher le cochonnet, le rapporte, mesure, remesure, le décale d'un rien ; l'autre regarde. */
function remet(s: Caracteres, q: Partie, c: Caractere, p: Ped, dt: number): void {
  const meneur = c.qui === POINTEUR;
  c.face = cap(p, q.x, q.y);
  if (!meneur) { geste(c, G.REPOS); return; }
  q.pt += dt;
  // tombé en le portant, il l'a lâché : il retourne le chercher
  if (q.et === 1 && q.porte !== c.qui) { q.et = 0; q.pt = 0; }
  // à côté de lui, pas dessus
  const bout = q.et === 0 ? q : COCHONNET, la = q.et < 2 ? rend(c, p, bout.x - 0.3, bout.y - 0.35) : true;
  if (q.porte === c.qui) { q.x = p.st.x + det.cos(p.st.h) * 0.3; q.y = p.st.y + det.sin(p.st.h) * 0.3; q.z = 0.9; }
  if (q.et < 2) {
    if (!la) {
      geste(c, G.REPOS); q.depuis = q.pt;
      // quelqu'un est dessus : il renonce, regarde le coupable, puis recommence
      if (q.pt > MARCHE_MAX) { if (q.porte < 0) phase(q, q.qui === PERSONNE || c.temps >= 3 ? REMET : COUPABLE); else { q.porte = -1; q.z = 0; q.et = 2; q.pt = 0; } }
      return;
    }
    geste(c, G.REPLACE);
    if (q.pt - q.depuis < 1) return;
    if (q.et === 0) q.porte = c.qui;
    else { q.porte = -1; q.x = COCHONNET.x; q.y = COCHONNET.y; q.z = 0; q.vx = q.vy = 0; }
    q.et++; q.pt = 0; q.depuis = 0;
    return;
  }
  geste(c, q.pt < 2 ? G.ACCROUPI : q.pt < 3.5 ? G.MESURE : q.pt < 5 ? G.ACCROUPI : G.REPLACE);
  if (q.pt > 6) {
    // d'un rien
    if (!deplace(q)) q.x = COCHONNET.x + (q.manche % 2 ? 0.02 : -0.02);
    q.qui = PERSONNE; chezLui(c); chezLui(s.c[TIREUR]); rejoue(q);
  }
}
