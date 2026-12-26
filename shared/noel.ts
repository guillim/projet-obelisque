// Le monde de Noël (Paul, 23 déc.) : la place gelée au bout d'un second passage (cabine au flocon). Ici, les règles et les places : grand
// sapin, chalets, patinoire autour de l'obélisque, patineurs, traîneau. Aucun hasard : tout se déduit de l'horloge du monde.
import * as det from './maths';
import { cap } from './glisse';

/** Grand sapin de la demi-place est : pied, hauteur, rayon solide. */
export const SAPIN = { x: 36, y: 4, z: 17, r: 2.1 };
export interface Chalet { x: number; y: number; h: number; c: number }   // h : cap de la façade ; c : teinte
/** Chalets du marché, façades tournées vers le sapin. */
export const CHALETS: Chalet[] = [[24, 17], [36, 22.5], [47, 15], [25, -11], [46, -8]].map(([x, y], i) => ({ x, y, h: +det.atan2(SAPIN.y - y, SAPIN.x - x).toFixed(3), c: i }));
export const CHALET_R = 1.75;
/** Grande patinoire (Paul, 26 déc.), à la place de la piste de ski et du stand de tir : une ellipse de 43 m sur 64 autour de l'obélisque. */
export const PATINOIRE = { rx: 21.5, ry: 32 };
/** Vrai sur la glace de la patinoire, élargie de `m` mètres. */
export const surGlace = (x: number, y: number, m = 0): boolean => { const a = x / (PATINOIRE.rx + m), b = y / (PATINOIRE.ry + m); return a * a + b * b < 1; };
/** Grandes cannes de sucre au bord de la glace : elles portent les guirlandes, l'une à l'autre et jusqu'à l'obélisque. */
export const CANNES: [number, number, number][] = Array.from({ length: 16 }, (_, i) => { const a = (i + 0.05) * Math.PI / 8; return [+(det.cos(a) * (PATINOIRE.rx + 0.9)).toFixed(2), +(det.sin(a) * (PATINOIRE.ry + 0.9)).toFixed(2), +a.toFixed(4)]; });
/** Entrées de la glace (angle sur l'ellipse) : le bourrelet de neige s'y ouvre, entre deux cannes ; marché, nord, traîneau, sud, chemin des lanternes. */
export const ENTREES = [0, 3, 7, 11, 14].map(i => (i + 0.55) * Math.PI / 8);
/** Bonshommes de neige : place et cap. Deux accueillent à la sortie de la cabine, les autres entourent la glace et le marché. */
export const BONSHOMMES: [number, number, number][] = [[30.5, 15.5, -1], [43.5, 6.5, 3], [29, -4.5, 0.6], [62.5, -66, 2.6], [70, -89, 2.2], [-26.5, 6, 0], [-26.2, 9.5, -0.2], [-24.5, -20, 0.7], [-11, -35.5, 1.4], [10.5, -36, 1.9], [-10, 35.8, -1.3], [10.2, 35.6, -1.8]];
/** Animaux du bois du Père Noël qui ne bougent pas : rennes au repos (au bord de la piste du traîneau). */
export const RENNES_LIBRES: [number, number, number][] = [[-31.5, 17, -0.6], [-34, 20.5, -1.4], [-29.5, 21.5, 3.6]];
/** Petits sapins enneigés, avec leur taille : le bois à l'ouest de la glace, et deux par deux le long du chemin des lanternes. */
export const SAPINEAUX: [number, number, number][] = [[-28, 26, 3.4], [-31.5, 27.5, 4.2], [-36, 25.5, 3.6], [-27, -25, 3.8], [-30.5, -27, 4.4], [-34.5, -24.5, 3.2], [-46.5, 14, 4.6], [-47.5, 9, 3.4], [-46.8, -10, 4.2], [-47.6, -15, 3.5], [18.6, 24, 2.6], [27.6, -20.5, 2.8]];
/** Statues de glace : place, cap, sujet (0 cygne, 1 château, 2 étoile). */
export const STATUES: [number, number, number, number][] = [[-29.5, -6, 0, 0], [-31, -14.5, 0.4, 1], [-28.5, 12.6, -0.4, 2]];
/** Casse-noisettes géants, deux aux entrées du marché, du traîneau et du chemin des lanternes, tournés vers qui arrive. */
export const SOLDATS: [number, number, number][] = [0, 2, 4].flatMap(k => [-1, 1].map((c): [number, number, number] => {
  const a = ENTREES[k], x = det.cos(a), y = det.sin(a), nx = x / PATINOIRE.rx, ny = y / PATINOIRE.ry, n = det.hypot(nx, ny), h = det.atan2(ny, nx);
  return [+(x * PATINOIRE.rx + nx / n * 1.3 - ny / n * 2.3 * c).toFixed(2), +(y * PATINOIRE.ry + ny / n * 1.3 + nx / n * 2.3 * c).toFixed(2), +h.toFixed(3)]; }));
