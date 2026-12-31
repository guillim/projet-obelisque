// T1229 : les réactions entre PNJ. Trois lignes du tableau de reactions.md : trajets qui se frôlent (épaules, parfois excuse ou
// protestation), groupe dont un est touché, regard suivi ; plus le salut rare de deux passants qui se croisent. Pur, déterministe,
// sans rendu ; tirages d'un flux à soi ; rien n'est alloué dans un pas. Les paires sont revues par sixièmes (10 fois par seconde).
import * as det from '../maths';
import * as G from './reaction-genres';
import { lancer, permis, social, N_CURIEUX, N_GRINCHEUX, N_JOVIAL, N_PRESSE, N_TIMIDE, O_FACE, O_PAS, PRES_M, type Reac, type Sujet } from './reactions';

export const PLAFOND_ENTRE = 2;                              // réactions sociales en cours au-delà desquelles rien ne part entre PNJ
export const FROLE_M = 1, BOUSCULE_M = 0.65, FROLE_S = 1;    // m, m, s : écart prévu d'un frôlement, d'une bousculade, et dans combien de temps au plus
export const SALUT_M = 1.8;                                  // m : on se salue d'un peu moins loin que les yeux baissés
export const PAIRE_S = 45;                                   // s avant que la même paire recommence
export const REPOS_ENTRE = 10, REPOS_ENTRE_ALEA = 6, REPOS_EPAULE = 3;
export const POINT_M = 2, SUIVI_M = 8, VOIT_M = 30;          // m : même point regardé ; passant proche ; portée du regard vers ce point
export const PART_SUIVI = 1 / 3, REPOS_REGARD = 15;          // un passant sur trois ; s avant de se reposer la question
export const GROUPE_M = 8;                                   // m : un membre du groupe plus loin ne s'en mêle pas
const TRANCHES = 6;

/** Une personne vue d'ici : `la` elle est à l'écran, `libre` elle peut réagir (debout, sans geste, rien avec un joueur), `grp` son
 *  groupe (-1 seule), (px, py) le point qu'elle regarde quand `regarde`. */
export interface Membre extends Sujet { grp: number; la: boolean; libre: boolean; regarde: boolean; px: number; py: number }
export interface Entre { r: number; pas: number; t: number; paire: Float64Array; repos: Float64Array; regard: Float64Array; genre: Uint8Array; dans: Float64Array; vers: Float64Array }
export function makeEntre(n: number, graine = 1229): Entre {
  return { r: graine, pas: 0, t: 0, paire: new Float64Array(n * n), repos: new Float64Array(n), regard: new Float64Array(n), genre: new Uint8Array(n), dans: new Float64Array(n), vers: new Float64Array(n) };
}
/** Le rang i change de personne : ses rencontres sont oubliées. */
export function oublierEntre(E: Entre, i: number): void {
  const n = E.repos.length;
  for (let j = 0; j < n; j++) E.paire[i * n + j] = E.paire[j * n + i] = 0;
  E.repos[i] = E.regard[i] = E.dans[i] = 0; E.genre[i] = 0;
}
const alea = (E: Entre) => { E.r = (Math.imul(E.r, 1664525) + 1013904223) >>> 0; return E.r / 4294967296; };
const enCours = (tous: readonly Reac[]) => { let n = 0; for (let i = 0; i < tous.length; i++) if (tous[i].genre !== 0 && social(tous[i].genre)) n++; return n; };
/** Lance g sans toucher aux repos envers les joueurs : croiser un passant ne prive pas le joueur de son coup d'œil. */
function faire(E: Entre, tous: readonly Reac[], i: number, s: Membre, g: number, vers: number): boolean {
  const k = tous[i];
  if (!permis(s, g) || (social(g) && enCours(tous) >= PLAFOND_ENTRE)) return false;
  const rs = k.reposS, rr = k.reposR;
  lancer(k, tous, s, g, vers, true); k.reposS = rs; k.reposR = rr; k.entre = true;
  E.repos[i] = E.t + k.d + (social(g) ? REPOS_ENTRE + REPOS_ENTRE_ALEA * alea(E) : REPOS_EPAULE);
  return true;
}
const prete = (E: Entre, k: Reac, s: Membre, i: number) => s.la && s.libre && k.genre === 0 && k.ordre === 0 && k.suivant === 0 && E.genre[i] === 0 && E.repos[i] <= E.t;

