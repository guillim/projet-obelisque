// La conduite des concurrents du Grand Prix (T763) : une trajectoire à courbure minimale sur toute la largeur, calculée une fois, un
// freinage et une vitesse de passage propres à chacun, et le dépassement. Rien que des ordres (gaz, frein, volant) donnés à la
// même monoplace que celle du joueur. Pur et déterministe, rien d'alloué par pas.
import * as det from './maths';
import type { CarConfig, CarInput, CarState } from './car';
import { courbure, demi, LONGUEUR, PILOTES, pose, projeter, type Course, type Pose, type Projection } from './gp';

/** Ce que la trajectoire laisse entre le milieu de la voiture et le bord (m), et le moins qu'on accepte pour doubler. */
const MARGE = 1.8, BORD_PASSE = 1.4;
/** Largeur d'une voiture plus ce qu'on laisse à côté (m) ; longueur sur laquelle deux voitures se chevauchent. */
const LARGEUR = 2.6, FLANC = 5.5;
/** En deçà de cet écart de côté (m), deux voitures qui se chevauchent vont se toucher. */
const SERRE = 2.8;
/** La voiture qui est derrière roule alors LEVE m/s de moins que l'autre. */
const LEVE = 4;
/** Côte à côte, on se laisse AIR m de plus par m/s : à 55 m/s, deux voitures qui convergent se rattrapent mal. */
const AIR = 0.02;
/** En deçà de cette courbure (1/m), la piste est tenue pour droite : pied au plancher. */
const PLAT = 0.005;
/** Ce que l'on ose de plus quand on chasse quelqu'un de près (à moins de CHASSE m de course), passé le départ. */
const ATTAQUE = 0.04, CHASSE = 35;
/** Largeur devant (demi-largeur, m) en deçà de laquelle on ne déboîte que si l'on arrive ELAN m/s plus vite ; sinon on se tient à
 *  ROUES m de lui. */
const ETROITE = 10, ELAN = 12, ROUES = 5;
/** La piste qui se referme se voit venir : on ne se tient pas plus loin de l'axe que ce qu'elle laissera, à PENTE m de côté par mètre
 *  devant, sur ENTONNOIR m. */
const PENTE = 0.1, ENTONNOIR = 90;

let LIGNE_S: Float32Array | null = null, COURBE_S: Float32Array | null = null;
const mod = (i: number, n: number) => ((i % n) + n) % n;
/** Écart à l'axe de la trajectoire (m, un point par mètre) : on tire chaque point vers la ligne la moins courbée, sans quitter la
 *  piste ; d'abord un point sur 32, puis de plus en plus fin. */
function tracer(): void {
  const N = LONGUEUR, ax = new Float64Array(N), ay = new Float64Array(N), nx = new Float64Array(N), ny = new Float64Array(N), e = new Float64Array(N), w = new Float64Array(N), P: Pose = { x: 0, y: 0, h: 0 };
  for (let i = 0; i < N; i++) { pose(i, 0, P); ax[i] = P.x; ay[i] = P.y; nx[i] = -det.sin(P.h); ny[i] = det.cos(P.h); w[i] = demi(i) - MARGE; }
  for (let pas = 32; pas >= 1; pas >>= 1) {
    const m = Math.round(N / pas), at = (j: number) => Math.floor(mod(j, m) * N / m);
    for (let tour = 0; tour < 200; tour++) for (let j = 0; j < m; j++) {
      const i = at(j), a = at(j - 1), b = at(j + 1), c = at(j - 2), d = at(j + 2);
      const x = (4 * (ax[a] + nx[a] * e[a] + ax[b] + nx[b] * e[b]) - (ax[c] + nx[c] * e[c] + ax[d] + nx[d] * e[d])) / 6;
      const y = (4 * (ay[a] + ny[a] * e[a] + ay[b] + ny[b] * e[b]) - (ay[c] + ny[c] * e[c] + ay[d] + ny[d] * e[d])) / 6;
      const v = (x - ax[i]) * nx[i] + (y - ay[i]) * ny[i];
      e[i] = Math.max(-w[i], Math.min(w[i], v));
    }
    // les points entre deux, pour la passe suivante
    for (let j = 0; j < m; j++) { const i = at(j), k = at(j + 1), n = mod(k - i, N); for (let q = 1; q < n; q++) e[(i + q) % N] = e[i] + (e[k] - e[i]) * q / n; }
  }
  LIGNE_S = Float32Array.from(e); COURBE_S = new Float32Array(N);
  const x = (i: number) => ax[mod(i, N)] + nx[mod(i, N)] * e[mod(i, N)], y = (i: number) => ay[mod(i, N)] + ny[mod(i, N)] * e[mod(i, N)];
  for (let i = 0; i < N; i++) {
    const ux = x(i) - x(i - 6), uy = y(i) - y(i - 6), vx = x(i + 6) - x(i), vy = y(i + 6) - y(i);
    COURBE_S[i] = det.atan2(ux * vy - uy * vx, ux * vx + uy * vy) / ((det.hypot(ux, uy) + det.hypot(vx, vy)) / 2);
  }
}
/** La trajectoire : écart à l'axe à l'abscisse s. */
export function trajectoire(s: number): number { if (!LIGNE_S) tracer(); return LIGNE_S![mod(Math.floor(s), LONGUEUR)]; }

