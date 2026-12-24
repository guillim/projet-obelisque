// T56b — les piétons franchissent les obstacles avec la règle commune (shared/escalade.ts). Seuls ceux qui fuient, poursuivent
// ou suivent (PedGo.grimpe) ; un piéton calme n'y touche pas, sauf pour revenir dans sa zone après avoir franchi quelque chose.
// Calme qui rentre : il contourne d'abord (quelques secondes de marche), sinon passe par-dessus du fin ; jamais sur une voiture.
// Personne ne reste debout là-haut : il traverse et redescend, sauf un ami qui attend à côté de la personne suivie (PedGo.attend).
// Coût : la règle n'est consultée que si le corps n'avance plus (bloqué), et se tait PAUSE s après un refus.
import * as det from '../maths';
import { AUCUN, finDevant, lacher, libreAuSol, makeGrimpe, PORTEE_LANCE, stepEscalade, TROT, type Entour, type Grimpe } from '../escalade';
import type { Ped, PedGo } from '../peds';
import { chemin } from './chemin';
import { acting } from '../actor';

const BLOQUE = 0.6;        // part de l'allure demandée sous laquelle le corps est tenu pour arrêté par quelque chose
const GUET = 8;            // pas entre deux coups d'œil de qui court librement : un obstacle à prendre dans son élan ? (T246)
const PAUSE = 0.5;         // s sans redemander après un refus (mur, mât…)
const TOURNE = 1;          // s arrêté là-haut avant d'essayer une autre direction
const LASSE = 12;           // s là-haut : on se laisse tomber à la place libre la plus proche
const DROIT = 3;          // s de cap droit sur sa zone quand un retour est arrêté de biais (l'obstacle abordé de face se repasse)
const PRES_DE = 4;         // m de côté : ce qu'un calme contourne en quelques secondes plutôt que de le franchir
const LOIN_DE = 12;        // m de côté, quand il n'a pas le droit de franchir (voiture, bloc…)
const AU_DELA = 3;         // m tout droit après le pas de côté : de quoi dépasser l'obstacle
const RECUL = 0.3;         // m de recul avant le pas de côté
// quarts de tour essayés là-haut quand il est arrêté : devant, à gauche, à droite, derrière
const COS = [1, 0, 0, -1], SIN = [0, 1, -1, 0];
const CFG = { speed: 1.4, accel: 7 };

export interface Grimpeurs {
  g: Grimpe[]; e: Entour;
  // position au pas d'avant, direction tenue là-haut, attente après refus, temps là-haut ; passe : a franchi, doit pouvoir revenir
  x: number[]; y: number[]; dx: number[]; dy: number[]; pause: number[]; haut: number[]; bloq: number[]; passe: boolean[];
  // retour arrêté de biais : durée restante du cap droit sur la zone (négative : repos avant de le reprendre)
  droit: number[];
  // contournement en cours : points à rejoindre, et temps restant pour le faire
  via: [number, number][][]; reste: number[];
  // calme dehors : plus courte distance à chez lui atteinte, et temps passé sans faire mieux (T145)
  pres: number[]; cale: number[];
  // recherches de chemin restées sans résultat, d'affilée : chacune double l'attente avant la suivante
  echecs: number[];
  // promenade dans sa zone : plus courte distance à sa destination atteinte, et temps passé sans faire mieux (T186)
  but: number[]; pietine: number[];
  // qui court : pas avant le prochain coup d'œil, et ce que le dernier a vu (T246)
  guet: number[]; vu: boolean[];
}
export function makeGrimpeurs(n: number, e: Entour): Grimpeurs {
  const z = () => new Array<number>(n).fill(0);
  return { g: Array.from({ length: n }, makeGrimpe), e, x: z(), y: z(), dx: z(), dy: z(), pause: z(), haut: z(), bloq: z(), passe: new Array<boolean>(n).fill(false), droit: z(), via: Array.from({ length: n }, () => []), reste: z(), pres: new Array<number>(n).fill(Infinity), cale: z(), echecs: z(), but: new Array<number>(n).fill(Infinity), pietine: z(), guet: z(), vu: new Array<boolean>(n).fill(false) };
}
/** Le corps i est en plein geste ou debout sur un obstacle (hors ballon). */
export const enHauteur = (G: Grimpeurs, i: number, p: Ped) => G.g[i].mv !== AUCUN || G.g[i].sortie || (p.fly.alt > 0 && p.fly.ph === 0);

