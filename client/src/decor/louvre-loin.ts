// T495 : la fin du jardin des Tuileries et le Louvre vus de loin (maillage `louvre-loin`), d'après le relevé (docs/details-louvre*.md).
// C'est la perspective de l'obélisque et du bassin rond : l'arc à trois baies à x = 960, les pavillons de Marsan et de Flore au bout de
// leurs ailes, la pyramide à 1 189 et le pavillon de l'Horloge à 1 324. Le palais est tourné de 5° par rapport à l'axe du jardin.
// Un maillage à part de la ville, pour que les lieux de l'est (`carrousel`, `louvre`) puissent le remplacer comme la zone du jardin
// remplace `tuileries-loin`. Même matériau que la ville : le texel blanc, des couleurs de sommets, aucune texture. Une baie est un quad
// posé `RELIEF` m devant son mur : à 1 300 m, le tampon de profondeur ne sépare pas moins de 0,2 m.
import { boite, BLANC, disque, repere, RIVOLI, sol, type Maille } from '../lointain';

type V3 = [number, number, number];
type Repere = ReturnType<typeof repere>;
/** Teintes linéaires, avant la lumière cuite : pierre blonde, baies, ardoise, verre et sols. */
const PIERRE: V3 = [0.8, 0.71, 0.55], CORNICHE: V3 = [0.92, 0.83, 0.67], BAIE: V3 = [0.12, 0.125, 0.14], ARDOISE: V3 = [0.17, 0.2, 0.26], FAITE: V3 = [0.3, 0.34, 0.4], SOUCHE: V3 = [0.66, 0.54, 0.38];
const ROSE: V3 = [0.6, 0.36, 0.3], FRISE: V3 = [0.36, 0.13, 0.08], CREME: V3 = [0.76, 0.67, 0.53], BRONZE: V3 = [0.07, 0.22, 0.17], OR: V3 = [0.9, 0.56, 0.16];
const RELIEF = 0.35;
/** Inclinaison du palais sur l'axe du jardin, et son repère (u vers l'est, v vers le nord) depuis le centre de la pyramide. */
export const PYRAMIDE = { x: 1189.2, y: 23.4, cote: 35.4, h: 21.6, rot: 5 * Math.PI / 180 } as const;
export const ARC = { x: 960, y: 1, w: 19.5, d: 6.7, h: 14.6, haut: 18 } as const;
const k = (t: V3, q: number): V3 => [t[0] * q, t[1] * q, t[2] * q];

