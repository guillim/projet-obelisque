// L'agent au sifflet (T869a, docs/personnages-memorables.md §6) : il règle une circulation qui ne le regarde pas. Vous traversez à côté des
// bandes : sifflet, doigt sur vous puis sur le passage ; la fois d'après « Revenez. On recommence. » En voiture sur le trottoir ou le
// terre-plein : la main qui arrête. Sur les bandes, il retient pour vous une file imaginaire. La troisième faute, il dresse la contravention,
// recule pour la relire, se retrouve sur la chaussée hors du passage, se siffle et se la donne. Tout cela à quelques mètres de vous et
// tourné vers vous : à pied, il vous rejoint sans quitter le terre-plein, la place ou les bandes. Où marche le joueur : `Entree.sol` (sol.ts).
import * as det from '../../maths';
import type { Ped } from '../../peds';
import { surfaceAt } from '../../world';
import { alea, CALME, cap, type Caractere, type Caracteres, chezLui, type Conduite, cran, dire, type Entree, etape, geste, oublier, PAS, SOL_BANDES, SOL_CHAUSSEE, SOL_TROTTOIR, tourne, V_COURSE, V_MOTO, V_PIED, V_VOITURE, va } from './etat';
import { POSTES, AGENT } from './postes';
import { G, P } from './textes';

// Étapes (c.e). c.cas : sa faute (1 : en voiture) ; c.k : déjà sifflé, il attend qu'on en sorte ; c.reste : secondes sans faute ; c.note : la
// file de cette traversée est faite ; c.n : quand il a commencé à verbaliser, ou son geste après le sifflet (0 : pas encore) ; c.klaxons compte les coups de sifflet (pour le son) ; (c.ax, c.ay) : où il va.
export const CIRCULE = 0, SIFFLET = 1, FILE = 2, PROCES = 3, RELIT = 4, POUR_MOI = 5, APAISE = 6;
export const PORTEE = 28;                // m : de lui, les fautes qu'il voit
const SORTI = 1.5;                       // s hors de faute avant qu'il puisse resiffler
/** À pied, il vient à PRES m de vous (plus loin que PRES + 0,8, il se remet en route) ; en voiture il reste à distance, sur le terre-plein. */
export const PRES = 4.5;
const PRET = 10, PRESSE = 2.6;           // m : d'une voiture ; m/s : son pas pour vous rejoindre
/** Après le sifflet, son geste attend qu'on puisse le lire (T933) : à LISIBLE m (à pied), à PRET + 1 (en voiture), ou ATTENTE s au plus ;
 *  tenu TENU s. Au bout d'ATTENTE, plus loin que ça, il renonce (T980 : à 14 m on ne lit rien) : ni geste ni phrase, et la faute ne compte pas. */
