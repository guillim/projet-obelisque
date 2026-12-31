// T501 : ce qu'on voit derrière les barrières des deux sorties est, matériau de la ville lointaine, dans
// les maillages que les lieux nomment dans `remplace` (`rivoli-loin` pour `rivoli`, `quai-loin` pour `quai`) : chaussées et trottoirs, marquages, mur de la terrasse du
// jardin qui borde chaque rue, grille basse, lampadaires, parapet du quai et ses boîtes de bouquinistes. Tracés : relevé de T491
// (docs/details-louvre-rues.md) ; hauteurs du mur : celles de `mur.ts`, qu'il prolonge.
import { BLANC, boite, RIVOLI, sol, SOL_UV, type Maille } from '../lointain';
import { MUR_TUILERIES } from './mur';

type V3 = [number, number, number];
type P = readonly [number, number];
/** Pied du mur de la terrasse, de la pile d'angle de la place vers l'est : au nord il suit la rue qui s'infléchit, au sud il file droit. */
export const MUR_RIVOLI: readonly P[] = [[106.9, 158], [126, 168.5], [270, 168.5]], MUR_QUAI: readonly P[] = [[106.9, -158], [118, -154.8], [400, -157.5], [795, -160]];
/** Axe de la rue de Rivoli, de la barrière à la chaussée droite (relevé), et de la voie sur berge. */
const AXE_RIVOLI: readonly P[] = [[108, 166.2], [119.5, 174.4], [131.4, 181], [148.4, 184], [160, 184.4], [760, 184.4]], AXE_QUAI: readonly P[] = [[108, -165.4], [143.8, -169.5], [170, -171], [760, -174]];
// teintes linéaires, avant la lumière cuite
const PIERRE: V3 = [0.644, 0.665, 0.687], JOINT: V3 = [0.361, 0.381, 0.392], CREUX: V3 = [0.102, 0.112, 0.117], HAUT: V3 = [0.716, 0.73, 0.738], CHAUSSEE: V3 = [0.258, 0.283, 0.319], TROTTOIR: V3 = [0.485, 0.521, 0.552], BLANC_ROUTE: V3 = [0.694, 0.687, 0.644], FER: V3 = [0.0242, 0.0356, 0.0331], HAIE: V3 = [0.09, 0.13, 0.05];
const QUAI = { sud: -180, parapet: -181.6 } as const;