/** Un pas, après les réactions envers les joueurs. */
export function pasEntre(E: Entre, tous: readonly Reac[], gens: readonly Membre[], dt: number): void {
  const n = E.repos.length, tranche = E.pas++ % TRANCHES; E.t += dt;
  for (let i = 0; i < n; i++) {
    // l'excuse ou la protestation, une fois l'épaule passée
    if (E.genre[i] === 0 || (E.dans[i] -= dt) > 0) continue;
    const g = E.genre[i]; E.genre[i] = 0;
    if (gens[i].la && gens[i].libre && tous[i].genre === 0) faire(E, tous, i, gens[i], g, E.vers[i]);
  }
  for (let i = tranche; i < n; i += TRANCHES) {
    const a = gens[i]; if (!prete(E, tous[i], a, i)) continue;
    let fait = false;
    for (let j = 0; j < n && !fait; j++) if (j !== i) fait = rencontre(E, tous, gens, i, j);
    if (!fait && !a.regarde && E.regard[i] <= E.t) suivreRegard(E, tous, gens, i);
  }
}

// deux personnes : frôlement (les deux trajets s'approchent à moins de FROLE_M d'ici FROLE_S) ou salut de qui se croise face à face
function rencontre(E: Entre, tous: readonly Reac[], gens: readonly Membre[], i: number, j: number): boolean {
  const a = gens[i], b = gens[j], n = E.repos.length;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx > 3 || dx < -3 || dy > 3 || dy < -3 || !b.la || (a.grp >= 0 && a.grp === b.grp) || E.paire[i * n + j] > E.t) return false;
  const va = a.v, vb = b.v; if (va < 0.5 && vb < 0.5) return false;
  const d = det.hypot(dx, dy), rvx = det.cos(b.h) * vb - det.cos(a.h) * va, rvy = det.sin(b.h) * vb - det.sin(a.h) * va, rv2 = rvx * rvx + rvy * rvy;
  if (rv2 < 0.36) return false;
  const tca = -(dx * rvx + dy * rvy) / rv2; if (tca <= 0) return false;
  const mx = dx + rvx * tca, my = dy + rvy * tca, ecart = det.hypot(mx, my);
  const vers = det.atan2(dy, dx);
  const frole = ecart < FROLE_M && tca < FROLE_S;
  if (!frole) {
    // face à face à portée de salut, sans se frôler
    if (d > PRES_M || d < SALUT_M - 0.6 || ecart > SALUT_M) return false;
    const face = (det.cos(a.h) * dx + det.sin(a.h) * dy) / d, face2 = -(det.cos(b.h) * dx + det.sin(b.h) * dy) / d;
    if (face < 0.5 || face2 < 0.5 || !prete(E, tous[j], b, j)) return false;
  }
  E.paire[i * n + j] = E.paire[j * n + i] = E.t + PAIRE_S;
  if (!frole) { saluer(E, tous, gens, i, j, vers); return true; }
  // les épaules s'effacent chez qui marche
  const oui = prete(E, tous[j], b, j);
  if (va >= 0.5) faire(E, tous, i, a, G.REAC_EPAULE, vers);
  if (oui && vb >= 0.5) faire(E, tous, j, b, G.REAC_EPAULE, vers + Math.PI);
  // bousculés : un seul des deux dit quelque chose, et pas toujours
  if (ecart < BOUSCULE_M && !excuse(E, tous, a, i, vers) && oui) excuse(E, tous, b, j, vers + Math.PI);
  return true;
}
function excuse(E: Entre, tous: readonly Reac[], s: Membre, i: number, vers: number): boolean {
  const g = s.nuance === N_GRINCHEUX ? G.REAC_PROTESTE : s.nuance === N_JOVIAL || s.nuance === N_TIMIDE ? G.REAC_PAUMES : 0;
  if (!g || s.garde || !permis(s, g) || alea(E) >= 0.5) return false;
  E.genre[i] = g; E.dans[i] = (tous[i].genre !== 0 ? tous[i].d : 0) + 0.1; E.vers[i] = vers;
  return true;
}
// la plupart des croisements ne donnent rien : un jovial hoche une fois sur deux et l'autre lui répond, un curieux regarde parfois
function saluer(E: Entre, tous: readonly Reac[], gens: readonly Membre[], i: number, j: number, vers: number): void {
  const a = gens[i], b = gens[j], aj = a.nuance === N_JOVIAL, bj = b.nuance === N_JOVIAL;
  if (aj || bj) {
    if (alea(E) >= 0.5) return;
    if (a.nuance !== N_PRESSE && !a.garde) faire(E, tous, i, a, G.REAC_SALUT_TETE, vers);
    if (b.nuance !== N_PRESSE && !b.garde && ((aj && bj) || alea(E) < 0.5)) faire(E, tous, j, b, G.REAC_SALUT_TETE, vers + Math.PI);
    return;
  }
  if (a.nuance === N_CURIEUX && alea(E) < 0.3) faire(E, tous, i, a, G.REAC_COUP_OEIL, vers);
  if (b.nuance === N_CURIEUX && alea(E) < 0.3) faire(E, tous, j, b, G.REAC_COUP_OEIL, vers + Math.PI);
}