export const LISIBLE = 6, ATTENTE = 8, TENU = 4.5;
const APPROCHE = { x0: -22, x1: -12, y0: 26, y1: 44 };
/** Où il peut venir à pied : la place et le terre-plein (x à partir de `x0`), et les bandes (y de `b0` à `b1`) jusqu'à `ouest`. */
export const SUR = { x0: -23.5, x1: -8, y0: 22, y1: 48, ouest: -27, b0: 29, b1: 37 };
/** Où il recule pour relire : sur la chaussée, à côté des bandes (y de 28 à 38), hors de la file des voitures (x = -29). */
export const RECUL = { x: -26.5, nord: 41, sud: 25 };
const POSTE = POSTES[AGENT];
const borne = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** 0 : rien à redire ; 1 : à pied sur la chaussée ; 2 : en voiture sur le trottoir ou le terre-plein. */
function faute(p: Ped, e: Entree): number {
  if (det.hypot(e.x - p.st.x, e.y - p.st.y) > PORTEE) return 0;
  if (e.vehicule === V_PIED) return e.sol === SOL_CHAUSSEE ? 1 : 0;
  if (e.vehicule !== V_VOITURE && e.vehicule !== V_COURSE && e.vehicule !== V_MOTO) return 0;
  // autour de lui il n'y a pas de « trottoir » au sens du sol : le terre-plein en tient lieu
  return e.sol === SOL_TROTTOIR || surfaceAt(e.x, e.y) === 'island' ? 2 : 0;
}
function siffle(c: Caractere): void { geste(c, G.SIFFLE); c.tg = 0; c.klaxons++; }
function chez(c: Caractere): void { c.allure = PAS; chezLui(c); }
function rentre(c: Caractere): void { etape(c, CIRCULE); chez(c); }
/** S'approche du fautif sans descendre sur la chaussée ; vrai : il est encore en chemin. */
function approche(c: Caractere, p: Ped, e: Entree): boolean {
  const d = det.hypot(e.x - p.st.x, e.y - p.st.y);
  if (e.vehicule !== V_PIED) {
    if (d > PRET) { c.ax = borne(e.x, APPROCHE.x0, APPROCHE.x1); c.ay = borne(e.y, APPROCHE.y0, APPROCHE.y1); va(c, c.ax, c.ay); }
    return false;
  }
  if (d <= PRES + 0.8 && c.marche === false) return false;
  let y = borne(e.y + (p.st.y - e.y) * PRES / (d || 1), SUR.y0, SUR.y1), x = e.x + (p.st.x - e.x) * PRES / (d || 1);
  const bandes = (v: number): boolean => v >= SUR.b0 && v <= SUR.b1;
  x = borne(x, bandes(y) && bandes(p.st.y) ? SUR.ouest : SUR.x0, SUR.x1);
  // des bandes vers la place : d'abord tout droit hors de la chaussée, jamais en biais
  if (p.st.x < SUR.x0 - 0.3 && !bandes(y)) { x = SUR.x0; y = p.st.y; }
  c.ax = x; c.ay = y; c.allure = PRESSE; va(c, x, y);
  return det.hypot(x - p.st.x, y - p.st.y) > 0.8;
}
/** Où relire : sur la chaussée hors des bandes, au plus près de lui sans vous marcher dessus. */
function recul(p: Ped, e: Entree): number {
  let y = RECUL.nord, mieux = Infinity;
  for (const v of [RECUL.nord, RECUL.nord + 3, RECUL.nord + 6, RECUL.sud, RECUL.sud - 3]) {
    const d = Math.abs(v - p.st.y); if (d < mieux && det.hypot(RECUL.x - e.x, v - e.y) >= 3) { mieux = d; y = v; }
  }
  return y;
}

const horsPortee = (c: Caractere, p: Ped, e: Entree): boolean => det.hypot(e.x - p.st.x, e.y - p.st.y) > (c.cas === 1 ? PRET + 1 : LISIBLE);
function renonce(c: Caractere): void { c.temps = Math.max(0, c.temps - 1); rentre(c); }