/** Vitesse à ne pas dépasser en s pour tenir tout ce qui vient : `mini` m/s au plus serré, `lat` de plus à mesure que la courbe
 *  s'ouvre, `frein` m/s² au freinage. */
function vitesseSure(s: number, mini: number, lat: number, frein: number): number {
  let v2 = 1e9;
  const i = Math.floor(s);
  for (let d = 0; d < 150; d += 3) v2 = Math.min(v2, mini * mini + lat / Math.max(1e-5, Math.abs(COURBE_S![mod(i + d, LONGUEUR)]) - PLAT) + 2 * frein * Math.max(0, d - 3));
  return Math.sqrt(v2);
}
/** Mètres de piste de `s` à `o`, négatifs si `o` est derrière. */
const devant = (o: number, s: number): number => { let d = o - s; if (d > LONGUEUR / 2) d -= LONGUEUR; else if (d < -LONGUEUR / 2) d += LONGUEUR; return d; };

const VISE: Pose = { x: 0, y: 0, h: 0 }, PA: Projection = { s: 0, ecart: 0 }, PB: Projection = { s: 0, ecart: 0 };
/** Les autres vus par celui que l'on conduit : mètres devant et écart à l'axe. */
const AD = new Float64Array(PILOTES), AE = new Float64Array(PILOTES);

const chasse = (c: Course, k: number): boolean => c.pilotes.some((q, j) => j !== k && q.couru > c.pilotes[k].couru && q.couru - c.pilotes[k].couru < CHASSE);
/** La conduite du concurrent k : sa trajectoire, ses freinages, déboîter tôt pour doubler, tenir l'intérieur quand il est suivi,
 *  ne pas toucher celui qui précède, reculer s'il est coincé. */
