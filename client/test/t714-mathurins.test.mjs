// T714 : la rue des Mathurins ouverte au jeu (docs/lieux/mathurins.md). Ce que la relecture a trouvé, sur les paquets livrés : des façades d'un voisin devant nos
// commerces, deux sols à la bouche Tronchet, d'autres immeubles porte fermée, un trottoir barré, un mur et une barrière en travers, des houppiers coupés.
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { lieu as M } from '@shared/lieux/mathurins';
import { ouvrirZone, fermerZone } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { charger } from './lieu/monde.mjs';

const P = Object.fromEntries(await Promise.all(['mathurins', 'tronchet', 'augustin', 'vignon'].map(async n => [n, { seul: (await charger(n, false)).paquet, tout: (await charger(n)).paquet }])));
/** Triangles [x, y, z] × 3 des maillages retenus ; `sans` : les coupes de ce voisin montré en moins. */
function triangles(paquet, garde, sans) {
  const r = [];
  for (const m of paquet.mailles) {
    if (m.modele || !garde(m)) continue;
    const q = m.att.position.a; let fin = m.idx.length; const ote = [];
    for (const [cle, n] of [...(m.coupes ?? [])].reverse()) { if (sans && (cle === sans || cle === `${sans}/voisin`)) ote.push([fin - n * 3, fin]); fin -= n * 3; }
    for (let k = 0; k < m.idx.length; k += 3) if (!ote.some(([i, j]) => k >= i && k < j)) r.push([0, 1, 2].map(j => { const i = m.idx[k + j]; return [q[i * 3], -q[i * 3 + 2], q[i * 3 + 1]]; }));
  }
  return r;
}
const N = Math.hypot(M.zone.nx, M.zone.ny), D = [M.zone.nx / N, M.zone.ny / N];
/** Le long de la rue : `s` depuis la rue Tronchet, `d` vers le nord. */
const rue = (x, y) => [(x - M.zone.x) * D[0] + (y - M.zone.y) * D[1], (x - M.zone.x) * D[1] - (y - M.zone.y) * D[0]], jeu = (s, d) => [M.zone.x + s * D[0] + d * D[1], M.zone.y + s * D[1] - d * D[0]];
const porte = M.zone.liens.find(l => l.avec === 'augustin'), C = -porte.ny, S = porte.nx;
/** Rue Pasquier : `u` vers l'est, `v` vers le boulevard. */
const uv = (x, y) => [(x - porte.x) * C + (y - porte.y) * S, (y - porte.y) * C - (x - porte.x) * S], pasquier = (u, v) => [porte.x + u * C - v * S, porte.y + u * S + v * C];
/** Un point du triangle au moins, sur un semis serré, tombe là où `ici` dit vrai. */
const SEMIS = []; for (let i = 0; i <= 24; i++) for (let j = 0; i + j <= 24; j++) SEMIS.push([i / 24, j / 24, 1 - (i + j) / 24]);
const touche = (t, ici) => SEMIS.some(([a, b, c]) => ici(...[0, 1, 2].map(k => a * t[0][k] + b * t[1][k] + c * t[2][k])));
const aplat = t => Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])) > 1e-3;
const dedans = ([u, v, w], x, y) => { const s = (i, j) => (j[0] - i[0]) * (y - i[1]) - (j[1] - i[1]) * (x - i[0]), d = s(u, v), e = s(v, w), f = s(w, u); return (d >= 0 && e >= 0 && f >= 0) || (d <= 0 && e <= 0 && f <= 0); };
const facade = m => /mur|volumes|pierre|monument/.test(m.nom) && !/feuilles/.test(m.nom);

