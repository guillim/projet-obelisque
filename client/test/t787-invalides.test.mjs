// T787, étapes 1 à 4 : volumes, façades, notables, ifs et vie d'`invalides` (façade sud du Dôme, arcades creuses et marchables, fossé creusé, palier du voile de la place).
// Contre-essai : T787_PAQUET=<invalides-v1.txt sorti de Git> T787_VERSION=1, six des neuf échouent ; celui du ciel derrière l'arcade échoue sans « la joue du fond » de `invalides.py`.
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { WALKER_R } from '@shared/walker';
import { staticGap } from '@shared/world';
import { MARGE_VOILE, reculDe, voilee } from '../src/zones/recul';
import { charger } from './lieu/index.mjs';

/** Repère de la fiche (x vers l'ouest, y vers le Dôme) vers la simulation. */
const jeu = (x, y) => [-200 + 0.36488 * y - 0.93106 * x, -965 - 0.93106 * y - 0.36488 * x];
/** Long côté de la cour (étape 2) : dix travées de `W` m, l'avant-corps de 13 m, dix travées ; le bord sud de la travée `i` est l'axe de sa pile. */
const W = 3.85, pile = i => i < 10 ? 174.8 + i * W : 226.3 + (i - 10) * W;
let p, cat, objets;
/** Ce qu'un rayon tiré dans le repère de la fiche rencontre : [nom, distance], du plus près au plus loin. */
const tirer = ([x, y, z], [dx, dy, dz], loin) => {
  const [X, Y] = jeu(x, y), [X2, Y2] = jeu(x + dx, y + dy);
  const r = new THREE.Raycaster(new THREE.Vector3(X, z, -Y), new THREE.Vector3(X2 - X, dz, -(Y2 - Y)).normalize(), 0, loin);
  return objets.flatMap(o => r.intersectObject(o).map(h => [o.name, h.distance])).sort((a, b) => a[1] - b[1]);
};
/** Profondeur (y de la fiche) du premier nu rencontré en regardant le Dôme depuis le sud. */
const nu = (x, z) => { const h = tirer([x, 440, z], [0, -1, 0], 120)[0]; return h ? 440 - h[1] : null; };
const pris = (x, y) => { const [X, Y] = jeu(x, y); return p.sim.solides.some(s => staticGap(s, X, Y) < WALKER_R); };

beforeAll(async () => {
  ({ paquet: p, cat } = await charger('invalides', true, process.env.T787_PAQUET && { fichier: process.env.T787_PAQUET, version: Number(process.env.T787_VERSION) }));
  objets = p.mailles.filter(m => !m.modele).map(m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.att.position.a, 3)); g.setIndex([...m.idx]);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.name = m.nom; return o; });
});

it('façade sud du Dôme : aux deux étages, colonnes devant, avant-corps, puis ailes en retrait', () => {
  for (const z of [7, 23]) {
    const [portique, second, aile] = [nu(3.6, z), nu(7.9, z), nu(24.5, z)];
    expect(portique - second, `portique, ${z} m`).toBeGreaterThan(1.5); expect(second - aile, `second plan, ${z} m`).toBeGreaterThan(3);
    // entre deux colonnes du portique, on voit le mur loin derrière : elles sont détachées
    expect(portique - nu(4.95, z), `entrecolonnement, ${z} m`).toBeGreaterThan(4);
  }
});

it('chaque ordre porte son entablement, en saillie sur les colonnes, et le fronton finit entre 33,5 et 35 m', () => {
  for (const z of [15.2, 30.6]) expect(nu(3.6, z) - nu(3.6, z - 6), `${z} m`).toBeGreaterThan(0.3);
  expect(nu(0, 33.5)).toBeGreaterThan(412); expect(nu(0, 35)).toBeLessThan(405);
});

it('cour : chaque arcade est creuse de 3 m ou plus aux deux étages, la pile reste au nu', () => {
  for (const s of [-1, 1]) for (const z of [2, 10]) for (const i of [2, 5, 13]) {
    const d = y => tirer([0, y, z], [s, 0, 0], 60)[0][1];
    expect(d(pile(i) + W / 2), `travée ${i}, ${z} m`).toBeGreaterThan(34.7); expect(d(pile(i)), `pile ${i}, ${z} m`).toBeLessThan(32);
  }
});

