// T682 : sur les Champs-Élysées (`elysees`), les platanes sont taillés en rideau (tools/lieux/commun/rideau_taille.py) et l'étage de
// l'hôtel de la Païva est en retrait derrière un corps bas (hotel_paiva.py). Lu dans le paquet, sans navigateur.
// Les seuils viennent de la mesure des deux paquets (docs/lieux/elysees.md, T682) : v8 (boules espacées, étage à l'alignement), v9.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { charger } from './lieu/index.mjs';

/** Triangles d'un maillage dans le repère du jeu (x, y, hauteur), avec leur normale géométrique et leur aire. */
function triangles(m) {
  const p = m.att.position.a, V = i => [p[3 * i], -p[3 * i + 2], p[3 * i + 1]], T = [];
  for (let i = 0; i + 2 < m.idx.length; i += 3) {
    const [a, b, c] = [V(m.idx[i]), V(m.idx[i + 1]), V(m.idx[i + 2])];
    const h = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])], L = Math.hypot(...h);
    if (L > 1e-9) T.push({ P: [a, b, c], n: h.map(q => q / L), aire: L / 2 });
  }
  return T;
}
const lu = charger('elysees').then(({ paquet: P }) => ({ P, F: P.mailles.filter(m => m.mat === 'z-feuilles').flatMap(triangles) }));
// l'avenue court le long de x ; chaussée du relevé de y -15,4 à 11,6 (docs/lieux/elysees.md, T619)
const AXE_Y = -1.9, X0 = -1455, X1 = -1010;

/** Part de [X0, X1] couverte à la hauteur `z` par les faces debout tournées vers la chaussée d'un rang (plan y dans [y0, y1]), et plus petit jour entre deux faces. */
function couverture(F, y0, y1, z) {
  const I = F.filter(t => Math.abs(t.n[1]) > 0.94 && t.P.every(q => q[1] > y0 && q[1] < y1) && Math.min(...t.P.map(q => q[2])) < z && Math.max(...t.P.map(q => q[2])) > z)
    .map(t => [Math.min(...t.P.map(q => q[0])), Math.max(...t.P.map(q => q[0]))]).sort((a, b) => a[0] - b[0]);
  let fin = X0, plein = 0, jour = Infinity;
  for (const [a, b] of I) { if (a > fin && fin > X0 && a - fin < jour) jour = a - fin; if (b > fin) { plein += Math.min(b, X1) - Math.max(a, fin, X0); fin = b; } }
  return { part: Math.max(0, plein) / (X1 - X0), jour };
}

/** Somme des aires à l'écran (en écrans) des triangles de feuillage tournés vers l'oeil : ce que la carte graphique doit au pire remplir,
 *  avant le test de profondeur. Oeil à 1,7 m, visée horizontale au cap `deg`, champ vertical de 55°, écran 844 × 390. */