/** Lanternes posées dans la neige, de la cabine à la patinoire. */
export const LANTERNES: [number, number][] = Array.from({ length: 24 }, (_, i) => { const k = (i >> 1) / 11, c = i % 2 ? 1.55 : -1.55; return [+(57 - 35 * k + c * 0.838).toFixed(2), +(-70 + 53.9 * k + c * 0.545).toFixed(2)]; });

/** Mesures d'un poste de tir (le stand est au stade des Tuileries, shared/stade.ts) : mires à y0, cibles à y1, pas entre deux postes ; le poste 2 est en x. */
export const STAND = { x: 0, y0: 0, y1: 32, pas: 2.8 };
export const poste = (i: number) => STAND.x + (i - 2) * STAND.pas;
/** Les cinq plaques d'un poste, de gauche à droite pour le tireur (qui regarde vers +y) : x, hauteur. */
export const plaques = (i: number): [number, number][] => [-2, -1, 0, 1, 2].map(k => [poste(i) + k * 0.46, 1.05]);

/** Ce qui arrête un corps ou un scooter dans ce monde. */
export function cerclesNoel(): { x: number; y: number; r: number }[] {
  return [{ x: SAPIN.x, y: SAPIN.y, r: SAPIN.r }, ...CHALETS.map(c => ({ x: c.x, y: c.y, r: CHALET_R })), ...BONSHOMMES.map(([x, y]) => ({ x, y, r: 0.55 })), ...CANNES.map(([x, y]) => ({ x, y, r: 0.16 })),
    ...RENNES_LIBRES.map(([x, y]) => ({ x, y, r: 0.6 })), ...SAPINEAUX.map(([x, y, h]) => ({ x, y, r: h * 0.16 })), ...STATUES.map(([x, y, , k]) => ({ x, y, r: k === 1 ? 1.7 : 1 })), ...SOLDATS.map(([x, y]) => ({ x, y, r: 0.45 }))];
}
const ENCOMBRE = cerclesNoel();
/** Quelqu'un debout en (x, y) gênerait ce monde : sur la patinoire, là où se pose le traîneau, ou dans un chalet, le sapin, un bonhomme. */
export function occupe(x: number, y: number): boolean {
  if (surGlace(x, y, 0.8) || (Math.abs(x - HALTE.x) < 2.6 && y > HALTE.y - 13 && y < HALTE.y + 6)) return true;
  for (const c of ENCOMBRE) if (Math.abs(c.x - x) < c.r + 0.7 && det.hypot(c.x - x, c.y - y) < c.r + 0.7) return true;
  return false;
}