// au moins deux personnes proches regardent le même point : un passant sur trois y jette un coup d'œil
function suivreRegard(E: Entre, tous: readonly Reac[], gens: readonly Membre[], i: number): void {
  const s = gens[i];
  for (let j = 0; j < gens.length; j++) {
    const a = gens[j];
    if (j === i || !a.la || !a.regarde) continue;
    const dx = a.x - s.x, dy = a.y - s.y; if (dx * dx + dy * dy > SUIVI_M * SUIVI_M) continue;
    const px = a.px - s.x, py = a.py - s.y; if (px * px + py * py > VOIT_M * VOIT_M) continue;
    let deux = false;
    for (let m = 0; m < gens.length && !deux; m++) {
      const b = gens[m]; if (m === j || m === i || !b.la || !b.regarde) continue;
      const ex = b.px - a.px, ey = b.py - a.py; deux = ex * ex + ey * ey <= POINT_M * POINT_M;
    }
    if (!deux) continue;
    // trop de monde réagit déjà : il se reposera la question
    if (enCours(tous) >= PLAFOND_ENTRE) return;
    E.regard[i] = E.t + REPOS_REGARD;
    if (alea(E) < PART_SUIVI) faire(E, tous, i, s, G.REAC_COUP_OEIL, det.atan2(py, px));
    return;
  }
}

/** Un membre du groupe est touché par qui se tient en (ax, ay), victime en (vx, vy) : les autres se tournent vers la cause ; un seul
 *  jovial s'interpose, paumes ouvertes. Appelé après le sursaut (reactions.ts : bruit). Vrai s'il vient de s'interposer. */
export function groupeTouche(E: Entre, k: Reac, s: Membre, i: number, ax: number, ay: number, vx: number, vy: number, pris: boolean): boolean {
  if (s.garde || (vx - s.x) * (vx - s.x) + (vy - s.y) * (vy - s.y) > GROUPE_M * GROUPE_M) return false;
  const vers = det.atan2(ay - s.y, ax - s.x);
  k.ordre = O_FACE; k.ot = 3; k.ofh = vers; k.ofa = true; k.impose = false; E.genre[i] = 0;
  if (pris || s.nuance !== N_JOVIAL || s.enfant) return false;
  k.suivant = G.REAC_PAUMES; k.suivantD = k.attend = 0; k.suivantPasse = false; k.vers = vers;
  // il vient se mettre entre les deux, sans coller l'agresseur
  const mx = vx + (ax - vx) * 0.45 - s.x, my = vy + (ay - vy) * 0.45 - s.y, d = det.hypot(mx, my);
  k.impose = true;
  if (d > 0.3) { k.ordre = O_PAS; k.ot = Math.min(1.4, d / 1.2); k.ox = mx / d; k.oy = my / d; k.ov = 1.2; }
  return true;
}