function joue(p: Ped, dt: number): void {
  const v = det.hypot(p.st.vx, p.st.vy);
  p.phase += v * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (v - 2.2) / 3))); p.amp = v;
}

/** Geste en cours ou debout là-haut. true : le corps est conduit ici, le promeneur ne marche pas. */
export function conduitGrimpe(G: Grimpeurs, i: number, p: Ped, go: PedGo | null, dt: number): boolean {
  if (!enHauteur(G, i, p)) { G.haut[i] = G.bloq[i] = 0; p.sur = 0; return false; }
  const g = G.g[i];
  // B247 : pris par un geste, un coup, un câlin ou une chute, il reste là-haut ; le temps d'en redescendre reprend après
  const pris = p.down > 0 || p.stag > 0 || p.duo !== 0 || p.lull > 0 || p.tilt > 0.28 || acting(p);
  let mx = 0, my = 0;
  CFG.speed = Math.max(1.4, go?.speed ?? p.speed);
  if (go?.attend || (pris && g.mv === AUCUN)) G.haut[i] = G.bloq[i] = 0;
  else if (g.mv === AUCUN && !g.sortie) {
    const t = (G.haut[i] += dt);
    if (det.hypot(p.st.vx, p.st.vy) < 0.4 * CFG.speed) G.bloq[i] += dt;
    if (t > LASSE) { G.haut[i] = 0; lacher(g, p, G.e); }
    if (go?.grimpe && go.speed > 0) { G.dx[i] = go.dx; G.dy[i] = go.dy; }
    else if (!G.dx[i] && !G.dy[i]) { G.dx[i] = det.cos(p.st.h); G.dy[i] = det.sin(p.st.h); }
    const d = det.hypot(G.dx[i], G.dy[i]) || 1, q = Math.floor(G.bloq[i] / TOURNE) % 4, c = COS[q], s = SIN[q];
    mx = (G.dx[i] * c - G.dy[i] * s) / d; my = (G.dx[i] * s + G.dy[i] * c) / d;
  }
  // en plein geste il va au bout : seul un manche relâché (le joueur) fait retomber plus court
  if (g.mv !== AUCUN) { mx = g.dx; my = g.dy; }
  G.e.moi = p.st;
  g.calme = !go?.grimpe;
  const conduit = stepEscalade(g, p, mx, my, CFG, G.e, false, dt, p.lull > 0 || p.tilt > 0.28);
  G.x[i] = p.st.x; G.y[i] = p.st.y;
  if (conduit && !pris) joue(p, dt); else if (p.duo !== 0 || p.lull > 0) p.amp = 0;
  return conduit;
}