// --- Patineurs ---
/** Consigne d'un patineur : point visé, allure, vitesse de vrille (rad/s) s'il tourne sur place, et s'il s'appuie sur l'élan (corps groupé). */
export interface Patineur { x: number; y: number; v: number; vrille: number }
/** Figures : 0 grande ronde de l'obélisque, 1 ronde du sapin, 2 huit, 3 pirouettes, 4 débutant, 5 course. */
const FIGURES = [0, 0, 0, 1, 2, 2, 5, 3, 5, 1, 1, 4, 0, 2, 5, 3, 1, 0];
export const figure = (i: number) => FIGURES[i % 18];
const al = (i: number, k: number) => { const v = det.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
const CENTRE = { x: 0, y: 0 };
function rend(q: Patineur, x: number, y: number, v: number, vrille: number): Patineur { q.x = x; q.y = y; q.v = v; q.vrille = vrille; return q; }
/** `dans` : objet à remplir (appels faits à chaque pas) ; sans lui, un objet neuf. */
export function patineur(i: number, t: number, s: { x: number; y: number }, dans: Patineur = { x: 0, y: 0, v: 0, vrille: 0 }): Patineur {
  const f = figure(i), a = al(i, 1), b = al(i, 2);
  if (f === 0 || f === 5 || f === 1) {                                        // rondes : on vise un peu plus loin sur l'ellipse, depuis où l'on est
    const C = f === 1 ? SAPIN : CENTRE, rx = f === 1 ? 6.2 + 2.6 * a : f === 5 ? 18.4 + 0.8 * a : 9 + 2.4 * a, ry = f === 1 ? 6 + 2.4 * a : f === 5 ? 28 + 1.2 * a : 19 + 5 * a;   // entre les réverbères
    const o = det.atan2((s.y - C.y) / ry, (s.x - C.x) / rx) + (f === 1 ? 0.5 : 0.3);
    return rend(dans, C.x + det.cos(o) * rx, C.y + det.sin(o) * ry, f === 5 ? 7.2 + 1.2 * b : f === 1 ? 2.6 + b : 3.4 + 2 * b, 0);
  }
  if (f === 2) {                                                              // huit : le point visé court devant lui
    const v = 3.2 + b, o = t * v / 7.5 + a * 6.28;
    return rend(dans, 0.5 + 6 * det.sin(o), (i & 1 ? -22.5 : 22) + 4.2 * det.sin(2 * o), v * 1.25, 0);
  }
  const cx = f === 3 ? (i & 1 ? -9.5 : 9.8) : 1 + 4 * (a - 0.5), cy = f === 3 ? 18 * (b - 0.5) : i & 1 ? -26 : 25.6;
  if (f === 3) {                                                              // élan, puis pirouette de 4 s
    const T = 11 + 3 * a, u = (t + b * T) % T, tourne = u > T - 4.2;
    const o = Math.floor((t + b * T) / T) * 2.4 + 1; const k = tourne ? Math.min(1, (u - T + 4.2) / 0.8) * Math.min(1, (T - u) / 0.7) : 0;
    return tourne ? rend(dans, s.x, s.y, 0, 13 * k) : rend(dans, cx + 2.9 * det.cos(o + u * 0.9), cy + 2.9 * det.sin(o + u * 0.9), 3, 0);
  }
  const u = Math.floor(t / 6 + a * 4), o = al(i, u % 97) * 6.283;             // débutant : petits bouts hésitants, arrêts
  return rend(dans, cx + 2.6 * det.cos(o), cy + 2.6 * det.sin(o), (t / 6 + a * 4) % 1 > 0.72 ? 0 : 1.2, 0);
}

/** Place de départ d'un patineur, sur sa figure. */
export function depart(i: number): { x: number; y: number; h: number } {
  const o = i * 2.39996, f = figure(i), C = f === 1 ? SAPIN : CENTRE, s = { x: C.x + det.cos(o) * (f === 1 ? 7 : f === 5 ? 18.6 : 10), y: C.y + det.sin(o) * (f === 1 ? 7 : f === 5 ? 28 : 21) }, p = patineur(i, 0, s);
  return f === 0 || f === 1 || f === 5 ? { ...s, h: det.atan2(p.y - s.y, p.x - s.x) } : { x: p.x, y: p.y, h: o };
}

// --- Traîneau du Père Noël ---
/** Il fait le tour de la place en l'air, se pose à l'ouest de la patinoire, y reste `ARRET` secondes, puis repart. */
export const RENNES = 6, ATTELAGE = 2.7, ARRET = 18;
const TOUR = 38, FREIN = 6, W0 = 6.283185307 / TOUR, CROISIERE = TOUR - FREIN;
/** Durée d'un cycle (s) : tour, freinage, arrêt, départ. */
export const TRAINEAU_T = CROISIERE + 2 * FREIN + ARRET;
/** Où le traîneau s'arrête, cap au sud. */
export const HALTE = { x: -38, y: 2 };
/** `allure` : 0 à l'arrêt, 1 en vol ; `tour` : angle parcouru (rad), qui rythme le galop. */
export interface Traineau { x: number; y: number; z: number; h: number; pente: number; roulis: number; allure: number; tour: number }
type P3 = { x: number; y: number; z: number };
const douce = (u: number) => { const k = u < 0 ? 0 : u > 1 ? 1 : u; return k * k * (3 - 2 * k); };
/** Part de la hauteur de vol gardée à l'angle o : nulle autour de l'arrêt (attelage compris). */
const haut = (o: number) => { const k = o / 6.283185307 - 0.5, d = Math.abs(k - Math.round(k)) * 6.283185307; return douce((d - 0.16) / 0.95); };
const survol = (o: number, q: P3) => { q.x = 8 + 52 * det.cos(o) + 6 * det.cos(2 * o); q.y = 2 + 66 * det.sin(o); q.z = (15.5 - 7 * det.cos(2 * o + 0.6) + 2.5 * det.sin(o)) * haut(o); };
/** Secondes écoulées depuis qu'il s'est posé (0 à `ARRET` : à l'arrêt). */
export const depuisArret = (t: number): number => { const u = (t - CROISIERE - FREIN) % TRAINEAU_T; return u < 0 ? u + TRAINEAU_T : u; };
const T0 = { x: 0, y: 0, z: 0 }, T1 = { x: 0, y: 0, z: 0 }, T2 = { x: 0, y: 0, z: 0 }, T3 = { x: 0, y: 0, z: 0 };   // réutilisés : jusqu'à 88 appels par image
/** Angle parcouru pendant l'élan, à la part k de sa durée ; le freinage est son miroir. */
const lance = (k: number): number => FREIN * W0 * k * k * k * (1 - k / 2);
/** Le traîneau (ou un point `avant` m devant lui) à l'instant t : place, hauteur, cap, pente et inclinaison.
 *  `dans` : objet à remplir (appels faits à chaque image) ; sans lui, un objet neuf. */
export function traineau(t: number, avant = 0, dans: Traineau = { x: 0, y: 0, z: 0, h: 0, pente: 0, roulis: 0, allure: 0, tour: 0 }): Traineau {
  // angle : arrêté à π, élan et freinage en S, croisière à vitesse constante
  const u = depuisArret(t), e = 0.004; let o = Math.PI, allure = 0;
  if (u > ARRET) { const v = u - ARRET; if (v < FREIN) { o += lance(v / FREIN); allure = douce(v / FREIN); } else if (v < FREIN + CROISIERE) { o += W0 * (v - FREIN / 2); allure = 1; } else { const k = (TRAINEAU_T - u) / FREIN; o += 6.283185307 - lance(k); allure = douce(k); } }
  survol(o, T0); survol(o + e, T1);
  const q = o + avant / (det.hypot(T1.x - T0.x, T1.y - T0.y) / e); survol(q, T0); survol(q + e, T1); survol(q + 0.08, T2); survol(q + 0.08 + e, T3);
  const h = det.atan2(T1.y - T0.y, T1.x - T0.x);
  dans.x = T0.x; dans.y = T0.y; dans.z = T0.z; dans.h = h; dans.pente = det.atan2(T1.z - T0.z, det.hypot(T1.x - T0.x, T1.y - T0.y)); dans.allure = allure; dans.tour = o;
  dans.roulis = Math.max(-0.5, Math.min(0.5, cap(det.atan2(T3.y - T2.y, T3.x - T2.x) - h) * 3.2)) * haut(q); return dans;
}