export function couches(F, [ex, ey], deg, ez = 1.7) {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), ty = Math.tan(55 * Math.PI / 360), tx = ty * 844 / 390;
  const rogner = (Q, dedans, coupe) => { const R = []; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length], da = dedans(a), db = dedans(b); if (da) R.push(a); if (da !== db) R.push(coupe(a, b)); }); return R; };
  const entre = k => (a, b) => { const t = (k - a[2]) / (b[2] - a[2]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, k]; };
  const bord = (i, k) => (a, b) => { const t = (k - a[i]) / (b[i] - a[i]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  let somme = 0;
  for (const t of F) {
    const g = t.P[0]; if ((ex - g[0]) * t.n[0] + (ey - g[1]) * t.n[1] + (ez - g[2]) * t.n[2] <= 0) continue;
    // repère de l'oeil : à droite, en haut, devant
    let Q = t.P.map(q => [(q[0] - ex) * s - (q[1] - ey) * c, q[2] - ez, (q[0] - ex) * c + (q[1] - ey) * s]);
    Q = rogner(Q, q => q[2] > 0.3, entre(0.3)); if (Q.length < 3) continue;
    let E = Q.map(q => [q[0] / q[2] / tx, q[1] / q[2] / ty]);
    for (const [i, k] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { E = rogner(E, q => (k < 0 ? q[i] > k : q[i] < k), bord(i, k)); if (E.length < 3) break; }
    if (E.length < 3) continue;
    let a = 0; E.forEach((q, i) => { const r = E[(i + 1) % E.length]; a += q[0] * r[1] - r[0] * q[1]; }); somme += Math.abs(a) / 8;
  }
  return somme;
}

// les mêmes mesures pour les essais et pour le journal (une ligne par passage, recopiée dans docs/lieux/elysees.md)
const VUES = [[[-1100, -3], 180], [[-1100, -22.5], 180], [[-1100, -27.5], 180], [[-1200, -3], 135]];
const mesures = lu.then(({ P, F }) => {
  const tout = F.reduce((s, t) => s + t.aire, 0), arbres = P.inst.find(i => i.nom === 'platanes').poses.length / 5;
  const m = {
    bords: [[-16.2, -13.2], [9.6, 12.6]].map(([y0, y1]) => couverture(F, y0, y1, 9.5)),
    droit: F.filter(t => Math.abs(t.n[1]) > 0.94).reduce((s, t) => s + t.aire, 0) / tout,
    bas: Math.min(...F.flatMap(t => t.P.map(q => q[2]))), axe: Math.min(...F.flatMap(t => t.P.map(q => Math.abs(q[1] - AXE_Y)))),
    arbres, triangles: F.length, aire: Math.round(tout), couches: VUES.map(([o, cap]) => +couches(F, o, cap).toFixed(2)),
  };
  if (process.env.T682_MESURE) fs.writeFileSync(process.env.T682_MESURE, JSON.stringify(m));
  return m;
});
// v8 (boules espacées), par ce même calcul : la pire des quatre vues et leur somme
const COUCHES_V8 = { pire: 0.81, somme: 2.82 };

describe('T682 : platanes taillés en rideau', () => {
  it('rideau continu : face au trafic, chaque rang du bord de chaussée est plein à mi-hauteur, sans jour entre deux arbres', async () => {
    for (const { part, jour } of (await mesures).bords) {
      // v8 : presque aucune face debout le long de l'avenue ; v9 : les seuls jours sont les bouches de rues
      expect(part).toBeGreaterThan(0.6);
      expect(jour).toBeGreaterThan(4);
    }
  });
  it('taillés droit : le gros du feuillage est dans des plans debout le long de l avenue', async () => {
    expect((await mesures).droit).toBeGreaterThan(0.7);
  });
  it('troncs dégagés, axe dégagé : aucune feuille sous 4,2 m, ni à plus de 2 m au-dessus de la chaussée (13,5 m de l axe)', async () => {
    const m = await mesures;
    expect(m.bas).toBeGreaterThan(4.2);
    expect(m.axe).toBeGreaterThan(11.5);
  });
  it('moins de triangles et pas plus de feuillage à remplir à l écran qu avec les boules', async () => {
    const m = await mesures;
    expect(m.arbres).toBeGreaterThan(200);
    // v8 : 30 triangles par arbre ; v9 : 12 pour un pas de 8 m, 18 au-delà de 10,5 m, quatre de plus à chaque bout de rang
    expect(m.triangles / m.arbres).toBeLessThan(16);
    expect(Math.max(...m.couches)).toBeLessThanOrEqual(COUCHES_V8.pire);
    expect(m.couches.reduce((s, v) => s + v, 0)).toBeLessThanOrEqual(COUCHES_V8.somme);
  });
});

describe('T682 : hôtel de la Païva', () => {
  it('corps bas sur l alignement, étage en retrait de 5 m au moins', async () => {
    const { P } = await lu;
    // la façade de l'hôtel : x de -1085,2 à -1068,1 (fiche, `fronts`), tournée vers le nord
    const T = P.mailles.filter(m => m.mat.startsWith('z-mur') && m.att.uv).flatMap(triangles)
      .filter(t => t.n[1] > 0.9 && t.P.every(q => q[0] > -1085.2 && q[0] < -1068.1 && q[1] < -30 && q[1] > -50));
    const bas = T.filter(t => t.P.every(q => q[2] < 4.1)), haut = T.filter(t => t.P.every(q => q[2] > 6.2 && q[2] < 10));
    expect(bas.length).toBeGreaterThan(20); expect(haut.length).toBeGreaterThan(10);
    const front = Math.max(...bas.flatMap(t => t.P.map(q => q[1])));
    expect(front - Math.max(...haut.flatMap(t => t.P.map(q => q[1])))).toBeGreaterThan(5);
    // rien de la façade sur l'alignement au-dessus du garde-corps et des piles (4,5 + 1,5 m)
    expect(T.filter(t => t.P.every(q => q[1] > front - 1) && Math.max(...t.P.map(q => q[2])) > 6.2).length).toBe(0);
  });
});
