// Qui joue chaque personnage, et quand. Chacun a son rang à vie (RANGS, postes.ts) : ceux de la place y sont du début à la fin de la partie, et
// rien ne change jamais de main (T932 : à six rangs pour dix personnages, on arrivait devant un poste vide une fois sur deux).
// Un poste dans une zone (T856c) n'existe que zone ouverte : son rang est absent (peds.ts) le reste du temps. Le joueur y arrive par la porte et
// voit loin : on y paraît donc comme ses passants (client/src/jeu/vie-zones.ts), d'un coup hors de l'image, sinon loin et en sortant de terre.
import * as det from '../../maths';
import { dansAire, zoneOuverte } from '../../zones';
import { absenter, type Ped } from '../../peds';
import { type Caractere, type Caracteres, type Entree, geste, PAS } from './etat';
import { poser, RANGS } from './postes';
import { G } from './textes';

export const HORS = 60;                  // m : plus près que cela du joueur, personne ne disparaît
export const VUE = 180;                  // m : au-delà, un passant ne fait plus que quelques points à l'écran, même en face
export const LOIN_VUE = 45;              // m : en vue, un personnage d'une zone ne sort de terre que plus loin que cela de la caméra (passants : APPARAIT_D)
export const DOS = 20;                   // m : hors de l'image, il peut paraître dès cette distance du joueur
export const MONTEE = 1.2;               // s : le temps de sortir de terre
const CONE = 0.42;                       // cosinus : à moins de 65° de l'axe de la caméra, il peut être dans l'image (marge comprise)
// m : à l'ouverture de sa zone, le joueur à moins de ça de son poste, il attend son dos
const SUR_LUI = 2;

/** Personne ne peut voir ce point : à plus de HORS du joueur, et hors de l'image ou à plus de VUE de la caméra. */
export function cache(e: Entree, x: number, y: number): boolean {
  return e.coupe || (det.hypot(x - e.x, y - e.y) > HORS && det.hypot(x - e.cx, y - e.cy) > HORS && horsImage(e, x, y));
}
function horsImage(e: Entree, x: number, y: number): boolean {
  const dx = x - e.cx, dy = y - e.cy, d = det.hypot(dx, dy), a = det.hypot(e.cdx, e.cdy);
  // caméra presque à la verticale : la direction au sol ne dit plus rien
  return d > VUE || (a > 0.3 && dx * e.cdx + dy * e.cdy < CONE * d * a);
}
/** Peut-il paraître à son poste, dans sa zone ? `neuve` : elle s'ouvre à ce pas, avec tout ce qu'elle contient : il paraît avec le décor,
 *  même à quelques mètres (T980 : la dame du banc, à 14 m de sa porte), sauf sur les pieds du joueur. */
function paraitrait(e: Entree, c: Caractere, neuve: boolean): boolean {
  const q = c.poste; if (e.coupe) return true;
  const d = det.hypot(q.x - e.x, q.y - e.y);
  if (neuve) return d > SUR_LUI;
  if (d <= DOS) return false;
  return horsImage(e, q.x, q.y) || det.hypot(q.x - e.cx, q.y - e.cy) >= LOIN_VUE;
}

/** Les personnages des zones, à chaque pas : ils paraissent zone ouverte, et rendent leur rang (absent) quand elle se ferme : tout de suite si le
 *  sol est parti sous eux avec le décor, sinon (poussés jusque sur la place) dès que personne ne les voit ; d'ici là ils attendent debout (pas.ts). */
export function stepPlaces(s: Caracteres, peds: Ped[], e: Entree): void {
  for (const c of s.c) {
    const lieu = c.poste.lieu, rang = RANGS[c.qui];
    // un monde réduit, sans son rang (essais de la boucle de jeu) : personne pour le jouer
    if (lieu === undefined || rang >= peds.length) continue;
    const ouvert = zoneOuverte(lieu), neuve = ouvert && !c.ouvert; c.ouvert = ouvert;
    const p = peds[rang];
    if (c.rang >= 0 && !p.duo && (!dansAire(p.st.x, p.st.y, -1) || (!ouvert && cache(e, p.st.x, p.st.y)))) { sort(s, c); absenter(p); }
    if (c.rang < 0 && ouvert && paraitrait(e, c, neuve)) entre(s, c, rang, peds, e, neuve);
  }
}
/** Quitte la zone : son état de conduite s'efface, sa mémoire et son étape restent. */
function sort(s: Caracteres, de: Caractere): void {
  de.rang = -1; de.quitte = s.t; de.phrase = -1; de.pres = de.arrive = de.marche = false; de.loin = true; de.pris = de.reac = de.bloque = de.secours = de.essais = de.via.length = 0; geste(de, G.REPOS);
  de.velo = de.assis = 0; de.veutAssis = false; de.allure = PAS;
  if (s.parleur === de.qui) s.parleur = -1;
}
function entre(s: Caracteres, a: Caractere, rang: number, peds: Ped[], e: Entree, neuve: boolean): void {
  a.rang = rang; a.paru = e.coupe || neuve || horsImage(e, a.poste.x, a.poste.y) ? 1 : 0;
  // l'étape a continué de vieillir en son absence
  a.te += s.t - a.quitte; a.face = a.poste.h; a.bx = a.poste.x; a.by = a.poste.y; poser(peds[rang], a.poste);
}
