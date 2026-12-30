// Les places (T856a) : le jeu a autant de personnages qu'on veut, mais six promeneurs seulement les jouent (RANGS, postes.ts). Les places
// vont aux personnages les plus proches du joueur ; une place ne change de main que si personne ne peut le voir. Qui perd la sienne garde
// son état (mémoire, étape) et le retrouve en revenant. Six personnages ou moins, tous sur la place : chacun a la sienne et rien ici ne tourne.
// Un poste dans une zone (T856c) n'existe que zone ouverte. Le joueur y arrive par la porte et voit loin : on y paraît donc comme ses passants
// (client/src/jeu/vie-zones.ts), d'un coup hors de l'image, sinon loin et en sortant de terre. La zone fermée, la place est rendue ; un rang
// que personne ne tient est absent (peds.ts).
import * as det from '../../maths';
import { dansAire, zoneOuverte } from '../../zones';
import { free } from '../../actor';
import { absenter, type Ped } from '../../peds';
import { type Caractere, type Caracteres, type Entree, geste, PAS } from './etat';
import { poser, RANGS } from './postes';
import { G } from './textes';

export const HORS = 60;                  // m : plus près que cela du joueur, une place ne change jamais de main
export const MARGE = 15;                 // m : avance de qui tient déjà une place, pour ne pas en changer sans cesse
export const VUE = 180;                  // m : au-delà, un passant ne fait plus que quelques points à l'écran, même en face
export const LOIN_VUE = 45;              // m : en vue, un personnage d'une zone ne sort de terre que plus loin que cela de la caméra (passants : APPARAIT_D)
export const DOS = 20;                   // m : hors de l'image, il peut paraître dès cette distance du joueur ; et en vue, au pas où sa zone s'ouvre
export const MONTEE = 1.2;               // s : le temps de sortir de terre
const AVANCE = 60;                       // m : avance d'un poste d'une zone ouverte : il lui faut sa place avant que le joueur soit devant
const CONE = 0.42;                       // cosinus : à moins de 65° de l'axe de la caméra, il peut être dans l'image (marge comprise)
const TOUS = 30;                         // pas entre deux examens
const ordre: number[] = [], loin: number[] = [], voulu: boolean[] = [];

/** Personne ne peut voir ce point : à plus de HORS du joueur, et hors de l'image ou à plus de VUE de la caméra. */
export function cache(e: Entree, x: number, y: number): boolean {
  return e.coupe || (det.hypot(x - e.x, y - e.y) > HORS && det.hypot(x - e.cx, y - e.cy) > HORS && horsImage(e, x, y));
}
function horsImage(e: Entree, x: number, y: number): boolean {
  const dx = x - e.cx, dy = y - e.cy, d = det.hypot(dx, dy), a = det.hypot(e.cdx, e.cdy);
  // caméra presque à la verticale : la direction au sol ne dit plus rien
  return d > VUE || (a > 0.3 && dx * e.cdx + dy * e.cdy < CONE * d * a);
}
/** Peut-il paraître à son poste ? Sur la place, seulement caché. `neuve` : sa zone s'ouvre à ce pas, avec tout ce qu'elle contient. */
function paraitrait(e: Entree, c: Caractere, neuve: string): boolean {
  const q = c.poste; if (e.coupe || q.lieu === undefined) return cache(e, q.x, q.y);
  if (det.hypot(q.x - e.x, q.y - e.y) <= DOS) return false;
  return q.lieu === neuve || horsImage(e, q.x, q.y) || det.hypot(q.x - e.cx, q.y - e.cy) >= LOIN_VUE;
}
const libre = (s: Caracteres, c: Caractere, p: Ped, e: Entree): boolean => free(p) && p.lull <= 0 && !c.pris && c.reac <= 0 && s.parleur !== c.qui && cache(e, p.st.x, p.st.y);

const DERNIER_RANG = Math.max(...RANGS);
/** Au plus un changement (deux places pour deux inséparables) tous les TOUS pas ; tous d'un coup quand l'image a sauté. */
export function stepPlaces(s: Caracteres, peds: Ped[], e: Entree): void {
  // un monde réduit, sans les rangs des personnages (essais de la boucle de jeu) : personne pour les jouer
  if (!s.tourne || peds.length <= DERNIER_RANG) return;
  const neuve = zones(s, peds, e);
  if (e.coupe) { s.examen = 0; for (let k = 0; k < RANGS.length && examine(s, peds, e, neuve); k++); return; }
  if (++s.examen >= TOUS || neuve !== '') { s.examen = 0; examine(s, peds, e, neuve); }
}
/** Suit les zones des postes. Renvoie celle qui vient de s'ouvrir, '' sinon. La zone fermée, qui en venait rend sa place : tout de suite si le sol
 *  est parti sous lui avec le décor, sinon (poussé jusque sur la place) dès que personne ne le voit ; d'ici là il attend debout (pas.ts). */
