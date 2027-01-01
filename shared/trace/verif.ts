// La relecture d'une trace (T706) : un temps seul ne se vérifie pas, le trajet si. Marges larges, tirées des constantes du jeu : un joueur honnête
// refusé coûte plus qu'un tricheur accepté. Ce qui n'est pas vérifiable (les tirs du biathlon, les murs) ne l'est pas.
import * as det from '../maths';
import { DEFAULT_CAR, F1_CAR, MOTO_CAR } from '../car';
import { POINTE_SKI } from '../glisse';
import { COINS } from '../proto';
import { ANNEAU, EPREUVES, projeter, sur, TIR, traceDe, type Epreuve, type Pt, type Trace as Piste } from '../stade';
import { VITESSE } from '../vitesse';
import { EPREUVE_GP, EPREUVE_PIGEON, EPREUVE_SAUT, PLANCHERS, type EpreuveRec } from '../records';
import { rejouerPigeon, rejouerSaut } from './jeux';
import { BORD, courbure, demi, DEPART_S, grille, LONGUEUR, PILOTES, projeter as projeterGp, type Projection } from '../gp';
import { ASPI, F1_DRS, ZONES_DRS } from '../drs';
import { CLE, lire, SAUT, type Point } from './trace';
import { START_LINE } from '../world';
import { PISTE, versLieu } from '../bosses';

