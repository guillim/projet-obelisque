// Le monde de Noël (Paul, 23 déc.) : la place gelée au bout d'un second passage (cabine au flocon). Ici, les règles et les places : grand
// sapin, chalets, stand de tir, tracé des skieurs, patineurs, traîneau. Aucun hasard : tout se déduit de l'horloge du monde.
import * as det from './maths';
import { cap } from './glisse';

/** Grand sapin de la demi-place est : pied, hauteur, rayon solide. */
export const SAPIN = { x: 36, y: 4, z: 17, r: 2.1 };
export interface Chalet { x: number; y: number; h: number; c: number }   // h : cap de la façade ; c : teinte
/** Chalets du marché, façades tournées vers le sapin. */
export const CHALETS: Chalet[] = [[24, 17], [36, 22.5], [47, 15], [25, -11], [46, -8]].map(([x, y], i) => ({ x, y, h: +det.atan2(SAPIN.y - y, SAPIN.x - x).toFixed(3), c: i }));
export const CHALET_R = 1.75;
export const BONSHOMMES: [number, number, number][] = [[30.5, 15.5, -1], [43.5, 6.5, 3], [29, -4.5, 0.6], [62.5, -66, 2.6], [70, -89, 2.2]];

/** Stand de tir : mires à y0, cibles à y1, cinq postes ; le mien est celui du milieu. */
export const STAND = { x: 71, y0: -56, y1: -24, pas: 2.8, demi: 7.4 };
export const poste = (i: number) => STAND.x + (i - 2) * STAND.pas;
/** Les cinq plaques d'un poste, de gauche à droite pour le tireur (qui regarde vers +y) : x, hauteur. */
export const plaques = (i: number): [number, number][] => [-2, -1, 0, 1, 2].map(k => [poste(i) + k * 0.46, 1.05]);

/** Tracé des skieurs : points d'une courbe fermée, parcourue dans l'ordre depuis l'arche. */
const PTS: [number, number][] = [[53.5, -60], [43, -62.5], [30, -54], [21.5, -38], [6, -33], [-19, -36], [-38, -27], [-45, 0], [-38, 27], [-19, 35], [5, 35], [24, 38], [42, 36], [51, 26], [53.8, 14], [58.6, 2], [59, -18], [58.8, -36], [59.5, -50]];
const DEC = 8;
/** Points serrés de la courbe (Catmull-Rom), avec leur abscisse. */
export const TRACE: { x: number; y: number; h: number; s: number }[] = (() => {
  const out: { x: number; y: number; h: number; s: number }[] = [], n = PTS.length; let s = 0;
  for (let i = 0; i < n; i++) for (let k = 0; k < DEC; k++) {
    const t = k / DEC, w = [((2 - t) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((4 - 3 * t) * t + 1) * t / 2, (t - 1) * t * t / 2]; let x = 0, y = 0;
    for (let j = 0; j < 4; j++) { const p = PTS[(i + j - 1 + n) % n]; x += p[0] * w[j]; y += p[1] * w[j]; }
    const a = out[out.length - 1]; if (a) s += det.hypot(x - a.x, y - a.y); out.push({ x, y, h: 0, s });
  }
  out.forEach((p, i) => { const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length]; p.h = det.atan2(b.y - a.y, b.x - a.x); });
  return out;
})();
export const TOUR_M = (() => { const a = TRACE[TRACE.length - 1], b = TRACE[0]; return a.s + det.hypot(b.x - a.x, b.y - a.y); })();
/** Point et cap du tracé à l'abscisse s (m). */
export function surTrace(s: number, dans: { x: number; y: number; h: number } = { x: 0, y: 0, h: 0 }): { x: number; y: number; h: number } {
  s = ((s % TOUR_M) + TOUR_M) % TOUR_M; let i = 0, j = TRACE.length - 1;
  while (i < j) { const m = (i + j + 1) >> 1; if (TRACE[m].s <= s) i = m; else j = m - 1; }
  const a = TRACE[i], b = TRACE[(i + 1) % TRACE.length], fin = i + 1 < TRACE.length ? b.s : TOUR_M, k = (s - a.s) / (fin - a.s || 1);
  dans.x = a.x + (b.x - a.x) * k; dans.y = a.y + (b.y - a.y) * k; dans.h = a.h + cap(b.h - a.h) * k; return dans;
}

/** Quelqu'un debout en (x, y) gênerait ce monde : sur la piste de ski, entre deux drapeaux, dans un chalet, le sapin, un bonhomme ou au stand de tir. */
export function surParcours(x: number, y: number): boolean {
  if (Math.abs(x - STAND.x) < 8.5 && y > STAND.y0 - 4 && y < STAND.y1 + 2.5) return true;
  for (const c of ENCOMBRE) if (Math.abs(c.x - x) < c.r + 0.7 && det.hypot(c.x - x, c.y - y) < c.r + 0.7) return true;
  for (const p of TRACE) if (Math.abs(p.x - x) < 3 && Math.abs(p.y - y) < 3 && det.hypot(p.x - x, p.y - y) < 3) return true;
  return false;
}