export const conduiteAgent: Conduite = (s: Caracteres, c: Caractere, p: Ped, e: Entree, dt: number) => {
  const f = faute(p, e);
  c.reste = f ? 0 : c.reste + dt;
  if (c.reste > SORTI) c.k = 0;
  if (e.sol !== SOL_BANDES && c.reste > SORTI) c.note = 0;
  if (c.e === APAISE && (c.temps === 0 || c.te > CALME)) { oublier(c); etape(c, CIRCULE); }
  if (c.e === CIRCULE || c.e === FILE) {
    if (f && !c.k) {
      c.k = 1; c.cas = f - 1; cran(s, c);
      if (c.temps >= 3) { etape(c, PROCES); c.n = 0; } else { etape(c, SIFFLET); c.n = 0; siffle(c); }
      return;
    }
  }
  if (c.e === CIRCULE) {
    if (e.vehicule === V_PIED && e.sol === SOL_BANDES && !c.note && det.hypot(e.x - p.st.x, e.y - p.st.y) < PORTEE) { c.note = 1; etape(c, FILE); return; }
    c.face = POSTE.h;
    // la circulation à grands gestes, et la main qui arrête ce qui ne vient pas
    if (c.geste !== G.CIRCULATION && c.geste !== G.STOP) geste(c, G.CIRCULATION);
    else if (c.geste === G.CIRCULATION && c.tg > 4 + alea(c) * 4) { geste(c, G.STOP); c.klaxons++; }
    else if (c.geste === G.STOP && c.tg > 2) geste(c, G.CIRCULATION);
    return;
  }
  if (c.e === APAISE) { c.face = POSTE.h; if (c.geste !== G.CIRCULATION) geste(c, G.CIRCULATION); return; }
  if (c.e === FILE) {
    // face au nord : la file qu'il retient n'existe pas
    const enChemin = approche(c, p, e); c.face = Math.PI / 2; geste(c, G.FILE);
    const dit = c.derniere === P.CIRCULEZ && s.t - c.dite <= c.te;
    if (!dit && (tourne(c, p) || c.te > 1)) dire(s, c, P.CIRCULEZ, p, e);
    if (c.te > (dit && !enChemin ? 3.5 : 9)) rentre(c);
    return;
  }
  if (c.e === SIFFLET) {
    approche(c, p, e); c.face = cap(p, e.x, e.y);
    // le sifflet d'abord, le bâton en l'air ; la suite une fois arrêté, assez près pour qu'on la lise
    if (!c.n) {
      if (c.te < 1.4 || (c.te < ATTENTE && (det.hypot(p.st.vx, p.st.vy) > 0.2 || horsPortee(c, p, e)))) return;
      if (horsPortee(c, p, e)) { renonce(c); return; }
      c.n = c.te;
    }
    const id = c.cas === 1 ? P.UN_TROTTOIR : c.temps < 2 ? P.LE_PASSAGE : P.RECOMMENCE;
    // le bâton vers les bandes, sans vous tourner le dos, la main qui arrête, ou « Revenez »
    geste(c, id === P.UN_TROTTOIR ? G.STOP : id === P.LE_PASSAGE ? G.BANDES : G.REVENEZ);
    const dit = c.derniere === id && s.t - c.dite <= c.te;
    if (!dit) dire(s, c, id, p, e);
    // la phrase attend son tour (8 s entre deux), pas indéfiniment
    if (c.te - c.n > (dit ? TENU : 8)) rentre(c);
    return;
  }
  if (c.e === PROCES) {
    c.face = cap(p, e.x, e.y);
    // il vous rejoint d'abord (8 s au plus), puis il écrit
    if (approche(c, p, e) && c.te < 8) { geste(c, G.REPOS); c.n = c.te; return; }
    // commencé, il finit ; sinon il attend d'être lu, ou range son carnet
    if (c.geste !== G.PROCES && horsPortee(c, p, e)) { if (c.te < 8) { geste(c, G.REPOS); c.n = c.te; } else renonce(c); return; }
    geste(c, G.PROCES);
    if (c.te - c.n > 3.5) { etape(c, RELIT); c.allure = PAS; c.ax = RECUL.x; c.ay = recul(p, e); va(c, c.ax, c.ay); }
    return;
  }
  if (c.e === RELIT) {
    geste(c, G.RELIT); va(c, c.ax, c.ay); c.face = cap(p, e.x, e.y);
    if (det.hypot(p.st.x - c.ax, p.st.y - c.ay) < 0.6) { etape(c, POUR_MOI); va(c, p.st.x, p.st.y); siffle(c); geste(c, G.POUR_MOI); }
    // empêché d'y aller : il la relira chez lui
    else if (c.te > 16) { etape(c, APAISE); chez(c); }
    return;
  }
  geste(c, G.POUR_MOI); va(c, c.ax, c.ay); c.face = cap(p, e.x, e.y); dire(s, c, P.C_EST_POUR_MOI, p, e);
  if (c.te > 4) { etape(c, APAISE); chez(c); }
};