describe('T714 : `mathurins` montré seul, venant de la rue Tronchet', () => {
  /** L'espace de la rue et de ses devantures, jusqu'à 1 m derrière leur nu : rien d'un voisin n'a à y être entre 0,5 et 20 m de haut. */
  const libre = (x, y, z) => { if (z < 0.5 || z > 20) return false; const [s, d] = rue(x, y), [u, v] = uv(x, y); return (s > 28 && s < 204 && Math.abs(d) < 5.8) || (u > -4 && u < 5 && v > -72 && v < -5); };
  const loin = triangles(P.mathurins.tout, m => m.nom.startsWith('loin-augustin-') && facade(m));
  it('la vue lointaine d\'`augustin` ne pose aucune façade dans nos rues ni devant nos commerces', () => {
    expect(loin.length).toBeGreaterThan(500); expect(loin.filter(t => touche(t, libre)).length).toBe(0);
    // témoin : un panneau du brouillon d'`augustin`, 28 cm devant The Wicket, là où la relecture l'a vu
    const [a, b] = [jeu(174, -4.2), jeu(186, -4.2)]; expect(touche([[...a, 0], [...b, 0], [...b, 17]], libre)).toBe(true);
  });
  it('les feuillages du square gardent leurs cartes entières', () => {
    const clef = p => p.map(q => q.toFixed(2)).join(), seules = T => { const n = {}, cotes = t => [0, 1, 2].map(i => [clef(t[i]), clef(t[(i + 1) % 3])].sort().join('|')); for (const t of T) for (const c of cotes(t)) n[c] = (n[c] ?? 0) + 1; return T.filter(t => cotes(t).every(c => n[c] === 1)).length; };
    const T = triangles(P.mathurins.tout, m => m.nom === 'loin-augustin-feuilles'); expect(T.length).toBeGreaterThan(400); expect(seules(T)).toBeLessThanOrEqual(2);
    for (const garde of [undefined, 'augustin', 'tronchet']) expect(seules(triangles(P.mathurins.seul, m => m.nom === 'mathurins-platanes', garde))).toBe(0);
    // témoin : un triangle sur dix en moins
    expect(seules(T.filter((_, i) => i % 10))).toBeGreaterThan(20);
  });
});

describe('T714 : la bouche de la rue Tronchet, les deux lieux montrés', () => {
  const sol = (n, sans) => triangles(P[n].seul, m => m.nom === `${n}-sol`, sans).filter(t => aplat(t) && t.every(q => Math.abs(q[2]) < 1)), T = sol('tronchet', 'mathurins'), R = sol('mathurins', 'tronchet');
  const compte = (a, b) => { let vide = 0, double = 0; for (let s = 0.1; s < 40; s += 0.4) for (let d = -4.4; d < 4.5; d += 0.2) { const [x, y] = jeu(s, d), i = a.some(t => dedans(t, x, y)), j = b.some(t => dedans(t, x, y)); if (i && j) double++; if (!i && !j) vide++; } return { vide, double }; };
  it('un sol et un seul, de la porte à 40 m', () => {
    expect(compte(T, R)).toEqual({ vide: 0, double: 0 });
    // témoins : le sol de `tronchet` non coupé, puis le nôtre retiré
    expect(compte(sol('tronchet'), R).double).toBeGreaterThan(200); expect(compte(T, []).vide).toBeGreaterThan(1000);
  });
  it('aucun pan de `tronchet` devant nos devantures', () => {
    const devant = (x, y, z) => { const [s, d] = rue(x, y); return z > 0.3 && z < 8 && s > 0.05 && s < 60 && d > -4.5 && d < 4.9; }, nb = sans => triangles(P.tronchet.seul, m => !m.nom.startsWith('loin-'), sans).filter(t => touche(t, devant)).length;
    expect(nb('mathurins')).toBe(0); expect(nb()).toBeGreaterThan(50);
  });
});