it('à côté des avant-corps, aucun rayon oblique ne passe entre les deux murs du fond : la galerie ne montre pas le ciel', () => {
  // le mur du fond est à 34,6–36,6 m de l'axe : la portée s'arrête à 37,2 m, avant le mur extérieur de l'aile
  for (const s of [-1, 1]) for (const z of [3, 9.5, 10.5]) for (const y0 of [206, 211, 223]) for (let y = y0; y < y0 + 6; y += 0.25) {
    const l = Math.hypot(35, y - 185), h = tirer([0, 185, 1.7], [s * 35 / l, (y - 185) / l, (z - 1.7) / l], 37.2 * l / 35);
    expect(h.length, `${s} ; ${y} ; ${z}`).toBeGreaterThan(0);
  }
});

it('sous la corniche des pavillons de la grille, le débord a un dessous : on ne voit pas les arbres au travers', () => {
  for (const x of [-9, 9]) for (const [px, py] of [[x, 24.8], [x - 3, 26.4], [x + 3, 26.4]]) {
    const h = tirer([px, py, 1.7], [0, 0, 1], 3.2); expect(h.map(q => q[1]), `${px} ; ${py}`).toHaveLength(1); expect(h[0][1]).toBeCloseTo(3, 1);
  }
});

it('les galeries de la cour se marchent, leurs piles et leurs bouts arrêtent', () => {
  for (const s of [-1, 1]) {
    for (let y = 172; y < 208; y += 0.5) expect(pris(s * 34, y), `galerie ${s} ; ${y}`).toBe(false);
    for (const q of [3, 5, 14]) expect(pris(s * 32.2, pile(q)), `pile ${s} ; ${q}`).toBe(true);
    expect(pris(s * 7, 168)).toBe(true);
  }
});

it('le fossé est creusé de 4 m des deux côtés du pont, et le pont reste plein', () => {
  const dessus = (x, y) => 40 - tirer([x, y, 40], [0, 0, -1], 60)[0][1];
  for (const x of [-46, -20, 20, 46]) expect(dessus(x, 20), `${x}`).toBeLessThan(-3.8);
  for (const y of [80, 120]) expect(dessus(105.5, y), `flanc ${y}`).toBeLessThan(-3.8);
  for (const x of [-4, 0, 4]) expect(Math.abs(dessus(x, 20))).toBeLessThan(0.3);
});

it('la porte reste dégagée sur 6 m', () => {
  expect(p.sim.solides.filter(s => staticGap(s, -196, -975.2) < 6).map(s => s.tag)).toEqual([]);
});

it('dernier palier du voile : jamais avant la cour, toujours au Dôme, et sa marge ne bascule pas à 0,2 m près', () => {
  const { recul, noms } = cat.voile.at(-1); expect(noms).toContain('ornements');
  const r = (x, y) => reculDe(...jeu(x, y));
  for (let x = -100; x <= 100; x += 10) for (let y = 12; y < 149; y += 4) expect(voilee(r(x, y), false, recul), `${x} ; ${y}`).toBe(false);
  for (const x of [-38, 0, 38]) for (const y of [350, 440]) expect(voilee(r(x, y), true, recul)).toBe(true);
  // on franchit le seuil, puis on piétine : l'état tient jusqu'à 1,5 m en arrière
  let etat = false, bascules = 0; const pas = d => { const e = voilee(recul + d, etat, recul); bascules += e !== etat; etat = e; };
  pas(MARGE_VOILE + 0.1); for (let i = 0; i < 20; i++) pas(MARGE_VOILE + 0.1 + (i % 2 ? 0.2 : -0.2));
  expect([etat, bascules]).toEqual([true, 1]);
});

// Étape 2 : les façades. Contre-essai sur le paquet de l'étape 1 (T787_VERSION=2) : tous ceux d'ici échouent.
/** Façade nord vue de l'avant-cour : le nu (y) rencontré en `x`, à `z` m ; aile gauche, 17 travées de 13,5 à 83 m. */
const nord = (x, z) => { const h = tirer([x, 145, z], [0, 1, 0], 40)[0]; return h && 145 + h[1]; };
const TN = 69.5 / 17, fenetre = i => 13.5 + (i + 0.5) * TN;