function zones(s: Caracteres, peds: Ped[], e: Entree): string {
  let neuve = '';
  for (const c of s.c) {
    if (c.poste.lieu === undefined) continue;
    const o = zoneOuverte(c.poste.lieu); if (o && !c.ouvert) neuve = c.poste.lieu; c.ouvert = o;
    if (c.rang < 0 || peds[c.rang].duo) continue;
    const p = peds[c.rang];
    if (!dansAire(p.st.x, p.st.y, -1) || (!o && cache(e, p.st.x, p.st.y))) { sort(s, c); absenter(p); }
  }
  return neuve;
}
/** Vrai si quelqu'un a changé. */
function examine(s: Caracteres, peds: Ped[], e: Entree, neuve: string): boolean {
  const n = s.c.length;
  for (let q = 0; q < n; q++) {
    const c = s.c[q], a = c.rang >= 0 ? peds[c.rang].st : c.poste;
    loin[q] = det.hypot(a.x - e.x, a.y - e.y) - (c.rang >= 0 ? MARGE : 0) - (c.poste.lieu !== undefined && c.ouvert ? AVANCE : 0); voulu[q] = false; ordre[q] = q;
  }
  for (let q = 0; q < n; q++) { const a = s.c[q].poste.avec; if (a !== undefined) loin[q] = loin[a] = Math.min(loin[q], loin[a]); }
  // tri par insertion : une quinzaine de personnages, et l'ordre change peu
  for (let k = 1; k < n; k++) { const q = ordre[k]; let j = k - 1; while (j >= 0 && loin[ordre[j]] > loin[q]) { ordre[j + 1] = ordre[j]; j--; } ordre[j + 1] = q; }
  let pleines = 0;
  for (let k = 0; k < n; k++) {
    const q = ordre[k], a = s.c[q].poste.avec ?? -1, faut = a >= 0 ? 2 : 1;
    if (!voulu[q] && s.c[q].ouvert && (a < 0 || s.c[a].ouvert) && pleines + faut <= RANGS.length) { voulu[q] = true; if (a >= 0) voulu[a] = true; pleines += faut; }
  }
  // qui attend une place, du plus proche au plus lointain ; `un` : le premier d'entre eux qui n'a pas d'inséparable
  let un: Caractere | null = null;
  const r1 = rangLibre(s, -1), r2 = r1 < 0 ? -1 : rangLibre(s, r1);
  for (let k = 0; k < n; k++) {
    const c = s.c[ordre[k]]; if (!voulu[c.qui] || c.rang >= 0 || !paraitrait(e, c, neuve)) continue;
    const a = c.poste.avec === undefined ? null : s.c[c.poste.avec]; if (a && !paraitrait(e, a, neuve)) continue;
    if (!a && r1 >= 0) { entre(s, c, r1, peds, e); return true; }
    if (a && r2 >= 0) { entre(s, a, r1, peds, e); entre(s, c, r2, peds, e); return true; }
    const v = cede(s, peds, e, false, -1);
    if (!a && v) { entre(s, c, sort(s, v), peds, e); return true; }
    if (a && v && r1 >= 0) { entre(s, a, r1, peds, e); entre(s, c, sort(s, v), peds, e); return true; }
    // deux à placer : deux inséparables cèdent ensemble, ou deux personnages seuls
    const b = a ?? un; if (!b) { un = c; continue; }
    const d = cede(s, peds, e, true, -1), v1 = d ?? v, v2 = d ? s.c[d.poste.avec!] : v && cede(s, peds, e, false, v.qui);
    if (v1 && v2) { entre(s, b, sort(s, v1), peds, e); entre(s, c, sort(s, v2), peds, e); return true; }
  }
  // personne à placer avec lui : deux inséparables cèdent quand même devant un poste d'une zone, le joueur y sera bientôt ; l'autre rang reste libre
  const d = un?.poste.lieu === undefined ? null : cede(s, peds, e, true, -1); if (!d) return false;
  const r = sort(s, s.c[d.poste.avec!]); absenter(peds[r]); entre(s, un!, sort(s, d), peds, e); return true;
}
/** Un rang que personne ne tient, après celui-ci ; -1 : aucun. */
function rangLibre(s: Caracteres, apres: number): number {
  for (let k = RANGS.indexOf(apres) + 1; k < RANGS.length; k++) { let pris = false; for (const c of s.c) if (c.rang === RANGS[k]) pris = true; if (!pris) return RANGS[k]; }
  return -1;
}
/** Le plus lointain de ceux qui peuvent rendre leur place sans être vus : seul, ou avec son inséparable. */
function cede(s: Caracteres, peds: Ped[], e: Entree, deux: boolean, sauf: number): Caractere | null {
  for (let j = s.c.length - 1; j >= 0; j--) {
    const v = s.c[ordre[j]]; if (voulu[v.qui] || v.rang < 0 || v.qui === sauf || (v.poste.avec !== undefined) !== deux || !libre(s, v, peds[v.rang], e)) continue;
    if (!deux) return v;
    const a = s.c[v.poste.avec!]; if (libre(s, a, peds[a.rang], e)) return v;
  }
  return null;
}
/** Rend sa place, et le rang qu'il tenait. */
function sort(s: Caracteres, de: Caractere): number {
  const r = de.rang; de.rang = -1; de.quitte = s.t; de.phrase = -1; de.pres = de.arrive = de.marche = false; de.loin = true; de.pris = de.reac = de.bloque = de.secours = de.essais = de.via.length = 0; geste(de, G.REPOS);
  de.velo = de.assis = 0; de.veutAssis = false; de.allure = PAS;
  if (s.parleur === de.qui) s.parleur = -1;
  return r;
}
function entre(s: Caracteres, a: Caractere, rang: number, peds: Ped[], e: Entree): void {
  a.rang = rang; a.paru = e.coupe || horsImage(e, a.poste.x, a.poste.y) ? 1 : 0;
  // l'étape a continué de vieillir en son absence
  a.te += s.t - a.quitte; a.face = a.poste.h; a.bx = a.poste.x; a.by = a.poste.y; poser(peds[rang], a.poste);
}