describe('T714 : porte fermée, les mêmes immeubles et les mêmes commerces', () => {
  /** Corniche et dessin de la maison (`rangees.json`, écrit par la construction), mètre par mètre le long d'un front [point, point]. */
  const RANGEES = Object.fromEntries(['mathurins', 'tronchet', 'augustin', 'vignon'].map(n => [n, JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${n}/rangees.json`, import.meta.url), 'utf8')).rangees]));
  const maisons = (n, a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], r = Array(Math.floor(L)).fill(null);
    for (const [x0, y0, x1, y1, , , , liste] of RANGEES[n]) {
      const l = Math.hypot(x1 - x0, y1 - y0), [p, q] = [[x0, y0], [x1, y1]].map(([x, y]) => [(x - a[0]) * t[0] + (y - a[1]) * t[1], (y - a[1]) * t[0] - (x - a[0]) * t[1]]); if (Math.abs(p[1]) > 1.3 || Math.abs(q[1]) > 1.3) continue;
      for (const [s0, s1, h, d] of liste) { const [i, j] = [s0, s1].map(s => p[0] + (q[0] - p[0]) * s / l).sort((x, y) => x - y); for (let k = 0; k < r.length; k++) if (k + 0.5 > i && k + 0.5 < j) r[k] = `${h} m, dessin ${d}`; }
    }
    return r;
  };
  const FRONTS = { 'rue Pasquier': ['augustin', 'mathurins', [-226.8, 946.1], [-209.45, 879.01]], 'sud du carrefour': ['augustin', 'mathurins', [-174.3, 878.9], [-208.6, 866.6]], 'brasserie': ['augustin', 'mathurins', [-219.5, 861.3], [-242.3, 852.4]], 'Mathurins ouest, sud': ['tronchet', 'mathurins', [-16.9, 935.4], [-39.7, 927.3]], 'Mathurins ouest, nord': ['tronchet', 'mathurins', [-39.8, 937.5], [-14.4, 946.5]], 'Mathurins est, nord': ['tronchet', 'vignon', [16.3, 957.1], [34.2, 963.5]], 'Mathurins est, sud': ['tronchet', 'vignon', [39.9, 955.7], [14.4, 946.5]] };
  it('les maisons du bout fermé ont la corniche et le dessin de celles du voisin ouvert', () => {
    for (const [nom, [ici, la, a, b]] of Object.entries(FRONTS)) {
      const f = maisons(ici, a, b).slice(1, -1), o = maisons(la, a, b).slice(1, -1); expect(o.filter(Boolean).length / o.length, nom).toBeGreaterThan(0.95);
      expect(f.filter((h, k) => o[k] && h !== o[k]).length, `${nom} : ${f.join(' | ')} contre ${o.join(' | ')}`).toBeLessThanOrEqual(2);
    }
  });
  it('la bande peinte des rez-de-chaussée couvre chaque front, devant le mur, avec sa texture', () => {
    for (const [nom, [ici, la, a, b]] of Object.entries(FRONTS)) {
      const m = P[ici].tout.mailles.find(q => q.nom === `loin-${la}-bande`), L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; expect(m, nom).toBeDefined();
      const plan = triangles({ mailles: [m] }, () => true).map(q => q.map(([x, y, z]) => [(x - a[0]) * t[0] + (y - a[1]) * t[1], (x - a[0]) * t[1] - (y - a[1]) * t[0], z])).filter(q => q.every(e => Math.abs(e[1]) < 0.6));
      const couvre = s => plan.some(q => dedans(q.map(([u, , z]) => [u, z]), s, 2)); let n = 0, k = 0; for (let s = 0.5; s < L - 0.5; s += 0.5) { n++; if (couvre(s)) k++; }
      // le milieu du sud du carrefour, sans commerce, garde ses arcades : 20 m de bande sur 36
      expect(k / n, nom).toBeGreaterThan(nom === 'sud du carrefour' ? 0.5 : 0.98); expect(Math.min(...plan.flat().map(e => e[1])), nom).toBeGreaterThan(0.05);
    }
  });
  it('rien ne traverse la rue des Mathurins est dans la vue lointaine d\'`haussmann` qu\'a `tronchet`', () => {
    // l'axe est : du trottoir de la rue Tronchet vers (120 ; 990), même cap que la rue
    const e = (x, y) => [(x - 14.3) * -D[0] + (y - 951.8) * -D[1], (x - 14.3) * D[1] - (y - 951.8) * D[0]], travers = t => touche(t, (x, y, z) => { const [s, d] = e(x, y); return z > 0.5 && z < 20 && s > 4 && s < 60 && Math.abs(d) < 3; });
    expect(triangles(P.tronchet.seul, m => m.nom.startsWith('loin-haussmann-') && facade(m)).filter(travers).length).toBe(0);
    // témoin : le pan ôté
    expect(travers([[22.1, 959.2, 0], [22.9, 955.9, 0], [22.9, 955.9, 23]])).toBe(true);
  });
});

describe('T714 : à pied', () => {
  afterEach(() => { for (const n of ['mathurins', 'augustin']) fermerZone(n, -2); });
  const autos = P.mathurins.seul.vie.garees.map(([x, y, h]) => ({ kind: 'box', x, y, hw: 2.25, hh: 1, ca: Math.cos(h), sa: Math.sin(h), z: 1.5 }));
  /** Marche droit d'un point à l'autre, le manche poussé vers le but ; rend la distance restante. */
  const aller = ([x, y], [a, b], plus = [], avec = []) => {
    for (const n of ['mathurins', 'augustin']) fermerZone(n, -2); for (const n of avec) ouvrirZone(P[n].seul.sim, -2); ouvrirZone({ ...P.mathurins.seul.sim, solides: [...P.mathurins.seul.sim.solides, ...autos, ...plus] }, -2);
    const w = makeWalker(x, y, Math.atan2(b - y, a - x)); for (let i = 0; i < 60 * 30 && Math.hypot(a - w.x, b - w.y) > 0.5; i++) { const h = Math.atan2(b - w.y, a - w.x); stepWalker(w, Math.cos(h), Math.sin(h), DEFAULT_WALKER, [], 1 / 60); }
    return Math.hypot(a - w.x, b - w.y);
  };
  const TROTTOIR = [[203, 187], [134, 98], [58, 38], [32, 6]];
  it('le trottoir sud se longe entre les voitures garées et les façades, dans les deux sens', () => {
    for (const [a, b] of TROTTOIR) for (const [i, j] of [[a, b], [b, a]]) expect(aller(jeu(i, -3.9), jeu(j, -3.9)), `de ${i} à ${j}`).toBeLessThan(0.5);
    // témoin : la corbeille d'avant, contre la voiture garée
    const [x, y] = [-191.8, 873.6]; expect(aller(jeu(203, -3.9), jeu(187, -3.9), [{ kind: 'box', x, y, hw: 0.25, hh: 0.25, ca: 1, sa: 0, z: 1 }])).toBeGreaterThan(2);
  });
  it('le trottoir de la grille, au coin du boulevard, est sans accroc ; et plus de barrière de côté une fois `augustin` montré', () => {
    const T = triangles(P.mathurins.seul, m => m.nom.includes('mobilier'), 'augustin'), cote = (x, y, z) => { const [u, v] = uv(x, y); return u > 4.4 && u < 4.8 && v > -1.6 && v < 4.6 && z > 0.2 && z < 1.1; };
    expect(T.filter(t => touche(t, cote)).length).toBe(0); expect(triangles(P.mathurins.seul, m => m.nom.includes('mobilier')).filter(t => touche(t, cote)).length).toBeGreaterThan(5);
    // du boulevard, le manche droit le long de la grille : un potelet d'`augustin` et un feu rejetaient vers le bord de l'aire, sans issue
    const coin = plus => [-6.9, -6.3, -5.9, -5.5].map(u => { const r = Math.max(aller(pasquier(u, 8), pasquier(Math.min(u, -6), -20), plus, ['augustin']), aller(pasquier(Math.min(u, -6), -20), pasquier(u, 8), plus, ['augustin'])); return r < 0.5; });
    expect(coin([])).toEqual([true, true, true, true]);
// témoin : les deux poteaux ôtés, le potelet et le feu
    const poteau = (x, y, e) => ({ kind: 'box', x, y, hw: e, hh: e, ca: C, sa: S, z: 1 }); expect(coin([poteau(-238.05, 947.18, 0.07), poteau(-237.78, 945.49, 0.1)])).toContain(false);
    // les deux paquets posaient chacun leur potelet, à 15 cm l'un de l'autre
    const bornes = n => P[n].seul.sim.solides.filter(s => s.tag === 'zone-potelet').map(s => uv(s.x, s.y)).filter(([u, v]) => Math.abs(u) < 9 && Math.abs(v) < 3), A = bornes('augustin'); expect(A.length).toBeGreaterThan(0);
    for (const [u, v] of bornes('mathurins')) expect(Math.min(...A.map(([a, b]) => Math.hypot(a - u, b - v)))).toBeGreaterThan(1.3);
  });
});