export function piloter(c: Course, autos: CarState[], k: number, cfg: CarConfig, dt: number, out: CarInput): CarInput {
  if (!LIGNE_S) tracer();
  const p = c.pilotes[k], a = autos[k], n = projeter(a.x, a.y, p.s, PA);
  out.handbrake = false; out.steer = 0; out.throttle = 0; out.brake = 0;
  if (c.ph === 'feux' || c.t < p.reaction) return out;
  const v = a.vx * det.cos(a.h) + a.vy * det.sin(a.h), avance = Math.max(0, v);
  if (p.recul > 0) {
    p.recul -= dt; out.brake = 1; out.steer = n.ecart > 0 ? 0.6 : -0.6; return out;
  }
  p.bloque = v < 1 && c.t > 1 ? p.bloque + dt : 0;
  if (p.bloque > 1.2) { p.bloque = 0; p.recul = 1; }
  const fini = p.fini !== Infinity, habile = p.adresse - 0.87 + (c.t > 5 && chasse(c, k) ? ATTAQUE : 0);
  // ce qu'il ose : en courbe et au freinage, d'autant plus qu'il est adroit
  let sure = fini ? 9 : Math.min(cfg.maxSpeed, vitesseSure(n.s, 17.8 + 20 * habile, 0.8 + 4 * habile, 20 + 40 * habile));
  const loin = n.s + 4 + avance * 0.28;
  let large = demi(loin);
  for (let d = 6; d <= ENTONNOIR; d += 6) large = Math.min(large, demi(loin + d) + PENTE * d);
  const bord = large - BORD_PASSE;
  // après l'arrivée, on se range à droite et on fait son tour d'honneur au pas
  // là où la piste s'élargit, chacun s'écarte de la trajectoire à sa façon (T762) : on s'y étale, et l'on s'y double
  let ecart = fini ? -bord : trajectoire(loin) + p.ligne * (0.3 + Math.max(0, large - 8) * 0.75);
  // le prochain virage, à portée de freinage : de quel côté est l'intérieur
  let virage = 0;
  for (let d = 15; d < 80 && !virage; d += 5) { const t = courbure(n.s + d); if (Math.abs(t) > 1 / 60) virage = Math.sign(t); }

  // le plus proche devant sur notre route, et le plus proche derrière
  let gene = Infinity, ge = 0, gv = 0, suivi = Infinity;
  for (let j = 0; j < autos.length; j++) {
    if (j === k) continue;
    const o = projeter(autos[j].x, autos[j].y, c.pilotes[j].s, PB), d = devant(o.s, n.s);
    AD[j] = d; AE[j] = o.ecart;
    const vo = autos[j].vx * det.cos(autos[j].h) + autos[j].vy * det.sin(autos[j].h);
    if (d < 0) { if (-d < suivi && vo > v - 3) suivi = -d; continue; }
    // ne pas lui rentrer dedans tant qu'on est dans son dos
    if (Math.abs(o.ecart - n.ecart) < 2.15 && d < 130) sure = Math.min(sure, Math.max(0, vo) + Math.sqrt(2 * 11 * Math.max(0, d - 5)));
    // plus on le rattrape vite, plus tôt on déboîte
    if (d < 9 + avance * 0.35 + Math.max(0, v - vo) * 2 && d < gene && o.ecart > Math.min(ecart, n.ecart) - LARGEUR && o.ecart < Math.max(ecart, n.ecart) + LARGEUR) { gene = d; ge = o.ecart; gv = vo; }
  }
  // là où c'est étroit, on ne déboîte que si on arrive bien plus vite : sinon on reste dans ses roues jusqu'à la place pour doubler
  if (gene < Infinity && demi(n.s + gene + 25) < ETROITE && v - gv < ELAN && gv > 14 && Math.abs(n.ecart - ge) < 2.2) {
    ecart = ge; sure = Math.min(sure, gv + Math.max(0, gene - ROUES) * 0.8);
  } else if (gene < Infinity) {
    const w = Math.min(bord, demi(n.s + gene) - BORD_PASSE), gauche = w - ge - LARGEUR, droite = w + ge - LARGEUR;
    // le côté où l'on a déjà sa place ; sinon celui que l'on visait ; sinon le plus libre, l'intérieur à place égale
    let cote = Math.abs(n.ecart - ge) >= 2.2 ? Math.sign(n.ecart - ge) : Math.abs(ecart - ge) >= LARGEUR ? Math.sign(ecart - ge) : Math.sign(gauche - droite + virage * 2) || 1;
    if ((cote > 0 ? gauche : droite) < 0) cote = -cote;
    ecart = cote > 0 ? Math.max(ecart, ge + LARGEUR + 1) : Math.min(ecart, ge - LARGEUR - 1);
  } else if (!fini && virage && suivi < (n.ecart * virage > 0.5 ? 14 : 9) && suivi > FLANC) {
    // défendre : un seul mouvement, vers l'intérieur du prochain virage, et on y reste (jamais de zigzag devant l'autre)
    ecart = virage * Math.max(ecart * virage, Math.min(1.5, bord));
  }
  // côte à côte : chacun garde son côté, on ne se rabat pas sur une voiture
  for (let j = 0; j < autos.length; j++) {
    if (j === k) continue;
    const d = AD[j], e = AE[j];
    if (d < -FLANC || d > FLANC + avance * 0.1 || Math.abs(e - n.ecart) < 1.2 && d > 2) continue;
    ecart = n.ecart > e ? Math.max(ecart, e + LARGEUR + avance * AIR) : Math.min(ecart, e - LARGEUR - avance * AIR);
  }
  ecart = Math.max(-bord, Math.min(bord, ecart));
  // côte à côte sans place pour les deux (la piste se referme, ou le bord) : celui qui est derrière lève le pied, sans s'arrêter
  for (let j = 0; j < autos.length; j++) {
    const d = AD[j], e = AE[j];
    if (j === k || d < 0.5 || d > FLANC + 1 || Math.abs(ecart - e) >= SERRE && Math.abs(n.ecart - e) >= SERRE) continue;
    sure = Math.min(sure, Math.max(6, autos[j].vx * det.cos(autos[j].h) + autos[j].vy * det.sin(autos[j].h) - LEVE));
  }
  const vise = pose(loin, ecart, VISE);
  const cap = det.atan2(vise.y - a.y, vise.x - a.x) - a.h, angle = det.atan2(det.sin(cap), det.cos(cap));
  // l'angle de roues qui mène au point visé, rapporté à ce que le volant permet à cette vitesse
  const l = Math.max(3, det.hypot(vise.x - a.x, vise.y - a.y)), roues = det.atan2(2 * cfg.wheelbase * det.sin(angle), l);
  out.steer = Math.max(-1, Math.min(1, roues * (1 + Math.abs(v) / cfg.steerFalloff) / cfg.steerMax));
  if (v < sure) out.throttle = 1; else if (v > sure + 0.8) out.brake = Math.min(1, (v - sure) / 4);
  return out;
}