it('façade nord : aux quatre étages la fenêtre est au fond de son tableau, l’encadrement devant le mur', () => {
  // [hauteur de la vitre, demi-largeur, retrait attendu au moins]
  for (const s of [-1, 1]) for (const i of [2, 8, 14]) for (const [z, l, creux] of [[2.4, 0.62, 0.45], [6.8, 0.72, 0.3], [10, 0.7, 0.3], [14, 0.52, 0.3]]) {
    const x = fenetre(i), mur = nord(s * (x + TN / 2), z), ici = `${s} ; travée ${i}, ${z} m`;
    expect(mur, ici).toBeCloseTo(150, 1); expect(nord(s * x, z) - mur, ici).toBeGreaterThan(creux);
    if (z > 5) expect(mur - nord(s * (x + l + 0.08), z), ici).toBeGreaterThan(0.07);
  }
});

it('égout nord : une lucarne sculptée une travée sur deux, un pot à feu dans l’autre, le comble derrière', () => {
  for (const s of [-1, 1]) for (const i of [0, 4, 9, 13]) {
    const y = nord(s * fenetre(i), 17.6);
    // la lucarne et le pot sont au droit du mur, entre eux le regard file jusqu'à la pente d'ardoise
    expect(y, `${s} ; ${i}`).toBeLessThan(150.4); expect(nord(s * (fenetre(i) + TN / 2), 17.6), `${s} ; ${i}`).toBeGreaterThan(151);
  }
});

it('les quatre pavillons d’angle de la cour s’ouvrent sur deux faces : on passe dessous, leurs piles arrêtent', () => {
  for (const s of [-1, 1]) for (const [y0, v] of [[170, 1], [269.6, -1]]) {
    const x = s * (31.8 - 2.4), y = y0 + v * 2.4, ici = `${s} ; ${y0}`;
    for (let d = -1.0; d <= 6; d += 0.25) expect(pris(x, y + v * d), `${ici} ; ${d}`).toBe(false);
    for (const [a, b] of [[27.6, 0.6], [27.6, 4.2], [31.2, 4.2]]) expect(pris(s * a, y0 + v * b), `${ici} ; pile ${a} ; ${b}`).toBe(true);
  }
});

it('portail de l’église des Soldats : colonnes détachées, porte au fond, et rien de dessiné ne se traverse', () => {
  const nuSud = (x, z) => { const h = tirer([x, 262, z], [0, 1, 0], 20)[0]; return h && 262 + h[1]; };
  for (const s of [-1, 1]) for (const x of [2.0, 3.1, 6.0, 7.1]) for (const z of [3.5, 11]) {
    expect(nuSud(s * x, z), `${s * x}, ${z} m`).toBeLessThan(268.6); expect(nuSud(s * 1.5, 3), 'embrasure').toBeGreaterThan(269.2);
  }
  for (const x of [-1.7, 1.7, -4.5, 4.5, 7.3]) expect(pris(x, 268.8), `socle ${x}`).toBe(true);
});

it('au bout nord des corridors, l’aile de la cour a son revers et son dessous : ni ciel ni envers de façade au-dessus du passage', () => {
  for (const s of [-1, 1]) for (const x of [33.2, 35, 36.8]) for (const z of [7.4, 9, 11, 13]) {
    const h = tirer([s * x, 300, 1.7], [0, -24, z - 1.7], 60)[0], y = h && 300 - h[1] * 24 / Math.hypot(24, z - 1.7);
    expect(y, `${s * x}, ${z} m`).toBeGreaterThan(275.5);
  }
});