// Marche droite libre de (x, y) sur L m dans la direction (ux, uy)
function degage(e: Entour, x: number, y: number, ux: number, uy: number, L: number): boolean {
  for (let k = 0.3; k < L + 0.29; k += 0.3) if (!libreAuSol(x + ux * Math.min(k, L), y + uy * Math.min(k, L), e)) return false;
  return true;
}
// Cherche à passer à côté : un pas de côté d'au plus `max` m puis tout droit. Range le chemin ; false : rien d'assez près.
const grille = [0, 0], ferme = [false, false];
function contourne(G: Grimpeurs, i: number, p: Ped, dx: number, dy: number, speed: number, max: number): boolean {
  // parti d'un peu en arrière : contre l'obstacle (ou un peu dedans), le pas de côté ne serait jamais libre
  const bx = p.st.x - dx * RECUL, by = p.st.y - dy * RECUL, L = AU_DELA + RECUL;
  // le pas de côté se vérifie sur la grille de `degage` (tous les 0,3 m, puis son bout) : chaque point de la grille n'est regardé
  // qu'une fois, et un côté est abandonné à son premier point pris (toute distance plus grande passerait par lui)
  grille[0] = grille[1] = 0.3; ferme[0] = ferme[1] = false;
  for (let u = 1; u <= max && !(ferme[0] && ferme[1]); u++) for (let s = 0; s < 2; s++) {
    if (ferme[s]) continue;
    const c = 1 - 2 * s, ux = -dy * c, uy = dx * c, x = bx - dy * c * u, y = by + dx * c * u;
    for (; grille[s] <= u; grille[s] += 0.3) if (!libreAuSol(bx + ux * grille[s], by + uy * grille[s], G.e)) { ferme[s] = true; break; }
    if (ferme[s] || (grille[s] < u + 0.29 && !libreAuSol(bx + ux * u, by + uy * u, G.e)) || !degage(G.e, x, y, dx, dy, L)) continue;
    G.via[i] = [[bx, by], [x, y], [x + dx * L, y + dy * L]];
    G.reste[i] = (u + L + RECUL) / speed + 2; G.droit[i] = 0;
    return true;
  }
  return false;
}

const CALE = 8;           // s sans se rapprocher de chez lui : il cherche un chemin
const CIBLE = [0, 0, 0, 0];
/** Plus rien à surveiller : rentré chez lui, ou conduit par un but. */
export function oublie(G: Grimpeurs, i: number): void { G.pres[i] = Infinity; G.cale[i] = 0; G.echecs[i] = 0; G.but[i] = Infinity; G.pietine[i] = 0; }

/** Seul, dans sa zone, à d m de sa destination : true quand il ne s'en rapproche plus depuis CALE s (pris entre deux objets au bord,
 *  T186) ; une autre destination lui est alors donnée. */
export function pietine(G: Grimpeurs, i: number, d: number, dt: number): boolean {
  if (d < G.but[i] - 0.5) { G.but[i] = d; G.pietine[i] = 0; return false; }
  return (G.pietine[i] += dt) >= CALE;
}
/** Calme hors de chez lui (sa zone z ; un suiveur : près de son meneur L) qui ne s'en rapproche plus : un chemin lui est donné,
 *  que capRetour suit (T145, B319). */
export function surveille(G: Grimpeurs, i: number, p: Ped, z: readonly number[], L: Ped | null, dt: number): void {
  G.but[i] = Infinity; G.pietine[i] = 0;
  // un chemin en cours (passe faux : un reste d'avant son retour chez lui, sans effet)
  if (G.via[i].length && G.passe[i]) return;
  const s = p.st, c = CIBLE;
  if (L) { c[0] = L.st.x - 1.5; c[1] = L.st.x + 1.5; c[2] = L.st.y - 1.5; c[3] = L.st.y + 1.5; }
  else { const mx = Math.min(0.5, (z[1] - z[0]) / 4), my = Math.min(0.5, (z[3] - z[2]) / 4); c[0] = z[0] + mx; c[1] = z[1] - mx; c[2] = z[2] + my; c[3] = z[3] - my; }
  const d = det.hypot(Math.max(0, c[0] - s.x, s.x - c[1]), Math.max(0, c[2] - s.y, s.y - c[3]));
  if (d < G.pres[i] - 0.5 || d < 1) { G.pres[i] = d; G.cale[i] = 0; return; }
  if ((G.cale[i] += dt) < CALE * (1 << Math.min(G.echecs[i], 4))) return;
  G.cale[i] = 0; G.pres[i] = Infinity;
  const via = chemin(s.x, s.y, c, G.e.props);
  if (!via.length) { G.echecs[i]++; return; }
  G.echecs[i] = 0;
  let long = 0; for (let k = 1; k < via.length; k++) long += det.hypot(via[k][0] - via[k - 1][0], via[k][1] - via[k - 1][1]);
  G.via[i] = via; // à son allure de calme : pressé par une voiture un instant, il repart ensuite au pas
  G.reste[i] = long / Math.max(0.5, p.speed) + 5; G.droit[i] = 0; G.passe[i] = true;
  // sa cible d'après : chez lui
  p.tx = Math.max(c[0], Math.min(c[1], p.tx)); p.ty = Math.max(c[2], Math.min(c[3], p.ty)); p.wait = 0;
}