/** Vitesses admises (m/s) : la voiture ou la moto la plus rapide et 35 % (chocs, pentes) ; à skis et patins, deux fois et demie la pointe. */
export const V_ROUTE = 1.35 * Math.max(DEFAULT_CAR.maxSpeed, F1_CAR.maxSpeed, MOTO_CAR.maxSpeed), V_GLISSE = 2.5 * POINTE_SKI;
/** La vitesse se juge sur des fenêtres de cette durée, avec ces mètres en plus (voiture reposée hors d'un obstacle, arrondis). */
const FENETRE_S = 4, JEU_M = 8;
/** Portée d'une étoile en voiture (jeu/pas.ts) et ce qu'on lui ajoute. */
const ETOILE = 2.4 + 1;
/** Stade : saut voulu le plus long (retour en piste à 26 m, du tapis à la piste) et jalons à passer dans l'ordre à chaque tour. */
const SAUT_M = 45, JALONS = 8;
/** Retours en piste : nombre admis, temps d'un saut au suivant (sortir de 9 m pendant 1,6 s, ou de 26 m) et avance tolérée à l'arrondi (m). */
const RETOURS = 100, RETOUR_S = 0.7, RETOUR_M = 3;

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => det.hypot(b.x - a.x, b.y - a.y);
/** Distance du point q au segment ab. */
function pres(a: Point, b: Point, q: { x: number; y: number }): number {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, k = l > 0 ? Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / l)) : 0;
  return det.hypot(a.x + dx * k - q.x, a.y + dy * k - q.y);
}
/** Plus vite que permis, sur toute fenêtre de quelques secondes : le chemin parcouru, hors sauts voulus. */
function vite(l: Point[], v: number): boolean {
  let de = 1, long = 0;
  for (let i = 1; i < l.length; i++) {
    if (l[i].k === SAUT) { de = i + 1; long = 0; continue; }
    long += dist(l[i - 1], l[i]);
    while (de < i && l[i].t - l[de].t >= FENETRE_S) { long -= dist(l[de - 1], l[de]); de++; }
    if (long > v * (l[i].t - l[de - 1].t) + JEU_M) return true;
  }
  return false;
}
/** Un tour en voiture : de la ligne à la ligne, en tournant autour de l'obélisque. */
function tour(l: Point[], s: number): string | null {
  const a = l[0], b = l[l.length - 1], surLigne = (q: Point) => Math.abs(q.y - START_LINE.y) <= 4 && q.x >= START_LINE.x0 - 4 && q.x <= START_LINE.x1 + 4;
  if (!surLigne(a) || !surLigne(b)) return 'ligne';
  if (Math.abs(b.t - s) > 0.06) return 'duree';
  if (l.some(q => q.k === SAUT) || vite(l, V_ROUTE)) return 'vitesse';
  let tourne = 0;
  for (let i = 1; i < l.length; i++) {
    let d = det.atan2(l[i].y, l[i].x) - det.atan2(l[i - 1].y, l[i - 1].x);
    if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    tourne += d;
  }
  return Math.abs(tourne) > Math.PI * 1.8 ? null : 'tour';
}
/** Les étoiles : toutes approchées, de la première à la dernière dans le temps annoncé. */
function etoiles(l: Point[], s: number): string | null {
  if (Math.abs(l[l.length - 1].t - s) > 0.06) return 'duree';
  if (l.some(q => q.k === SAUT) || vite(l, V_ROUTE)) return 'vitesse';
  return COINS.every(([x, y]) => l.some(q => q.k === CLE && Math.abs(q.x - x) <= ETOILE && Math.abs(q.y - y) <= ETOILE)) ? null : 'etoile';
}
/** Une course sur piste : départ, jalons dans l'ordre à chaque tour, tirs au tapis, arrivée, durée (pénalités à part). */
function course(e: Epreuve, l: Point[], s: number): string | null {
  const piste: Piste = traceDe(e), depart = sur(piste, 0), Q: Pt = { x: 0, y: 0, h: 0 }, fin = l[l.length - 1];
  const plus = s - fin.t;
  // individuelle : des multiples de la pénalité en plus du temps couru ; les autres : le temps couru
  if (e.faute ? plus < -0.06 || plus > 5 * e.tirs.length * e.faute + 0.06 || Math.abs(plus - e.faute * Math.round(plus / e.faute)) > 0.06 : Math.abs(plus) > 0.06) return 'duree';
  if (dist(l[0], depart) > 25) return 'depart';
  if (dist(fin, depart) > 20) return 'arrivee';
  if (vite(l, V_GLISSE)) return 'vitesse';
  const tapis = { x: TIR.x, y: TIR.y0 };
  const demi = piste.L / 2, partout = (q: Point) => projeter(piste, q.x, q.y, 0, demi, demi);
  // `ou` : abscisse suivie de point en point, comme le jeu ; elle n'avance pas plus que le chemin fait
  let sauts = 0, retours = 0, dernier = 0, tirs = 0, ou = partout(l[0]);
  for (let i = 1; i < l.length; i++) {
    const b = l[i], d = dist(l[i - 1], b);
    if (b.k !== SAUT) { ou = projeter(piste, b.x, b.y, ou, d + 2, d + 2); continue; }
    // un retour en piste repose là où l'on en était, jamais plus loin : compté à part, un débutant en fait beaucoup
    const la = projeter(piste, b.x, b.y, ou, SAUT_M, RETOUR_M), surPiste = dist(b, sur(piste, la, Q)) <= 1;
    const surAnneau = e.tirs.length > 0 && dist(b, sur(ANNEAU, projeter(ANNEAU, b.x, b.y, 0, ANNEAU.L / 2, ANNEAU.L / 2), Q)) <= 1;
    if ((surPiste || surAnneau) && b.t - dernier >= RETOUR_S && retours < RETOURS) retours++; else sauts++;
    dernier = b.t; ou = surPiste ? la : partout(b);
    if (sauts > 3 * e.tirs.length + 12 || d > SAUT_M) return 'saut';
    if (e.tirs.length && dist(b, tapis) <= 4) tirs++;
  }
  if (tirs < e.tirs.length) return 'tir';
  // sur la glace, l'anneau entier ; à skis, hors de la zone du stand (on la quitte et on y revient par des couloirs)
  const de = e.tirs.length ? 60 : piste.L / JALONS / 2, a = e.tirs.length ? piste.L - 10 : piste.L, rayon = e.tirs.length ? 14 : 8;
  let tourN = 0, k = 0;
  for (let i = 1; i < l.length && tourN < e.tours; i++) {
    for (;;) {
      sur(piste, de + (a - de) * k / JALONS, Q);
      if (pres(l[i - 1], l[i], Q) > rayon) break;
      if (++k === JALONS) { k = 0; if (++tourN === e.tours) break; }
    }
  }
  return tourN === e.tours ? null : 'parcours';
}
/** La descente à ski de la Butte (T1248) : du portillon à la ligne, sans sortir du couloir ni remonter. */
function descente(l: Point[], s: number): string | null {
  const q = { x: 0, y: 0 };
  if (Math.abs(l[l.length - 1].t - s) > 0.06) return 'duree';
  if (l.some(p => p.k === SAUT) || vite(l, V_GLISSE)) return 'vitesse';
  let haut = Infinity;
  for (let i = 0; i < l.length; i++) {
    versLieu(l[i].x, l[i].y, q);
    if (q.x < PISTE.u0 - 1 || q.x > PISTE.u1 + 1 || q.y > haut + 1) return 'piste';
    if (i === 0 && Math.abs(q.y - PISTE.depart) > 3) return 'depart';
    haut = Math.min(haut, q.y);
  }
  return q.y <= PISTE.arrivee + 1 && q.y >= PISTE.v0 - 6 ? null : 'arrivee';
}
/** Grand Prix : vitesse admise (la monoplace volet ouvert et aspirée roule à 66,5 m/s ; le reste pour les chocs), trou le plus long entre deux points (s), ce que le centre de la
 *  voiture peut dépasser du bord de piste (m, les murets l'arrêtent avant), pas du suivi (m) et recul de la case de grille la plus lointaine. */
const V_GP = 1.15 * F1_DRS.maxSpeed;
/** Ce que la monoplace fait vraiment, pour un tour entier (B1141). Le compte des mètres part de sa pointe seule (2 % de jeu) ; au-delà ne
 *  viennent que l'aspiration (au pire tout le tour derrière une autre), les lignes droites du DRS (zone et 150 m d'élan perdu après elle) et
 *  60 m de chocs. */
const V_SANS_DRS = 1.02 * F1_CAR.maxSpeed;
const DRS_M = ZONES_DRS.reduce((n, z) => n + z.a - z.de + 150, 0), ASPIREE = 1 + ASPI.pointe;
export const EXCES_M = Math.ceil((LONGUEUR - DRS_M) * (1 - V_SANS_DRS / (ASPIREE * F1_CAR.maxSpeed))
  + DRS_M * (1 - V_SANS_DRS / (ASPIREE * F1_DRS.maxSpeed))) + 60;