/** Rangées de baies d'une façade : [bas, haut, part de la travée]. */
const RANGS_PRES = [[0.6, 6.2, 0.56], [8.6, 14, 0.36], [16, 18, 0.3]], RANGS_LOIN = [[0.6, 6.2, 0.56], [8.6, 14, 0.4]], RANGS_PAVILLON = [[0.6, 6.4, 0.44], [9, 15, 0.36], [18, 23, 0.36]];
/** Façade du mur local allant de (xa, ya) à (xb, yb), sens direct vu de dehors : corniches claires et baies sombres. */
function facade(m: Maille, P: Repere, xa: number, ya: number, xb: number, yb: number, h: number, pas: number, rangs: readonly number[][]): void {
  const L = Math.hypot(xb - xa, yb - ya), dx = (xb - xa) / L, dy = (yb - ya) / L, n = Math.max(1, Math.round(L / pas)), e = L / n;
  const pan = (s0: number, s1: number, z0: number, z1: number, o: number, t: V3) => { const q = (s: number, z: number) => P(xa + dx * s + dy * o, ya + dy * s - dx * o, z); m.quad(q(s0, z0), q(s1, z0), q(s1, z1), q(s0, z1), BLANC, t, 1, 1, true); };
  for (const z of [rangs[0][1] + 0.8, h - 1]) pan(-0.3, L + 0.3, z, z + 1, RELIEF, CORNICHE);
  for (const [z0, z1, part] of rangs) if (z1 < h - 1) for (let i = 0; i < n; i++) pan((i + 0.5 - part / 2) * e, (i + 0.5 + part / 2) * e, z0, z1, RELIEF, BAIE);
}
/** Comble : troncs de pyramide empilés [retrait, hauteur], du mur au faîte ; un dessus plat de plomb. */
function comble(m: Maille, P: Repere, hw: number, hd: number, h: number, rangs: readonly (readonly [number, number])[]): void {
  let e0 = -0.5, z0 = h;
  const coin = (e: number): [number, number][] => [[-hw + e, -hd + e], [hw - e, -hd + e], [hw - e, hd - e], [-hw + e, hd - e]];
  for (const [e, z] of rangs) { const a = coin(e0), b = coin(e);
    for (let q = 0; q < 4; q++) { const r = (q + 1) % 4; m.quad(P(a[q][0], a[q][1], z0), P(a[r][0], a[r][1], z0), P(b[r][0], b[r][1], z), P(b[q][0], b[q][1], z), BLANC, ARDOISE); }
    e0 = e; z0 = z; }
  const c = coin(e0); m.quad(P(c[0][0], c[0][1], z0), P(c[1][0], c[1][1], z0), P(c[2][0], c[2][1], z0), P(c[3][0], c[3][1], z0), BLANC, FAITE);
}
/** Corps de bâtiment : centre, longueur, profondeur, tour, corniche ; `murs` : côtés à baies (0 sud, 1 est, 2 nord, 3 ouest, en local). */
function corps(m: Maille, x: number, y: number, w: number, d: number, rot: number, h: number, toit: readonly (readonly [number, number])[], murs: readonly number[], pas: number, rangs: readonly number[][]): Repere {
  const P = repere(x, y, rot), c = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]; m.objet(x, y);
  for (let q = 0; q < 4; q++) { const a = c[q], b = c[(q + 1) % 4]; m.quad(P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], h), P(a[0], a[1], h), BLANC, PIERRE, 0.9, 1, true); }
  comble(m, P, w / 2, d / 2, h, toit);
  m.objet(x, y, false, true); for (const q of murs) { const a = c[q], b = c[(q + 1) % 4]; facade(m, P, a[0], a[1], b[0], b[1], h, pas, rangs); }
  m.objet(x, y); return P;
}
const TOIT_AILE = [[3, 24.6], [5, 26]] as const, TOIT_QUAI = [[4.6, 22.2], [5, 22.6]] as const, DOME = [[0.8, 31.5], [2.6, 35.8], [5.6, 38.8]] as const, DOME_BAS = [[1.2, 28.5], [3.2, 32], [5.6, 33.6]] as const;
/** Grand pavillon d'angle (Marsan, Flore) : trois étages, un fronton sculpté sur les faces du jardin, un haut comble raide entre quatre souches. */
function pavillon(m: Maille, x: number, y: number, w: number, d: number, murs: readonly number[]): void {
  const h = 27, P = corps(m, x, y, w, d, 0, h, [[2.2, 35], [4.4, 39.5]], murs, 5.2, RANGS_PAVILLON);
  for (const q of murs) { const s = q === 3 ? -1 : q === 1 ? 1 : 0, f = (l: number, z: number, o: number): V3 => (s ? P(s * (w / 2 + o), s * l, z) : P(q ? -l : l, (q ? 1 : -1) * (d / 2 + o), z));
    m.quad(f(-6, h, 0.7), f(6, h, 0.7), f(5, h + 3.6, 0.7), f(-5, h + 3.6, 0.7), BLANC, PIERRE, 0.75, 1, true); m.tri(f(-6.4, h + 3.6, 0.7), f(6.4, h + 3.6, 0.7), f(0, h + 7, 0.7), CORNICHE); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) boite(m, x + a * (w / 2 - 2.6), y + b * (d / 2 - 2), 4, 2.2, 0, h, 43, SOUCHE, k(SOUCHE, 0.6), 0.9);
}
/** L'arc du Carrousel, ouvert : on voit la cour par ses trois baies. Seules la face de l'ouest et les joues des piles sont dessinées. */
function arc(m: Maille): void {
  const { x, y, w, d, h } = ARC, xo = x - d / 2, base = 10.4;
  const face = (y0: number, y1: number, z0: number, z1: number, o: number, t: V3, kb = 1) => m.quad([xo - o, z0, -y1], [xo - o, z0, -y0], [xo - o, z1, -y0], [xo - o, z1, -y1], BLANC, t, kb, 1, true);
  m.objet(x, y);
  // baies : [centre, largeur, naissance du cintre] ; un cintre de six pans, chacun fermé jusqu'au bandeau
  let bord = y - w / 2;
  for (const [c, l, z] of [[-4.6, 3, 5], [1, 4.2, 6.6], [6.6, 3, 5]]) { const r = l / 2;
    face(bord, c - r, 0, base, 0, CREME); bord = c + r;
    for (let q = 0; q < 6; q++) { const a = Math.PI * (1 - q / 6), b = Math.PI * (1 - (q + 1) / 6), ya = c + r * Math.cos(a), yb = c + r * Math.cos(b), za = z + r * Math.sin(a), zb = z + r * Math.sin(b);
      m.quad([xo, zb, -yb], [xo, za, -ya], [xo, base, -ya], [xo, base, -yb], BLANC, CREME, 1, 1, true);
      m.quad([xo, za, -ya], [xo, zb, -yb], [xo + d, zb, -yb], [xo + d, za, -ya], BLANC, k(CREME, 0.5)); }
    m.quad([xo, 0, -(c - r)], [xo + d, 0, -(c - r)], [xo + d, z, -(c - r)], [xo, z, -(c - r)], BLANC, k(CREME, 0.6)); m.quad([xo + d, 0, -(c + r)], [xo, 0, -(c + r)], [xo, z, -(c + r)], [xo + d, z, -(c + r)], BLANC, k(CREME, 0.6));
    if (l < 4) { face(c - 1.4, c + 1.4, 7.4, 9.6, 0.25, k(CREME, 0.72)); } }
  face(bord, y + w / 2, 0, base, 0, CREME);
  for (const s of [-1, 1]) { const ys = y + s * w / 2, a = s > 0 ? xo + d : xo, b = s > 0 ? xo : xo + d; m.quad([a, 0, -ys], [b, 0, -ys], [b, base, -ys], [a, base, -ys], BLANC, CREME, 1, 1, true); }
  // colonnes roses sur leurs socles, frise rouge, attique, soldats au-dessus des colonnes
  for (const c of [-6.9, -2.3, 4.1, 8.7]) { boite(m, xo - 1, c, 1.5, 1.6, 0, 0, 2, CREME); boite(m, xo - 1, c, 0.95, 0.95, 0, 2, 9.4, ROSE); boite(m, xo - 1, c, 1.2, 1.3, 0, 9.4, base, k(ROSE, 0.45)); boite(m, xo - 1, c, 0.8, 0.9, 0, 11.6, 14, k(CREME, 0.95)); }
  boite(m, x, y, d + 0.6, w + 0.4, 0, base, 11.5, FRISE); boite(m, x, y, d + 1.6, w + 1.2, 0, 11.3, 11.8, k(CREME, 1.12)); boite(m, x, y, d - 0.6, w - 1, 0, 11.8, 14.1, CREME); boite(m, x, y, d + 0.2, w, 0, 14.1, h, k(CREME, 1.12));
  // quadrige : le char, quatre chevaux de bronze vert, une figure dorée de chaque côté
  boite(m, x + 1, y, 2, 2, 0, h, 17, BRONZE); boite(m, x + 1.2, y, 0.8, 0.9, 0, 17, ARC.haut, OR);
  for (const q of [-1.5, -0.5, 0.5, 1.5]) { boite(m, x - 1.4, y + q * 1.35, 2.2, 0.75, 0, h + 1, h + 2, BRONZE); boite(m, x - 2.5, y + q * 1.35, 0.7, 0.55, 0, h, h + 3, k(BRONZE, 1.15)); }
  for (const s of [-1, 1]) boite(m, x - 0.6, y + s * 3.9, 0.8, 0.8, 0, h, h + 2.6, OR);
}
/** Pyramide de verre : le ciel s'y reflète, plus clair vers la pointe ; une face est coupée en trois bandes. */
function verriere(m: Maille, x: number, y: number, cote: number, h: number, rot: number): void {
  const P = repere(x, y, rot), a = cote / 2, c = [[-a, -a], [a, -a], [a, a], [-a, a]], t: V3 = [0.2, 0.28, 0.4]; m.objet(x, y);
  for (let q = 0; q < 4; q++) { const p = c[q], r = c[(q + 1) % 4], f = [0, 0.38, 0.72];
    for (let i = 0; i < 3; i++) { const s = 1 - f[i], u = 1 - (f[i + 1] ?? 1), z0 = h * f[i], z1 = h * (f[i + 1] ?? 1), g = k(t, 0.8 + 0.2 * i);
      if (u) m.quad(P(p[0] * s, p[1] * s, z0), P(r[0] * s, r[1] * s, z0), P(r[0] * u, r[1] * u, z1), P(p[0] * u, p[1] * u, z1), BLANC, g); else m.tri(P(p[0] * s, p[1] * s, z0), P(r[0] * s, r[1] * s, z0), P(0, 0, h), g); } }
}