/** Le cap d'un calme qui rentre dans sa zone [zx, zy] : le contournement en cours, ou droit sur la zone s'il était arrêté de biais. */
export function capRetour(G: Grimpeurs, i: number, p: Ped, zx: number, zy: number, dx: number, dy: number, dt: number): [number, number] {
  const s = p.st, via = G.via[i];
  G.reste[i] -= dt;
  if (via.length && det.hypot(via[0][0] - s.x, via[0][1] - s.y) < 0.25) via.shift();
  if (G.reste[i] <= 0) via.length = 0;
  if (!via.length && G.droit[i] <= 0) return [dx, dy];
  const x = (via.length ? via[0][0] : zx) - s.x, y = (via.length ? via[0][1] : zy) - s.y, d = det.hypot(x, y) || 1;
  return [x / d, y / d];
}

/** T246 : il court librement vers quelque chose qu'il passera dans son élan ; un coup d'œil tous les GUET pas, la règle le reste du temps muette. */
function lance(G: Grimpeurs, i: number, s: Ped['st'], dx: number, dy: number, m: number, speed: number, calme: boolean): boolean {
  if (calme || speed < TROT) return false;
  if (--G.guet[i] > 0) return G.vu[i];
  G.guet[i] = GUET;
  return G.vu[i] = finDevant(s.x, s.y, dx / m, dy / m, PORTEE_LANCE + speed * GUET / 60, G.e);
}
/** Au sol, avant de marcher vers (dx, dy) : arrêté par un obstacle qu'il peut franchir, il le fait. true : le geste conduit le corps. */
export function tenteGrimpe(G: Grimpeurs, i: number, p: Ped, dx: number, dy: number, speed: number, permis: boolean, calme: boolean, dt: number): boolean {
  const g = G.g[i], s = p.st, m = det.hypot(dx, dy);
  const avance = m > 0.01 ? ((s.x - G.x[i]) * dx + (s.y - G.y[i]) * dy) / m / dt : 0;
  G.x[i] = s.x; G.y[i] = s.y;
  if (G.pause[i] > 0) G.pause[i] -= dt;
  G.droit[i] -= dt;
  if (!calme) G.via[i].length = 0;
  if (!permis || G.via[i].length || m < 0.6 || speed <= 0 || (avance >= BLOQUE * speed ? !lance(G, i, s, dx, dy, m, speed, calme) : G.pause[i] > 0)) { g.pousse = 0; return false; }
  G.dx[i] = dx / m; G.dy[i] = dy / m;
  CFG.speed = speed;
  G.e.moi = s;
  g.calme = calme;
  if (calme && g.pousse === 0 && contourne(G, i, p, G.dx[i], G.dy[i], speed, PRES_DE)) return false;
  if (stepEscalade(g, p, G.dx[i], G.dy[i], CFG, G.e, p.lull > 0 || p.tilt > 0.28, dt)) { G.passe[i] = true; G.haut[i] = 0; joue(p, dt); return true; }
  if (g.pousse === 0 && avance < BLOQUE * speed) {
    G.pause[i] = PAUSE;
    if (calme && contourne(G, i, p, G.dx[i], G.dy[i], speed, LOIN_DE)) return false;
    if (G.passe[i] && G.droit[i] < -DROIT) G.droit[i] = DROIT;
  }
  return false;
}