/** Accélération latérale (m/s²) : une fois et demie celle où les pneus commencent à glisser ; murets et chocs compris. */
export const LATERAL = 1.5 * F1_CAR.grip * F1_CAR.slideStart;
/** La trajectoire se juge sur des cordes d'au moins cette durée (s) : des points serrés ne cachent ni un virage ni leurs arrondis. */
const CORDE_S = 0.4;
/** Plus que la voiture ne peut : trop de mètres au-delà de sa pointe, ou un virage pris trop vite. */
function impossible(l: Point[]): 'vitesse' | 'virage' | null {
  let exces = 0, cap = 0, v0 = 0, t0 = 0, p = l[0];
  for (let i = 1; i < l.length; i++) {
    const q = l[i], dt = q.t - p.t;
    if (dt < CORDE_S && i < l.length - 1) continue;
    const d = dist(p, q), v = dt > 0 ? d / dt : 0, h = det.atan2(q.y - p.y, q.x - p.x);
    exces += Math.max(0, d - V_SANS_DRS * dt);
    if (dt >= CORDE_S / 2 && d > 3) {
      let a = h - cap; if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI;
      if (v0 && Math.abs(a) / ((t0 + dt) / 2) * Math.min(v0, v) > LATERAL) return 'virage';
      cap = h; v0 = v; t0 = dt;
    }
    p = q;
  }
  return exces > EXCES_M ? 'vitesse' : null;
}
const TROU_S = 1.2, HORS_M = BORD + 1.2, SUIVI_M = 8;
/** Abscisse rapportée à la ligne (m), de -LONGUEUR/2 à +LONGUEUR/2. */
const delaLigne = (ds: number) => ds > LONGUEUR / 2 ? ds - LONGUEUR : ds < -LONGUEUR / 2 ? ds + LONGUEUR : ds;
/** Un tour du Grand Prix : de la ligne (ou de la grille) à la ligne, en suivant la piste, dans le sens de la course, sans la quitter. */
function tourGp(l: Point[], s: number): string | null {
  const a = l[0], b = l[l.length - 1], P: Projection = { s: 0, ecart: 0 };
  if (Math.abs(b.t - s) > 0.06) return 'duree';
  if (l.some(q => q.k === SAUT) || vite(l, V_GP)) return 'vitesse';
  const recul = -delaLigne(projeterGp(grille(PILOTES - 1).x, grille(PILOTES - 1).y).s - DEPART_S);
  projeterGp(a.x, a.y, -1, P);
  const de = delaLigne(P.s - DEPART_S);
  if (de < -recul - 3 || de > 3 || Math.abs(P.ecart) > demi(P.s) + HORS_M) return 'ligne';
  let ou = P.s, couru = 0;
  for (let i = 1; i < l.length; i++) {
    const p = l[i - 1], q = l[i], d = dist(p, q), n = Math.max(1, Math.ceil(d / SUIVI_M));
    if (q.t - p.t > TROU_S) return 'trou';
    for (let j = 1; j <= n; j++) {
      const x = p.x + (q.x - p.x) * j / n, y = p.y + (q.y - p.y) * j / n;
      projeterGp(x, y, ou, P); couru += delaLigne(P.s - ou); ou = P.s;
      // entre deux points, la corde coupe le virage d'au plus sa flèche
      if (Math.abs(P.ecart) > demi(P.s) + HORS_M + (j < n ? d * d * Math.abs(courbure(P.s)) / 8 : 0)) return 'piste';
    }
  }
  const fin = delaLigne(ou - DEPART_S);
  if (fin < -1.5 || fin > 3) return 'ligne';
  // un tour et un seul : ni à l'envers, ni raccourci
  return Math.abs(LONGUEUR + fin - de - couru) < 5 ? impossible(l) : 'tour';
}
const COURSES: Record<string, Epreuve> = Object.fromEntries([...EPREUVES, VITESSE].map(e => [e.id, e]));
/** Null : le temps (ou le score, ou la hauteur) tient ; sinon ce qui cloche (un mot). */
export function verifier(id: EpreuveRec, secondes: number, trace: unknown): string | null {
  // les deux jeux classés : la trace est la suite des gestes, rejouée (trace/jeux.ts)
  if (id === EPREUVE_PIGEON || id === EPREUVE_SAUT) {
    const v = id === EPREUVE_PIGEON ? rejouerPigeon(trace) : rejouerSaut(trace);
    return v === null ? 'trace' : Math.round(v * 100) / 100 === secondes ? null : 'score';
  }
  const l = lire(trace);
  if (!l || l.length < 3 || l[0].t !== 0) return 'trace';
  if (!(secondes >= PLANCHERS[id])) return 'plancher';
  return id === EPREUVE_GP ? tourGp(l, secondes) : id === 'tour' ? tour(l, secondes) : id === 'etoiles' ? etoiles(l, secondes) : id === 'bosses' ? descente(l, secondes) : course(COURSES[id], l, secondes);
}