/** Couloir de tir, du pas de tir aux cibles, élargi de `m` : personne n'y entre. */
export const dansCouloir = (x: number, y: number, m = 0) => Math.abs(x - STAND.x) < 8.5 + m && y > STAND.y0 + 0.8 - m && y < STAND.y1 + 2.5 + m;
/** Corrige la consigne de quelqu'un qui marche : au bord du couloir de tir il le longe, vers où il allait (par le côté le plus proche s'il va tout droit vers l'autre bout) ; dedans (il y a été jeté), il en sort par le côté le plus proche. */
export function horsCouloir(x: number, y: number, q: { dx: number; dy: number; speed: number }): void {
  if (dansCouloir(x, y)) { q.dx = x < STAND.x ? -1 : 1; q.dy = 0; q.speed = Math.max(q.speed, 2); return; }
  if (!(q.speed > 0)) return;
  const v = Math.max(1, q.speed / 2);   // la glace laisse filer : plus il va vite, plus il tourne tôt
  if (!(dansCouloir(x + q.dx * 0.6, y + q.dy * 0.6, 0.5) || dansCouloir(x + q.dx * 1.2, y + q.dy * 1.2, 0.5) || dansCouloir(x + q.dx * 1.2 * v, y + q.dy * 1.2 * v, 0.5))) return;
  if (Math.abs(x - STAND.x) >= 8.5) { q.dy = q.dy < 0 ? -1 : 1; q.dx = 0; } else { q.dx = (Math.abs(q.dx) > 0.35 ? q.dx > 0 : x > STAND.x) ? 1 : -1; q.dy = 0; }
}

/** Portes du parcours : la première est l'arche de départ et d'arrivée. */
export const N_PORTES = 15, PORTE_R = 4.2;
/** Demi-largeur entre les deux drapeaux d'une porte (m). */
export const PORTE_DEMI = 2.3;
export const PORTES = Array.from({ length: N_PORTES }, (_, i) => surTrace(i * TOUR_M / N_PORTES));

/** Ce qui arrête un corps ou un scooter dans ce monde. */
export function cerclesNoel(): { x: number; y: number; r: number }[] {
  const o = [{ x: SAPIN.x, y: SAPIN.y, r: SAPIN.r }, ...CHALETS.map(c => ({ x: c.x, y: c.y, r: CHALET_R })), ...BONSHOMMES.map(([x, y]) => ({ x, y, r: 0.55 }))];
  const a = PORTES[0], n = { x: -det.sin(a.h), y: det.cos(a.h) }; for (const k of [-1, 1]) o.push({ x: a.x + n.x * k * 3.3, y: a.y + n.y * k * 3.3, r: 0.25 });
  // rangée des cibles : un mur bas de neige tassée
  for (let k = -5; k <= 5; k++) o.push({ x: STAND.x + k * 1.4, y: STAND.y1 + 1, r: 0.9 });
  return o;
}
const ENCOMBRE = cerclesNoel();