// Étape 3 : les notables. Contre-essai sur le paquet de l'étape 2 (T787_VERSION=3) : tous échouent sauf celui des niches, déjà garnies.
/** Le même tir qu'à l'écran : une face vue de dos ne compte pas. Rend la distance du premier triangle peint. */
const peint = ([x, y, z], [X, Y, Z], loin) => {
  const [a, b] = jeu(x, y), [c, d] = jeu(X, Y), r = new THREE.Raycaster(new THREE.Vector3(a, z, -b), new THREE.Vector3(c - a, Z - z, -(d - b)).normalize(), 0, loin);
  return Math.min(...objets.flatMap(o => { o.material.side = THREE.FrontSide; const h = r.intersectObject(o); o.material.side = THREE.DoubleSide; return h.map(q => q.distance); }), Infinity);
};
/** Les hauteurs, tous les 10 cm, où une statue tient devant `fond` (y) entre `a` et `b` m, vue du nord depuis `de`. */
const debout = (x, l, de, fond, a, b) => { const Z = []; for (let z = a; z < b; z += 0.1) for (let d = -l; d <= l; d += 0.1) { const h = tirer([x + d, de, z], [0, 1, 0], 40)[0]; if (h && de + h[1] < fond) { Z.push(z); break; } } return Z; };

it('grand portail : le cavalier tient entier sous le cintre, les deux gardiens sont assis sur leur piédestal et l’on bute dessus', () => {
  // le nu du tympan est à 149,8, l'intrados du cintre à 23,6 m : du sabot (17) au casque (22,2), pas un étage de 10 cm sans lui
  const Z = debout(0, 2.4, 145, 149.6, 17, 23.2); expect(Z[0]).toBeLessThan(17.15); expect(Math.max(...Z)).toBeGreaterThan(21.9); expect(Math.max(...Z)).toBeLessThan(22.7); expect(Z.length).toBeGreaterThan(48);
  for (const s of [-1, 1]) {
    const G = debout(s * 8.85, 0.8, 143, 147.9, 3, 8); expect(Math.max(...G), `${s}`).toBeGreaterThan(5.2); expect(Math.max(...G), `${s}`).toBeLessThan(7);
    for (const d of [-1, 0, 1]) expect(pris(s * (8.85 + d), 146), `piédestal ${s} ; ${d}`).toBe(true);
  }
  for (let y = 140; y < 172; y += 0.5) for (const x of [-1.9, 0, 1.9]) expect(pris(x, y), `passage ${x} ; ${y}`).toBe(false);
});

it('portail de l’église des Soldats : la statue est debout dans sa niche, plus haute qu’un homme, la tête sous l’arc', () => {
  const Z = debout(0, 0.6, 262, 271, 9.1, 12.95); expect(Z[0]).toBeLessThan(9.3); expect(Math.max(...Z)).toBeGreaterThan(12.2); expect(Math.max(...Z)).toBeLessThan(12.85);
});

it('Dôme : d’en bas, aucun jour sous les corniches du tambour, de l’attique et du stylobate', () => {
  for (const [ox, oy] of [[-30, 466], [30, 466], [0, 460], [45, 400]]) for (let z = 33; z < 57; z += 0.15) for (const c of [-7, -3.5, 0, 3.5, 7]) {
    const l = Math.hypot(ox, oy - 382), X = c * (oy - 382) / l, Y = 382 - c * ox / l, d = Math.hypot(ox - X, oy - Y, z - 2);
    expect(peint([ox, oy, 2], [X, Y, z], 160), `${ox} ; ${oy} ; ${c} ; ${z.toFixed(2)} m`).toBeLessThan(d);
  }
});

it('façade sud du Dôme : un roi dans chaque niche du bas, à hauteur d’homme ou plus', () => {
  for (const s of [-1, 1]) {
    const devant = z => Math.max(...[-0.3, -0.15, 0, 0.15, 0.3].map(d => nu(s * 10.05 + d, z))), fond = nu(s * (10.05 + 0.75), 7);
    for (const z of [4.6, 5.4, 6.2, 7]) expect(devant(z) - fond, `${s} ; ${z} m`).toBeGreaterThan(0.2);
    // une vraie sculpture, pas une silhouette : des dizaines de profondeurs différentes (au centimètre) sur la figure
    const D = new Set(); for (let z = 4.4; z < 7.3; z += 0.1) for (let d = -0.4; d <= 0.4; d += 0.1) D.add(Math.round(nu(s * 10.05 + d, z) * 100)); expect(D.size, `${s}`).toBeGreaterThan(40);
  }
});

