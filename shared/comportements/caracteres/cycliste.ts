// Le cycliste furieux (T866a, docs/personnages-memorables.md §6) : il va et vient sur sa piste et sonne même vide. Quelqu'un ou quelque chose
// devant lui : arrêt net, pied à terre, la sonnette de plus en plus vite, « La piste ! » ; il n'a pas l'idée de passer à côté. La troisième
// fois, il descend, contourne en poussant son vélo et remonte plus loin. À vélo vous aussi : « Ah ! Enfin. » De quoi rouler : velo.ts.
// Devant vous à pied, il ne s'arrête pas nez à nez : il se range de côté par rapport à votre caméra, qui sinon le cacherait derrière vous.
import { CAR_OFF, CAR_R } from '../../car';
import * as det from '../../maths';
import type { Ped } from '../../peds';
import { staticGap, STATICS } from '../../world';
import { cap, type Caractere, type Caracteres, type Conduite, cran, dire, type Entree, etape, geste, V_COURSE, V_PIED, V_VOITURE } from './etat';
import { EN_SELLE, freiner, PISTE, POUSSE, pousser, rouler, V_VELO } from './velo';
import { G, P } from './textes';

// Étapes (c.e). c.n : son sens (1 : vers l'est) ; (c.ax, c.ay) : ce qui le gêne, c.note : sa demi-longueur ; c.cas : la chute est faite (il se
// calme) ; c.k : le point du détour ; c.reste : secondes avant le prochain coup de sonnette ; c.vu : salué ; c.ah : secondes de voie libre ;
// c.klaxons compte les coups de sonnette (pour le son).
export const ROULE = 0, ARRET = 1, CONTOURNE = 2, REMONTE = 3;
/** Son va-et-vient (m, le long de la piste). La piste va de -55 à 35, mais elle traverse à l'ouest une chaussée où l'on roule à 20 m/s et une
 *  borne la touche en x = -23,6 : il reste sur le terre-plein et la place. */
export const X0 = -20, X1 = 32;
const VOIT = 3, LACHE = 3.8;             // m devant lui : il freine en deçà du premier (arrêt vers 1,5 m), repart au-delà du second
const COTE = 0.9, COTE_AUTO = 1.4;       // m : demi-largeur de ce qui le gêne, personne, voiture
/** Devant vous à pied : il se range à partir de VUE m, à COTE_VU m de côté et LONG_VU m plus loin que vous vu de la caméra. */
export const VUE = 6, COTE_VU = 1.5, LONG_VU = 0.8;
const LIBRE = 0.8, PATIENCE = 8;         // s : voie libre avant de repartir ; au même arrêt, un cran de plus toutes les PATIENCE

// le regard de devant() : d'où il regarde, vers où, et le plus proche trouvé (aucune allocation par pas)
let ox = 0, oy = 0, ux = 0, uy = 0, mieux = 0;
function voit(c: Caractere, x: number, y: number, cote: number, demi: number): void {
  const dx = x - ox, dy = y - oy, devantLui = dx * ux + dy * uy, long = devantLui - (demi ? demi - COTE_AUTO + 0.6 : 0);
  if (devantLui > 0 && long < mieux && Math.abs(dy * ux - dx * uy) < cote) { mieux = long; c.ax = x; c.ay = y; c.note = demi; }
}
/** Le plus proche devant lui, entre lui et (bx, PISTE.y) : sa distance, noté dans (c.ax, c.ay, c.note) ; Infinity : la voie est libre. */
function devant(c: Caractere, p: Ped, bx: number, e: Entree, tous: readonly Ped[]): number {
  ox = p.st.x; oy = p.st.y; mieux = Infinity;
  const d = det.hypot(bx - ox, PISTE.y - oy) || 1; ux = (bx - ox) / d; uy = (PISTE.y - oy) / d;
  if (e.vehicule === V_VOITURE || e.vehicule === V_COURSE) {
    const fx = det.cos(e.h) * CAR_OFF, fy = det.sin(e.h) * CAR_OFF;
    for (let k = -1; k <= 1; k++) voit(c, e.x + fx * k, e.y + fy * k, COTE_AUTO, CAR_OFF + CAR_R);
  } else voit(c, e.x, e.y, COTE, 0);
  for (let i = 0; i < tous.length; i++) { const q = tous[i]; if (q !== p && !q.absent && Math.abs(q.st.x - ox) < 12) voit(c, q.st.x, q.st.y, COTE, 0); }
  return mieux;
}
function sonne(c: Caractere, dt: number, pas: number): void { if ((c.reste -= dt) <= 0) { c.klaxons++; c.reste = pas; } }
/** La place où se ranger, à côté de vous ; le côté où il est déjà, l'autre si un obstacle y est. */
function range(p: Ped, e: Entree): typeof PT {
  const long = (p.st.x - e.x) * e.cdx + (p.st.y - e.y) * e.cdy > 0 ? LONG_VU : -LONG_VU;
  let k = (p.st.y - e.y) * e.cdx - (p.st.x - e.x) * e.cdy >= 0 ? COTE_VU : -COTE_VU;
  for (let i = 0; i < 2; i++, k = -k) {
    PT.x = e.x + e.cdx * long - e.cdy * k; PT.y = e.y + e.cdy * long + e.cdx * k;
    if (STATICS.every(o => staticGap(o, PT.x, PT.y) > 0.6)) break;
  }
  return PT;
}
const salue = (c: Caractere, e: Entree, p: Ped): boolean => e.cycle && c.pres && Math.abs(e.y - PISTE.y) < 2 && det.hypot(e.x - p.st.x, e.y - p.st.y) < 8;
/** Les trois points du détour : à côté, au-delà, puis de retour sur la piste. */
const PT = { x: 0, y: 0 };
function point(c: Caractere, k: number): typeof PT {
  const cote = c.ay > PISTE.y ? -1 : 1, long = c.note ? c.note + 1 : 1, large = c.note ? c.note + 0.3 : 1.6;
  const x = c.ax + c.n * (k === 0 ? -long * 0.6 : k === 1 ? long : long + 1);
  PT.x = Math.max(X0 - 2, Math.min(X1 + 2, x)); PT.y = k === 2 ? PISTE.y : PISTE.y + cote * large;
  return PT;
}