/** Bande verticale le long de `pts`, de h0 à h1, avancée de `av` m vers la rue ; `s` : 1 la rue est au nord, -1 au sud. */
function bande(m: Maille, pts: readonly P[], s: number, h0: number, h1: number, t: V3, av = 0): void {
  for (let i = 0; i + 1 < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L * s * av, ny = (bx - ax) / L * s * av;
    const A: P = [ax + nx, ay + ny], B: P = [bx + nx, by + ny], [p, q] = s > 0 ? [B, A] : [A, B];
    m.quad([p[0], h0, -p[1]], [q[0], h0, -q[1]], [q[0], h1, -q[1]], [p[0], h1, -p[1]], BLANC, t); }
}
/** Dessus de même tracé, de `av` à `av2`, à la hauteur h. */
function dessus(m: Maille, pts: readonly P[], s: number, h: number, t: V3, av: number, av2: number): void {
  for (let i = 0; i + 1 < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L * s, ny = (bx - ax) / L * s;
    const v = (x: number, y: number, a: number): V3 => [x + nx * a, h, -(y + ny * a)], [p, q] = s > 0 ? [av, av2] : [av2, av];
    m.quad(v(ax, ay, p), v(bx, by, p), v(bx, by, q), v(ax, ay, q), BLANC, t); }
}
/** Face du mur : près de la place, quatre assises de blocs de 1,3 à 2,1 m, chacun son ton (joints décalés) ; un aplat plus loin. */
function assises(m: Maille, p: readonly P[], s: number, h0: number, h1: number): void {
  const [[ax, ay], [bx, by]] = p, L = Math.hypot(bx - ax, by - ay), at = (d: number): P => [ax + (bx - ax) * d / L, ay + (by - ay) * d / L], fin = Math.min(L, 40 - Math.min(20, ax - 106.9)), H = (h1 - h0) / 4;
  for (let j = 0; j < 4; j++) for (let d = 0, k = j * 7; d < fin; k++) { const g = Math.sin(k * 12.9898 + j * 78.233 + ay) * 43758.5453, q = g - Math.floor(g), e = Math.min(fin, d + 1.3 + 0.8 * q), t = (0.9 + 0.16 * ((q * 7.3) % 1)) * (j ? 1 : 0.86);
    bande(m, [at(d), at(e)], s, h0 + j * H, h0 + (j + 1) * H, [PIERRE[0] * t, PIERRE[1] * t, PIERRE[2] * t]); d = e; }
  if (fin < L) bande(m, [at(fin), p[1]], s, h0, h1, PIERRE);
}
/** Mur de la terrasse, à la section de `mur.ts` : socle, face, corniche saillante, balustrade lue comme une bande sombre sous son appui. */
function mur(m: Maille, pts: readonly P[], s: number): void {
  const { haut, chaperon: c, socle, balustrade: b } = MUR_TUILERIES, D = haut + c.ep;
  for (let i = 0; i + 1 < pts.length; i++) { const p = pts.slice(i, i + 2); m.objet((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2);
    bande(m, p, s, 0, socle.h, JOINT, socle.saillie); dessus(m, p, s, socle.h, HAUT, 0, socle.saillie); assises(m, p, s, socle.h, haut - 0.3); bande(m, p, s, haut - 0.3, D, CREUX);
    bande(m, p, s, haut + 0.2, D, HAUT, c.saillie); dessus(m, p, s, D, HAUT, 0, c.saillie); bande(m, p, s, D, b.bas, PIERRE); bande(m, p, s, b.bas, b.haut, CREUX, -b.plan); bande(m, p, s, b.haut, b.dessus, HAUT);
    // piles, tous les 13 m comme sur la place ; vues de la rue seulement, comme le mur : rien d'elles ne dépasse du jardin
    const [[ax, ay], [bx, by]] = p, L = Math.hypot(bx - ax, by - ay);
    for (let d = 13; d < Math.min(L - 1, 105); d += 13) { const q = (e: number, av: number): P => [ax + (bx - ax) * e / L - (by - ay) / L * s * av, ay + (by - ay) * e / L + (bx - ax) / L * s * av], H = b.dessus + 0.12, [e, f] = [d - 0.95, d + 0.95];
      bande(m, [q(e, 0), q(f, 0)], s, 0, H, PIERRE, 0.3); bande(m, [q(e, 0), q(e, 0.3)], s, 0, H, PIERRE); bande(m, [q(f, 0.3), q(f, 0)], s, 0, H, PIERRE); dessus(m, [q(e, 0), q(f, 0)], s, H, HAUT, 0, 0.3); } }
}
/** Tirets de 3 m tous les 10 m le long d'un axe décalé de `o` m ; `plein` : trait continu. */
function tirets(m: Maille, axe: readonly P[], o: number, fin: number, h: number, plein = false): void {
  for (let i = 0; i + 1 < axe.length; i++) { const [ax, ay] = axe[i], [bx, by] = axe[i + 1], L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, pas = plein ? L : 10, l = plein ? L : 3;
    for (let d = plein ? 0 : 2; d + l <= L + 0.01 && ax + ux * d < fin; d += pas) { const v = (t: number, w: number): V3 => [ax + ux * t - uy * w, h, -(ay + uy * t + ux * w)];
      m.objet(ax + ux * d, ay + uy * d); m.quad(v(d, o - 0.09), v(d + l, o - 0.09), v(d + l, o + 0.09), v(d, o + 0.09), BLANC, BLANC_ROUTE); } }
}
const lampadaire = (m: Maille, x: number, y: number): void => { boite(m, x, y, 0.5, 0.5, 0, 0, 0.9, FER); boite(m, x, y, 0.16, 0.16, 0, 0.9, 4.3, FER); boite(m, x, y, 0.42, 0.42, Math.PI / 4, 4.3, 5, HAUT, FER); };

export function rueRivoli(m: Maille): void {
  // --- Rue de Rivoli : la chaussée part de la barrière en suivant le mur, puis file droit ; le trottoir du jardin la borde ---
  sol(m, 106.5, 158, 160, RIVOLI.sud, CHAUSSEE); sol(m, 106.5, RIVOLI.sud, 1370, RIVOLI.nord, CHAUSSEE);
  sol(m, 160, RIVOLI.grille, 1370, RIVOLI.sud, TROTTOIR, 0.12);
  m.objet(133, 165); dessus(m, [[106.5, 157.78], [126, 168.5]], 1, 0.12, TROTTOIR, 0, 1.3); dessus(m, [[126, 168.5], [160, 168.5]], 1, 0.12, TROTTOIR, 0, 2.5);
  sol(m, 160, RIVOLI.separe - 0.25, 1370, RIVOLI.separe + 0.25, TROTTOIR, 0.14); sol(m, 132, RIVOLI.nord, 1370, RIVOLI.facade + 1, TROTTOIR, 0.12);
  mur(m, MUR_RIVOLI, 1);
  // la clôture du jardin après la terrasse : mur bas, haie sombre derrière la grille
  { const p: P[] = [[270, 168.5], [1000, 168.5]]; m.objet(635, 168.5); bande(m, p, 1, 0, 0.9, PIERRE, 0.1); dessus(m, p, 1, 0.9, HAUT, 0, 0.1); bande(m, p, 1, 0.9, 2.6, HAIE); }
  tirets(m, AXE_RIVOLI, 0, 560, 0.09); tirets(m, [[160, 172.9], [560, 172.9]], 0, 560, 0.09, true); tirets(m, [[160, 178.4], [560, 178.4]], 0, 560, 0.09, true);
  for (let x = 134; x < 270; x += 26) lampadaire(m, x, 170.2);
}
// B883 : la copie fermée du quai a les lignes et les tons du lieu ouvert (tools/lieux/commun/quais.py) : elle est remplacée sous les yeux du joueur.
// Teintes à elle, la rue de Rivoli garde les siennes : relevées sur les mêmes vues, porte fermée puis ouverte (PROGRESS.md, T580).
const Q_MUR: V3 = [0.53, 0.525, 0.505], Q_HAUT: V3 = [0.68, 0.672, 0.627], Q_CHAUSSEE: V3 = [0.335, 0.336, 0.336], Q_TROTTOIR: V3 = [0.485, 0.505, 0.51], Q_PROMENADE: V3 = [0.5, 0.505, 0.53], Q_DALLES: V3 = [0.83, 0.91, 1.05], RENVOI: V3 = [1.2, 1.15, 1.02];
const BORD_NORD: readonly P[] = [[106.5, -158.9], [118.8, -157.9], [346, -160.2], [602.8, -162.7], [790.9, -164.8], [1000, -164.8]];
const BORD_SUD: readonly P[] = [[106.5, -171.5], [113, -174.6], [122.7, -177.7], [405, -179.2], [616, -180.4], [1000, -181.1]];
const BERGE: readonly P[] = [[106.5, QUAI.parapet], [1000, QUAI.parapet]];
/** Mur de la terrasse du Bord de l'Eau : haut de la pierre, blocs jusqu'à `blocs` m de la place, une pile basse tous les `pas` m, une lisse d'une pile à l'autre. */
const TERRASSE = { h: 4.4, socle: 0.66, blocs: 230, pas: 16.11 } as const;
const yDe = (l: readonly P[], x: number): number => { let k = 0; while (k + 2 < l.length && l[k + 1][0] < x) k++; const [a, b] = [l[k], l[k + 1]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
/** Sol entre deux lignes, de x0 à x1, en morceaux de 60 m au plus. */
function entre(m: Maille, nord: readonly P[], sud: readonly P[], x0: number, x1: number, h: number, t: V3): void {
  const X = [x0, x1]; for (const l of [nord, sud]) for (const [x] of l) if (x > x0 && x < x1) X.push(x); for (let x = x0 + 60; x < x1; x += 60) X.push(x); X.sort((a, b) => a - b);
  for (let i = 0; i + 1 < X.length; i++) { const a = X[i], b = X[i + 1]; if (b - a < 0.05) continue; m.objet((a + b) / 2, (yDe(nord, a) + yDe(sud, a)) / 2, true); m.quad([a, h, -yDe(sud, a)], [b, h, -yDe(sud, b)], [b, h, -yDe(nord, b)], [a, h, -yDe(nord, a)], SOL_UV, t); }
}
function terrasseQuai(m: Maille): void {
  const { h, socle, blocs, pas } = TERRASSE, H = (h - 0.3 - socle) / 5, ton = (t: V3, k: number): V3 => [t[0] * k, t[1] * k, t[2] * k];
  for (let i = 0; i + 1 < MUR_QUAI.length; i++) { const [a, b] = [MUR_QUAI[i], MUR_QUAI[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (d: number): P => [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L], pan = i ? pas * 3 : L;
    for (let d0 = 0; d0 < L - 0.01; d0 += pan) { const d1 = Math.min(L, d0 + pan), p = [at(d0), at(d1)], mi = at((d0 + d1) / 2); m.objet(mi[0], mi[1]);
      bande(m, p, -1, 0, socle, ton(Q_MUR, 0.86), 0.1); dessus(m, p, -1, socle, Q_HAUT, 0, 0.1); bande(m, p, -1, h - 0.3, h, Q_HAUT, 0.14); dessus(m, p, -1, h, Q_HAUT, -0.5, 0.14); bande(m, p, -1, h + 0.95, h + 1.1, Q_HAUT, -0.02); bande(m, p, -1, h - 0.1, h + 1.3, HAIE, -9.8);
      // blocs, chacun son ton ; plus longs au loin, un aplat ensuite
      if (mi[0] > blocs) bande(m, p, -1, socle, h - 0.3, Q_MUR);
      else for (let j = 0; j < 5; j++) for (let d = d0, k = 0; d < d1 - 0.01; k++) { const g = Math.sin(k * 12.9898 + j * 78.233 + d0) * 43758.5453, q = g - Math.floor(g), e = Math.min(d1, d + (mi[0] < 170 ? 1.1 + 1.1 * q : 2.6 + 2.6 * q)); bande(m, [at(d), at(e)], -1, socle + j * H, socle + (j + 1) * H, ton(Q_MUR, (0.76 + 0.48 * ((q * 7.3) % 1)) * (mi[0] < 118 ? 0.8 : 1))); d = e; } }
    // piles : 1,1 m de large, au-dessus de la pierre seulement, comme les vraies
    for (let d = 0; d < L - 1 && at(d)[0] < 360; d += i ? pas : L) { const [e, f] = [at(Math.max(0, d - 0.55)), at(d + 0.55)], c = at(d); m.objet(c[0], c[1]); bande(m, [e, f], -1, h, h + 1.24, Q_HAUT, 0.06); dessus(m, [e, f], -1, h + 1.24, Q_HAUT, -0.5, 0.06); const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; bande(m, [e, [e[0] + n[0] * 0.5, e[1] + n[1] * 0.5]], 1, h, h + 1.24, Q_HAUT); } }
}
export function quaiLoin(m: Maille): void {
  // --- Quai : chaussée, trottoir au pied de la terrasse, promenade et parapet côté Seine ---
  entre(m, BORD_NORD, BORD_SUD, 106.5, 1000, 0.06, Q_CHAUSSEE); entre(m, MUR_QUAI, BORD_NORD, 106.9, 795, 0.12, Q_TROTTOIR);
  // les dalles de la promenade partent du blanc de la place et rejoignent en 30 m le ton du quai, sous les arbres
  for (let x = 106.5, i = 0; x < 136.5; x += 2.5, i++) for (let j = 0; j < 3; j++) { const k = Math.max(0, 1 - i / 11) ** 0.7, g = Math.sin(i * 7.3 + j * 31.7) * 43758.5453, q = 0.95 + 0.1 * (g - Math.floor(g)), y = (v: number, f: number): number => yDe(BORD_SUD, v) + (QUAI.parapet - yDe(BORD_SUD, v)) * f / 3;
    m.objet(x + 1.25, y(x, j), true); m.quad([x, 0.12, -y(x, j + 1)], [x + 2.5, 0.12, -y(x + 2.5, j + 1)], [x + 2.5, 0.12, -y(x + 2.5, j)], [x, 0.12, -y(x, j)], SOL_UV, [0, 1, 2].map(c => (Q_PROMENADE[c] + (Q_DALLES[c] - Q_PROMENADE[c]) * k) * q) as V3); }
  entre(m, BORD_SUD, BERGE, 136.5, 1000, 0.12, Q_PROMENADE);
  terrasseQuai(m);
  // parapet, large de 0,45 m ; sa face vers la rue est à contre-jour et sa lumière cuite la laissait presque noire : la vraie reçoit le renvoi du sol clair
  { const y = QUAI.parapet, long: P[] = [[106.5, y], [1000, y]], l = m.lum(0, 0, -1), ap = m.appoint; m.objet(553, y); dessus(m, long, 1, 1, Q_HAUT, -0.225, 0.225); bande(m, long, -1, 0, 1, Q_MUR, 0.225); bande(m, [[106.5, y - 0.225], [106.5, y + 0.225]], 1, 0, 1, Q_MUR);
    m.appoint = [0, -1, l[0] * RENVOI[0], l[1] * RENVOI[1], l[2] * RENVOI[2]];
    for (let x = 106.5, i = 0; x < 1000; i++) { const pres = x < 150, e = x > 230 ? 1000 : x + (pres ? 1.6 : 6); m.objet((x + e) / 2, y);
      for (let j = 0; j < (pres ? 2 : 1); j++) { const g = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453, k = e === 1000 ? 1 : 0.76 + 0.48 * (g - Math.floor(g)); bande(m, [[x, y], [e, y]], 1, j / 2, pres ? (j + 1) / 2 : 1, Q_MUR.map(v => v * k) as V3, 0.225); } x = e; }
    m.appoint = ap; }
  tirets(m, AXE_QUAI, 0, 560, 0.09); tirets(m, AXE_QUAI, -3.4, 560, 0.09);
  for (let x = 134; x < 270; x += 26) lampadaire(m, x, QUAI.sud - 0.7);
}
