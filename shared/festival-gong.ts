// Le bain de gong de la grande tente (shared/tente.ts) : la partition, pure, que l'image (le bras du joueur, le gong qui oscille) et le
// son (client/src/gong.ts) lisent ensemble. Aucun air existant : deux gongs, un bourdon et un carillon, sur un cycle de 96 s sans
// tempo. L'instant 0 est le début de l'étape `eveil` de la séquence d'entrée.

/** Les deux gongs : fondamentale (Hz) et place dans le champ stéréo (−1 gauche, +1 droite). Le premier est le grand gong du joueur. */
export const GONGS = [{ f: 130.8, pan: -0.3 }, { f: 98, pan: 0.35 }];
/** Huit partiels par gong : rapport à la fondamentale, niveau, montée et déclin (s). Les aigus arrivent après le coup : un gong, pas une cloche. */
export const PARTIELS = {
  rapport: [1, 1.483, 1.932, 2.546, 3.011, 3.728, 4.614, 5.873],
  niveau: [0.13, 0.20, 0.27, 0.25, 0.19, 0.13, 0.08, 0.045],
  montee: [0.05, 0.10, 0.18, 0.30, 0.45, 0.65, 0.85, 1.05],
  declin: [7.5, 6.5, 5.6, 4.6, 3.8, 3.0, 2.3, 1.7],
};
/** Écart (Hz) du second sinus de chaque partiel, joué à 50 % : le battement donne l'ondulation. */
export const battement = (rapport: number) => 0.35 + 0.13 * rapport;
/** Bourdon : fréquences (Hz) et poids ; niveau d'ensemble et durée de son entrée (s). */
export const BOURDON = { f: [196, 196.3, 293.7, 294.1, 98], poids: [1, 1, 0.8, 0.8, 0.4], niveau: 0.035, entree: 8 };
/** Carillon : 18 notes descendant de 4 200 Hz, espacées de `pas` s, déclin (s), niveau ; quatre voix tenues prises à tour de rôle. */
export const CARILLON = { n: 18, haut: 4200, pas: 0.085, declin: 0.7, niveau: 0.018, voix: 4, instants: [4.5, 51, 86] };
/** Fréquence de la note k du carillon : de 4 200 Hz vers le grave, d'un ton environ par note (rapport 0,93). */
export const noteCarillon = (k: number) => { let f = CARILLON.haut; for (let i = 0; i < k; i++) f *= 0.93; return f; };

/** Un coup : instant dans le cycle (s), gong (0 ou 1), force (0..1). */
export interface Coup { t: number; g: number; f: number }
export const CYCLE_GONG = 96;
export const PARTITION: Coup[] = ([[0, 0, 0.55], [9, 1, 0.6], [18, 0, 0.7], [26, 1, 0.65], [33, 0, 0.8], [39, 1, 0.85], [44, 0, 1], [56, 1, 0.7], [67, 0, 0.6], [79, 1, 0.5]] as const)
  .map(([t, g, f]) => ({ t, g, f }));
/** Volume final du bain (départ). */
export const VOLUME_GONG = 0.45;

/** Appelle `f(t, coup)` pour chaque coup d'instant absolu t (s depuis l'instant 0) dans [t0, t1[. Aucun coup avant 0. */
export function coupsEntre(t0: number, t1: number, f: (t: number, c: Coup) => void): void {
  if (t1 <= 0 || t1 <= t0) return;
  const a = Math.max(0, t0);
  for (let n = Math.floor(a / CYCLE_GONG); n * CYCLE_GONG < t1; n++) for (const c of PARTITION) { const t = n * CYCLE_GONG + c.t; if (t >= a && t < t1) f(t, c); }
}
/** Pareil pour le début des passages du carillon. */
export function carillonsEntre(t0: number, t1: number, f: (t: number) => void): void {
  if (t1 <= 0 || t1 <= t0) return;
  const a = Math.max(0, t0);
  for (let n = Math.floor(a / CYCLE_GONG); n * CYCLE_GONG < t1; n++) for (const c of CARILLON.instants) { const t = n * CYCLE_GONG + c; if (t >= a && t < t1) f(t); }
}
/** Dernier coup du gong g à l'instant t ou avant (−1 : aucun) ; prochain coup, après t. */
export function dernierCoup(t: number, g: number, o: { t: number; f: number } = { t: -1, f: 0 }): { t: number; f: number } {
  o.t = -1; o.f = 0; if (t < 0) return o;
  const n = Math.floor(t / CYCLE_GONG);
  for (let k = n; k >= n - 1 && k >= 0; k--) for (let i = PARTITION.length - 1; i >= 0; i--) { const c = PARTITION[i], tc = k * CYCLE_GONG + c.t; if (c.g === g && tc <= t) { o.t = tc; o.f = c.f; return o; } }
  return o;
}
export function prochainCoup(t: number, g: number, o: { t: number; f: number } = { t: -1, f: 0 }): { t: number; f: number } {
  const n = Math.floor(Math.max(0, t) / CYCLE_GONG);
  for (let k = n; k <= n + 1; k++) for (const c of PARTITION) { const tc = k * CYCLE_GONG + c.t; if (c.g === g && tc > t) { o.t = tc; o.f = c.f; return o; } }
  o.t = -1; o.f = 0; return o;
}

/** Le geste de la mailloche : élan (s) avant le contact, retour (s) après. */
export const ELAN = 0.7, RETOUR = 1.2;
/** Position du bras du joueur du gong g à l'instant t : 0 au repos, 1 bras armé (en arrière), −1 au contact ; le contact tombe sur le coup. */
export function bras(t: number, g = 0): number {
  const p = prochainCoup(t, g, tmp), d = dernierCoup(t, g, tmp2);
  if (p.t >= 0 && p.t - t < ELAN) { const u = 1 - (p.t - t) / ELAN; return u < 0.75 ? u / 0.75 : 1 - 2 * (u - 0.75) / 0.25; }   // on arme, puis on lance
  if (d.t >= 0 && t - d.t < RETOUR) { const u = (t - d.t) / RETOUR; return -1 + u; }   // contact, puis retour lent
  return 0;
}
const tmp = { t: -1, f: 0 }, tmp2 = { t: -1, f: 0 };
/** Énergie de vibration du gong g à t (0..1), pour le balancement (±1,5°, amorti en 6 s) et les anneaux clairs ; `depuis` : s depuis le dernier coup. */
export function vibration(t: number, g: number, o: { e: number; depuis: number } = { e: 0, depuis: 0 }): { e: number; depuis: number } {
  const d = dernierCoup(t, g, tmp2); if (d.t < 0) { o.e = 0; o.depuis = Infinity; return o; }
  const s = t - d.t; o.e = d.f * Math.max(0, 1 - s / 6) ** 2; o.depuis = s; return o;
}