export const conduiteCycliste: Conduite = (s: Caracteres, c: Caractere, p: Ped, e: Entree, dt: number, tous: readonly Ped[]) => {
  if (c.temps === 0) c.cas = 0;
  if (!c.n) c.n = det.cos(p.st.h) >= 0 ? 1 : -1;
  if (c.vu && det.hypot(e.x - p.st.x, e.y - p.st.y) > 14) c.vu = 0;
  c.pivot = 5;
  const bout = c.n > 0 ? X1 : X0;
  if (c.e === ROULE) {
    // secoué, il est à pied : il remonte d'abord
    if (c.velo === POUSSE) { etape(c, REMONTE); return; }
    if (Math.abs(p.st.x - bout) < 0.6) { c.n = -c.n; return; }
    if (salue(c, e, p) && !c.vu) { c.vu = 1; geste(c, G.SALUT_VELO); c.tg = 0; dire(s, c, P.ENFIN, p, e); }
    const loin = devant(c, p, bout, e, tous), vous = e.vehicule === V_PIED && c.ax === e.x && c.ay === e.y;
    if (loin < (vous ? VUE : VOIT)) {
      // k 0 : il lui reste à se ranger à côté de vous
      etape(c, ARRET); c.ah = 0; c.reste = 0.8; c.k = vous ? 0 : 1; freiner(c, p); c.velo = EN_SELLE;
      if (!c.cas && !salue(c, e, p)) cran(s, c);
      return;
    }
    rouler(c, p, bout, PISTE.y);
    if (c.geste === G.SALUT_VELO && c.tg < 1.5) return;
    if (c.geste === G.SONNE && c.tg < 0.8) return;
    if (c.geste !== G.PEDALE) geste(c, G.PEDALE);
    // il sonne même quand il n'y a personne
    else if (c.tg > 6) { geste(c, G.SONNE); c.klaxons++; }
    return;
  }
  if (c.e === ARRET) {
    // rangé, vous n'êtes plus dans son couloir : tant que vous restez où il vous a vu (c.ax, c.ay), la piste est prise
    const tient = c.ax === e.x && c.ay === e.y || e.vehicule === V_PIED && !c.note && det.hypot(e.x - c.ax, e.y - c.ay) < 1;
    const ax = c.ax, ay = c.ay, note = c.note, loin = devant(c, p, bout, e, tous);
    c.ah = loin < LACHE || tient ? 0 : c.ah + dt;
    if (loin >= LACHE) { c.ax = ax; c.ay = ay; c.note = note; }
    if (c.ah > LIBRE) { etape(c, ROULE); return; }
    freiner(c, p);
    if (!c.k) {
      const q = range(p, e), d = det.hypot(q.x - p.st.x, q.y - p.st.y);
      if (d > 0.35 && c.te < 3) { rouler(c, p, q.x, q.y); c.allure = Math.min(V_VELO, 0.8 + d * 1.6); geste(c, G.PEDALE); return; }
      c.k = 1; c.te = 0.5;
    }
    if (c.ah === 0) c.face = cap(p, c.ax, c.ay);
    if (salue(c, e, p)) {
      // un confrère : il attend sans un coup de sonnette
      geste(c, G.SALUT_VELO); if (!c.vu && dire(s, c, P.ENFIN, p, e)) c.vu = 1;
      return;
    }
    if (c.te > 2 && (c.temps >= 3 || c.cas)) { etape(c, CONTOURNE); c.k = 0; return; }
    if (c.te > PATIENCE) { cran(s, c); c.te = 1; }
    if (c.te < 0.8) { geste(c, G.PIED_A_TERRE); return; }
    if (c.te > 2.6 && c.te < 4.4 && !c.cas) geste(c, G.PEINTURE);
    else { geste(c, G.SONNE_VITE); sonne(c, dt, Math.max(0.2, 1 - c.te * 0.15)); }
    // à la troisième fois il garde sa salive pour « Je descends. »
    if (!c.cas && c.temps < 3 && c.te < 2.5) dire(s, c, P.PISTE, p, e);
    return;
  }
  if (c.e === CONTOURNE) {
    geste(c, G.POUSSE);
    if (c.temps >= 3 && !c.cas) dire(s, c, P.JE_DESCENDS, p, e);
    let q = point(c, c.k);
    if (det.hypot(p.st.x - q.x, p.st.y - q.y) < 0.6) {
      if (c.k >= 2) { if (c.temps >= 3) c.cas = 1; etape(c, REMONTE); freiner(c, p); return; }
      q = point(c, ++c.k);
    }
    pousser(c, q.x, q.y);
    // pas la place de passer : il remonte là, et repartira comme il peut
    if (c.te > 15) etape(c, REMONTE);
    return;
  }
  freiner(c, p); geste(c, G.REMONTE); c.face = cap(p, bout, PISTE.y);
  if (c.te > 0.8) c.velo = EN_SELLE;
  if (c.te > 1.2) { c.velo = EN_SELLE; etape(c, ROULE); }
};