// --- Patineurs ---
/** Consigne d'un patineur : point visé, allure, vitesse de vrille (rad/s) s'il tourne sur place, et s'il s'appuie sur l'élan (corps groupé). */
export interface Patineur { x: number; y: number; v: number; vrille: number }
/** Figures : 0 grande ronde de l'obélisque, 1 ronde du sapin, 2 huit, 3 pirouettes, 4 débutant, 5 course, 7 fondeur sur le tracé. */
const FIGURES = [0, 0, 0, 1, 2, 2, 5, 3, 7, 1, 1, 4, 0, 2, 7, 3, 1, 0];
export const figure = (i: number) => FIGURES[i % 18];
export const estFondeur = (i: number) => figure(i) === 7;
const al = (i: number, k: number) => { const v = det.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
const VISE = { x: 0, y: 0, h: 0 }, CENTRE = { x: 0, y: 0 }, HUITS = [[-27, -12], [-27, 14], [25, 5]];
function rend(q: Patineur, x: number, y: number, v: number, vrille: number): Patineur { q.x = x; q.y = y; q.v = v; q.vrille = vrille; return q; }
/** `dans` : objet à remplir (appels faits à chaque pas) ; sans lui, un objet neuf. */
export function patineur(i: number, t: number, s: { x: number; y: number }, dans: Patineur = { x: 0, y: 0, v: 0, vrille: 0 }): Patineur {
  const f = figure(i), a = al(i, 1), b = al(i, 2);
  if (f === 0 || f === 5 || f === 1) {                                        // rondes : on vise un peu plus loin sur l'ellipse, depuis où l'on est
    const C = f === 1 ? SAPIN : CENTRE, rx = f === 1 ? 6.2 + 2.6 * a : (f === 5 ? 24 : 17) + 5 * a, ry = f === 1 ? 6 + 2.4 * a : (f === 5 ? 29 : 18) + 7 * a;
    const o = det.atan2((s.y - C.y) / ry, (s.x - C.x) / rx) + (f === 1 ? 0.5 : 0.3);
    return rend(dans, C.x + det.cos(o) * rx, C.y + det.sin(o) * ry, f === 5 ? 7.2 + 1.2 * b : f === 1 ? 2.6 + b : 3.4 + 2 * b, 0);
  }
  if (f === 7) {                                                              // fondeur : le point visé fait le tour, et l'attend s'il traîne
    const p = surTrace(t * 5.4 + i * 37, VISE); return rend(dans, p.x, p.y, det.hypot(p.x - s.x, p.y - s.y) > 9 ? 7.4 : det.hypot(p.x - s.x, p.y - s.y) > 3 ? 5.6 : 4, 0);
  }
  if (f === 2) {                                                              // huit : le point visé court devant lui
    const v = 3.2 + b, o = t * v / 7.5 + a * 6.28, C = HUITS[i % 3];
    return rend(dans, C[0] + 6 * det.sin(o), C[1] + 5 * det.sin(2 * o) / 1.2, v * 1.25, 0);
  }
  const C = { x: (i & 1 ? -24 : 19) + 5 * (a - 0.5), y: 46 * (b - 0.5) };
  if (f === 3) {                                                              // élan, puis pirouette de 4 s
    const T = 11 + 3 * a, u = (t + b * T) % T, tourne = u > T - 4.2;
    const o = Math.floor((t + b * T) / T) * 2.4 + 1; const k = tourne ? Math.min(1, (u - T + 4.2) / 0.8) * Math.min(1, (T - u) / 0.7) : 0;
    return tourne ? rend(dans, s.x, s.y, 0, 13 * k) : rend(dans, C.x + 5 * det.cos(o + u * 0.55), C.y + 5 * det.sin(o + u * 0.55), 3.4, 0);
  }
  const u = Math.floor(t / 6 + a * 4), o = al(i, u % 97) * 6.283;             // débutant : petits bouts hésitants, arrêts
  return rend(dans, C.x + 4 * det.cos(o), C.y + 4 * det.sin(o), (t / 6 + a * 4) % 1 > 0.72 ? 0 : 1.2, 0);
}

/** Place de départ d'un patineur, sur sa figure. */
export function depart(i: number, t = 0): { x: number; y: number; h: number } {
  if (figure(i) === 7) return surTrace(t * 5.4 + i * 37 - 5);
  const o = i * 2.39996, f = figure(i), C = f === 1 ? SAPIN : { x: 0, y: 0 }, s = { x: C.x + det.cos(o) * (f === 1 ? 7 : 20), y: C.y + det.sin(o) * (f === 1 ? 7 : 22) }, p = patineur(i, 0, s);
  return f === 0 || f === 1 || f === 5 ? { ...s, h: det.atan2(p.y - s.y, p.x - s.x) } : { x: p.x, y: p.y, h: o };
}

// --- Traîneau du Père Noël ---
export const RENNES = 6, TRAINEAU_T = 38, ATTELAGE = 2.7;
export interface Traineau { x: number; y: number; z: number; h: number; pente: number; roulis: number }
type P3 = { x: number; y: number; z: number };
const survol = (o: number, q: P3) => { q.x = 8 + 52 * det.cos(o) + 6 * det.cos(2 * o); q.y = 2 + 66 * det.sin(o); q.z = 15.5 - 7 * det.cos(2 * o + 0.6) + 2.5 * det.sin(o); };
const T0 = { x: 0, y: 0, z: 0 }, T1 = { x: 0, y: 0, z: 0 }, T2 = { x: 0, y: 0, z: 0 }, T3 = { x: 0, y: 0, z: 0 };   // réutilisés : jusqu'à 88 appels par image
/** Le traîneau (ou un point `avant` m devant lui) à l'instant t : place, hauteur, cap, pente et inclinaison. Il plonge vers le sapin puis remonte sur les toits.
 *  `dans` : objet à remplir (appels faits à chaque image) ; sans lui, un objet neuf. */
export function traineau(t: number, avant = 0, dans: Traineau = { x: 0, y: 0, z: 0, h: 0, pente: 0, roulis: 0 }): Traineau {
  const o = 6.283185307 / TRAINEAU_T * t, e = 0.004; survol(o, T0); survol(o + e, T1);
  const q = o + avant / (det.hypot(T1.x - T0.x, T1.y - T0.y) / e); survol(q, T0); survol(q + e, T1); survol(q + 0.08, T2); survol(q + 0.08 + e, T3);
  const h = det.atan2(T1.y - T0.y, T1.x - T0.x);
  dans.x = T0.x; dans.y = T0.y; dans.z = T0.z; dans.h = h; dans.pente = det.atan2(T1.z - T0.z, det.hypot(T1.x - T0.x, T1.y - T0.y));
  dans.roulis = Math.max(-0.5, Math.min(0.5, cap(det.atan2(T3.y - T2.y, T3.x - T2.x) - h) * 3.2)); return dans;
}