/** Le palais, l'arc, la cour et leurs sols, de la grille du jardin (x 778) à la cour Carrée. `sable` : teinte du jardin, `herbe` : des pelouses. */
export function louvreLoin(m: Maille, sable: V3, herbe: V3, asphalte: V3): void {
  const { rot } = PYRAMIDE, U = repere(PYRAMIDE.x, PYRAMIDE.y, rot), uv = (u: number, v: number): [number, number] => { const q = U(u, v, 0); return [q[0], -q[2]]; };
  const DALLE: V3 = [0.42, 0.4, 0.36];
  // sols : terrasse et jardin du Carrousel, place, cour
  sol(m, 797, -150, 1000, RIVOLI.grille, sable); sol(m, 1000, -118, 1096, RIVOLI.grille, asphalte); sol(m, 1096, -50, 1310, RIVOLI.grille, DALLE);
  for (const s of [-1, 1]) { boite(m, 797, s * 66, 1.2, 106, 0, 0, 1.6, CREME);
    sol(m, 828, s > 0 ? 9 : -110, 922, s > 0 ? 119 : -9, herbe, 0.12); sol(m, 934, s > 0 ? 42 : -92, 990, s > 0 ? 88 : -42, herbe, 0.12);
    // haies d'ifs en éventail vers l'arc
    for (const [x0, y0, x1, y1] of [[871, 24, 910, 16], [862, 36, 910, 24], [846, 59, 912, 34], [847, 71, 913, 43], [851, 88, 914, 56], [854, 101, 914, 70]]) boite(m, (x0 + x1) / 2, s * (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0), 1.4, s * Math.atan2(y1 - y0, x1 - x0), 0, 1.2, [0.045, 0.08, 0.03], [0.09, 0.15, 0.05]); }
  disque(m, 1054, 11, 27, herbe, 0.14, 12);
  arc(m);
  // aile et pavillon du nord (Marsan) puis de Rohan, le long de la rue de Rivoli
  pavillon(m, 839.5, 149.5, 27, 31, [0, 2, 3]);
  corps(m, 902, 149, 98, 30, 0, 19.5, TOIT_AILE, [0, 2], 5, RANGS_PRES); corps(m, 1021, 153, 140, 21, 0, 19.5, TOIT_AILE, [0, 2], 5, RANGS_PRES);
  corps(m, 1065, 153, 34, 24, 0, 24, DOME_BAS, [0], 6, RANGS_LOIN); corps(m, 1191, 152, 200, 20, 0, 19.5, TOIT_AILE, [2], 7, RANGS_LOIN);
  // pavillon de Flore et Grande Galerie, le long du quai
  pavillon(m, 838, -147.5, 20, 29, [0, 2, 3]);
  // T503 : au relevé du quai (6,1°, corniche à 17,2 m, faîte à 22,6 m), pour que le lieu `galerie` prenne la suite sans saut
  const quai = rot + 0.0192;
  corps(m, 930, -131, 168, 28, quai, 17.2, TOIT_QUAI, [0, 2], 5, RANGS_PRES); corps(m, 1065, -122.4, 106, 18, quai, 17.2, TOIT_QUAI, [0, 2], 5, RANGS_PRES);
  for (const x of [1041, 1087]) corps(m, x, -127 + (x - 1041) * 0.087, 15, 22, rot, 24, DOME_BAS, [2, 3], 6, RANGS_LOIN);
  // cour Napoléon : ailes Richelieu (nord) et Denon (sud), trois pavillons à dôme carré sur chacune, aile Sully et pavillon de l'Horloge
  const long = (u: number, v: number, w: number, d: number, h: number, toit: readonly (readonly [number, number])[], murs: readonly number[]): Repere => corps(m, ...uv(u, v), w, d, rot, h, toit, murs, 7, RANGS_LOIN);
  long(15, 75, 212, 24, 19.5, TOIT_AILE, [0, 3]); long(15, -79, 212, 30, 19.5, TOIT_AILE, [2, 3]);
  for (const s of [-1, 1]) for (const [u, w] of [[-79, 26], [5, 40], [108, 24]]) long(u, s * 74, w, 30, 24, u === 5 ? DOME : DOME_BAS, [s > 0 ? 0 : 2, 3]);
  for (const s of [-1, 1]) long(135, s * 42, 20, 58, 18, TOIT_AILE, [3]);
  const H = corps(m, ...uv(135.5, 0), 21, 26, rot, 27, [[0.6, 33], [2, 36.8], [4.6, 39.6]], [3], 7, RANGS_PAVILLON);
  // fronton courbe de l'horloge, son cadran, et la lanterne du dôme
  for (let q = 0; q < 4; q++) { const a = Math.PI * q / 4, b = Math.PI * (q + 1) / 4, l = (t: number) => -7 * Math.cos(t), z = (t: number) => 27 + 4.4 * Math.sin(t); m.quad(H(-11.2, -l(a), 26.6), H(-11.2, -l(b), 26.6), H(-11.2, -l(b), z(b)), H(-11.2, -l(a), z(a)), BLANC, CORNICHE, 0.8, 1, true); }
  m.quad(H(-11.6, 1.5, 23.6), H(-11.6, -1.5, 23.6), H(-11.6, -1.5, 26.4), H(-11.6, 1.5, 26.4), BLANC, [0.9, 0.88, 0.8]);
  boite(m, ...uv(135.5, 0), 5, 5, rot, 39.6, 43.5, FAITE, ARDOISE);
  // la grande pyramide, ses trois petites, le cavalier de plomb sur son socle
  verriere(m, PYRAMIDE.x, PYRAMIDE.y, PYRAMIDE.cote, PYRAMIDE.h, rot);
  for (const [u, v] of [[0, 45.6], [0, -45.6], [46, 0]]) verriere(m, ...uv(u, v), 8, 5, rot + Math.PI / 4);
  boite(m, 1127, 2, 5, 2.6, 0, 0, 4, CREME); boite(m, 1127, 2, 3, 1.1, 0, 4, 7.4, [0.12, 0.13, 0.14]);
}
/** Arbres des carrés du Carrousel, en lignes : [x, y, cime] ; semés à part, sans tirage de la ville. */
export function arbresCarrousel(): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const s of [-1, 1]) for (const y of [47, 57, 71, 81]) for (let x = 938; x < 992; x += 11) out.push([x, s * y, 8.5 + (x * 7 + y * 3) % 3]);
  return out;
}