it('chaque canon arrête le joueur, et l’on passe entre deux canons et derrière ceux de la cour', () => {
  const C = p.sim.solides.filter(s => s.tag === 'zone-canon'); expect(C.length).toBeGreaterThan(16);
  // le canon de la cour planté devant une arcade arrêtait 1,8 s celui qui entrait dans la galerie est
  for (let i = 0; i < 20; i++) for (let x = 25; x < 34; x += 0.5) expect(pris(-x, pile(i) + W / 2), `arcade ${i} ; ${x}`).toBe(false);
  for (const s of [-1, 1]) for (const x of [16, 22, 28, 34]) {
    expect(pris(s * x, 28.4), `canon ${s * x}`).toBe(true); expect(peint([s * x, 24, 0.86], [s * x, 29, 0.86], 6), `bouche ${s * x}`).toBeLessThan(4);
    if (x < 34) for (let y = 28; y < 38; y += 0.5) expect(pris(s * (x + 3), y), `entre ${s * x} ; ${y}`).toBe(false);
  }
});

// ---- Étape 4 : ifs, tilleuls, visiteurs. Contre-essai : le paquet v4 les fait échouer tous les trois.
/** Repère de la simulation vers celui de la fiche. */
const fiche = (X, Y) => [-(X + 200) * 0.93106 - (Y + 965) * 0.36488, (X + 200) * 0.36488 - (Y + 965) * 0.93106];
const copies = nom => { const P = p.inst.find(i => i.nom === nom)?.poses ?? []; return Array.from({ length: P.length / 5 }, (_, i) => ({ X: P[i * 5], Y: -P[i * 5 + 2], ech: P[i * 5 + 4] })); };

it('jardin nord : des ifs taillés, hauts et bas, chacun plein, et aucun grand arbre', () => {
  const ifs = copies('ifs').map(c => ({ ...c, l: fiche(c.X, c.Y) })), nord = ifs.filter(c => c.l[1] < 150);
  const bas = nord.filter(c => Math.abs(c.ech * 2.9 - 2) < 0.02), hauts = nord.filter(c => Math.abs(c.ech * 2.9 - 5) < 0.02);
  expect(bas.length + hauts.length).toBe(nord.length); expect(Math.min(bas.length, hauts.length)).toBeGreaterThan(80); expect(ifs.length - nord.length).toBe(4);
  for (const c of ifs) expect(p.sim.solides.some(s => staticGap(s, c.X, c.Y) <= 0), `if ${c.l}`).toBe(true);
  for (const n of ['platanes', 'tilleuls']) for (const c of copies(n)) { const [x, y] = fiche(c.X, c.Y); expect(Math.abs(x) < 92 && y > 24 && y < 150, `${n} ${x} ${y}`).toBe(false); }
});

it("l'axe de la porte au Dôme et le fond des deux galeries restent libres de plots, de bancs, d'ifs et de gens debout", () => {
  const gens = p.vie.gens.map(([X, Y]) => fiche(X, Y)); expect(gens.length).toBeGreaterThan(40);
  for (const [x, y0, y1] of [[0, 42, 268], [33.8, 180, 257], [-33.8, 180, 257]]) for (let y = y0; y < y1; y += 0.5) {
    if (Math.abs(x) > 1 || y < 150) expect(pris(x, y), `${x} ; ${y}`).toBe(false);
    expect(gens.some(g => Math.hypot(g[0] - x, g[1] - y) < 0.7), `gens ${x} ; ${y}`).toBe(false);
  }
});

it('les visiteurs debout sont hors de tout solide, dans la cour, les galeries, le jardin et le parvis', () => {
  const gens = p.vie.gens.map(([X, Y]) => fiche(X, Y));
  for (const [x, y] of gens) expect(pris(x, y), `${x} ; ${y}`).toBe(false);
  const dans = (x0, x1, y0, y1) => gens.filter(([x, y]) => Math.abs(x) >= x0 && Math.abs(x) < x1 && y > y0 && y < y1).length;
  expect(dans(0, 30, 170, 270)).toBeGreaterThan(14); expect(dans(32, 36, 170, 270)).toBeGreaterThan(4); expect(dans(0, 60, 40, 145)).toBeGreaterThan(6); expect(dans(0, 40, 408, 460)).toBeGreaterThan(12);
});
