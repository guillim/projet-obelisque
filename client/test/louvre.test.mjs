// T497 : le lieu `louvre` (docs/lieux/louvre.md) : cotes de la pyramide, bassins et verre qu'on ne traverse pas, axe de l'arc à
// l'Horloge libre, guichets praticables jusqu'à leur barrière.
import { describe, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';
import { charger, marcher, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('louvre'), k = preparer(cat, paquet);
const A = 5 * Math.PI / 180;
/** Repère du palais (u vers l'est, v vers le nord, pyramide au centre) vers le jeu. */
const jeu = (u, v) => [1189.2 + u * Math.cos(A) - v * Math.sin(A), 23.4 + u * Math.sin(A) + v * Math.cos(A)];
const atteint = (g, u, v) => g[k.G.c(...jeu(u, v))] === 2;
/** Sommets d'un maillage dans le repère du palais, [u, v, hauteur]. */
function sommets(nom) {
  const m = paquet.mailles.find(q => q.nom === nom); expect(m, nom).toBeTruthy();
  const p = m.att.position.a, r = [];
  for (let i = 0; i < p.length; i += 3) { const x = p[i] - 1189.2, y = -p[i + 2] - 23.4; r.push([x * Math.cos(A) + y * Math.sin(A), y * Math.cos(A) - x * Math.sin(A), p[i + 1]]); }
  return r;
}

/** Triangles d'un maillage dont tous les points de feuille tombent dans la bande `[x, y, l, h]` d'une image de `L` par `H`. */
function dansBande(nom, [x, y, l, h], L, H) {
  const m = paquet.mailles.find(q => q.nom === nom), uv = m.att.uv.a, I = m.idx, r = [];
  for (let i = 0; i < I.length; i += 3) if ([0, 1, 2].every(k => { const u = uv[I[i + k] * 2] * L, v = (1 - uv[I[i + k] * 2 + 1]) * H; return u >= x && u <= x + l && v >= y && v <= y + h; })) r.push([I[i], I[i + 1], I[i + 2]]);
  return r;
}

describe('louvre', () => {
  it('pyramide : 35,4 m de côté, 21,6 m de haut, trois pyramidions', () => {
    const V = sommets('louvre-verre'), G = V.filter(([u, v]) => Math.abs(u) < 18.5 && Math.abs(v) < 18.5);
    // en largeur (v) : à l'ouest, les joues de verre de l'entrée dépassent du pied
    const large = Math.max(...G.map(p => p[1])) - Math.min(...G.map(p => p[1]));
    expect(Math.abs(large - 35.4)).toBeLessThan(0.3);
    const haut = Math.max(...G.map(p => p[2]));
    expect(Math.abs(haut - 21.6)).toBeLessThan(0.3);
    for (const [u, v] of [[0, 45.6], [0, -45.6], [45.8, 0]]) expect(V.some(p => Math.hypot(p[0] - u, p[1] - v) < 0.3 && p[2] > 3), `pyramidion ${u}, ${v}`).toBe(true);
  });
  // B1052 (une seule teinte pour tous les volumes, blanche au soleil) : « chaque volume a la teinte qu'il a dans `galerie` » le garde depuis B1066 (b1066.test.mjs)
  it('quai vu porte fermée : la fonte des lampadaires et le tour des arches à l\'ombre ne sont plus à la teinte de la pierre (B1056)', async () => {
    const G = (await charger('galerie')).paquet, centres = (P, n, garder) => { const m = P.mailles.find(q => q.nom === n), p = m.att.position.a, r = []; for (let i = 0; i < m.idx.length; i += 3) { const t = [0, 1, 2].map(k => m.idx[i + k]); if (!garder || garder(m, t)) r.push([[0, 1, 2].map(a => t.reduce((q, j) => q + p[j * 3 + a], 0) / 3), t]); } return r; };
    const cle = c => c.map(v => Math.round(v * 50)).join(' '), ton = (m, j) => { const c = m.att.color; return Math.max(...c.a.slice(j * c.t, j * c.t + 3)); }, pas = (m, t) => t.every(j => ton(m, j) < 0.2), clair = (m, t) => t.every(j => ton(m, j) > 0.4);
    const pale = new Set(centres(G, 'galerie-pierre', clair).map(([c]) => cle(c))), fonte = new Set(centres(G, 'galerie-pierre', pas).map(([c]) => cle(c))), ombre = new Set(centres(G, 'galerie-mur-ombre').map(([c]) => cle(c)));
    const m = paquet.mailles.find(q => q.nom === 'loin-galerie-rue-dos'), uv = m.att.uv.a, points = { fonte: new Set(), ombre: new Set(), pierre: {} }, nb = { fonte: 0, ombre: 0 };
    for (const [c, t] of centres(paquet, 'loin-galerie-rue-dos')) {
      const q = fonte.has(cle(c)) ? 'fonte' : ombre.has(cle(c)) ? 'ombre' : null, pt = t.map(j => `${uv[j * 2]} ${uv[j * 2 + 1]}`);
      if (q) { nb[q]++; pt.forEach(k => points[q].add(k)); } else if (pale.has(cle(c))) points.pierre[pt[0]] = (points.pierre[pt[0]] ?? 0) + 1;
    }
    const pierre = Object.entries(points.pierre).sort((a, b) => b[1] - a[1])[0][0];
    expect(points.pierre[pierre]).toBeGreaterThan(20);
    expect(nb.fonte).toBeGreaterThan(20); expect(nb.ombre).toBeGreaterThan(60);
    // B1070 : la fonte a ses verts, fût, arêtes et chapeau ; aucun n'est une teinte de pierre
    expect(points.ombre.size).toBe(1); expect(Object.keys(points.pierre).filter(k => points.fonte.has(k))).toEqual([]); expect(points.ombre.has(pierre)).toBe(false);
  });
  it('passage de l\'Horloge vu porte fermée : murs, voûte et façade du fond portent l\'image cuite depuis la cour Carrée (B1056 : pierre pâle et plafond noir)', () => {
    // les bandes de `CUIT` (tools/lieux/commun/atlas_louvre.py) dans l'image du palais, 2 048 par 1 280
    const T = paquet.tex.find(t => t.nom === 'palais'); expect([T.l, T.h]).toEqual([2048, 1280]);
    const P = Object.fromEntries(Object.entries({ passage: [1412, 956, 632, 216], voute: [1412, 1184, 632, 64], cour: [1464, 516, 296, 164] }).map(([n, b]) => [n, ['louvre-horloge', 'louvre-horloge-dos'].flatMap(m => dansBande(m, b, 2048, 1280).map(t => [m, t]))]));
    const h = n => P[n].flatMap(([m, t]) => t.map(j => paquet.mailles.find(q => q.nom === m).att.position.a[j * 3 + 1])), haut = n => Math.max(...h(n)), bas = n => Math.min(...h(n));
    for (const n of ['passage', 'voute', 'cour']) expect(P[n].length, n).toBeGreaterThan(1);
    expect(bas('passage')).toBeLessThan(0.5); expect(haut('voute')).toBeGreaterThan(haut('passage')); expect(bas('voute')).toBeCloseTo(haut('passage'), 0);
  });
  it('dôme de l\'Horloge à la cote de `carree`, seul dans ses maillages', async () => {
    const h = n => Math.max(...sommets(n).map(p => p[2]));
    // T505 : la crête du vrai pavillon, lue dans le paquet de `carree` : il ne change pas de forme quand la cour s'ouvre
    const vrai = (await charger('carree')).paquet.mailles.find(m => m.nom === 'carree-ouest-dos').att.position.a, crete = Math.max(...vrai.filter((_, i) => i % 3 === 1));
    expect(crete).toBeGreaterThan(43); expect(Math.abs(Math.max(h('louvre-horloge'), h('louvre-horloge-dos')) - crete)).toBeLessThan(0.05);
    // rien au-dessus du faîte du fronton de ce pavillon dans les murs, qui restent quand `carree` est dessiné
    for (const n of ['louvre-mur-cour', 'louvre-mur-dos-cour']) expect(Math.max(...sommets(n).filter(p => p[0] > 125).map(p => p[2])), n).toBeLessThan(35.5);
  });
  it('verre et bassins arrêtent, et ce sont leurs solides qui arrêtent', () => {
    const points = [[0, 0], [12, 12], [0, 45.6], [25, 30], [25, -30], [-20.2, 30], [-20.2, -30], [0, 25], [0, -25], [27, 0]];
    for (const [u, v] of points) expect(atteint(k.g, u, v), `${u}, ${v}`).toBe(false);
    const sans = marcher(k.G, k.cat, k.monde.sim, k.monde.statics.filter(s => { const x = s.x - 1189.2, y = s.y - 23.4; return Math.hypot(x, y) > 52; }));
    for (const [u, v] of points) expect(atteint(sans, u, v), `sans solides : ${u}, ${v}`).toBe(true);
  });
  it('on va de la porte au passage de l\'Horloge, et au fond des guichets', () => {
    for (const [u, v] of [[-60, 0], [90, 0], [128, 1.1], [-137.7, -139], [-109.1, 143]]) expect(atteint(k.g, u, v), `${u}, ${v}`).toBe(true);
    // la barrière de l'Horloge est à la porte même de `carree`
    const c = ZONES.find(z => z.nom === 'carree'), V = sommets('porte-carree'), m = [0, 1].map(i => (Math.min(...V.map(p => p[i])) + Math.max(...V.map(p => p[i]))) / 2), [x, y] = jeu(...m);
    expect(Math.hypot(x - c.x, y - c.y)).toBeLessThan(0.6);
    // au-delà des barrières
    for (const [u, v] of [[133, 1.2], [-137.7, -146], [-109.1, 150]]) expect(atteint(k.g, u, v), `${u}, ${v}`).toBe(false);
  });
  it('hommes illustres : posés sur les dés de la terrasse, tournés vers la cour ; le cavalier sur son socle', () => {
    const lots = paquet.inst.filter(l => l.nom.startsWith('i-homme-')), S = [];
    // une pose : x, hauteur, -y, tour, échelle
    for (const l of lots) for (let i = 0; i < l.poses.length; i += 5) { const x = l.poses[i] - 1189.2, y = -l.poses[i + 2] - 23.4; S.push([x * Math.cos(A) + y * Math.sin(A), y * Math.cos(A) - x * Math.sin(A), l.poses[i + 1], l.poses[i + 3] - A]); }
    expect(lots.length).toBe(5); expect(S.length).toBe(76);
    // l'image des dés : un dessus de mur à 9,05 m juste sous chaque statue
    const dessus = ['louvre-mur-place', 'louvre-mur-cour', 'louvre-mur-dos-cour', 'louvre-mur-dos-place', 'louvre-mur-ombre'].flatMap(sommets).filter(p => Math.abs(p[2] - 9.05) < 0.02);
    for (const [u, v, z] of S) { expect(z).toBeCloseTo(9.05, 2); expect(dessus.filter(p => Math.hypot(p[0] - u, p[1] - v) < 0.75).length, `dé sous ${u.toFixed(1)}, ${v.toFixed(1)}`).toBeGreaterThanOrEqual(4); }
    for (let i = 0; i < S.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(S[i][0] - S[j][0], S[i][1] - S[j][1])).toBeGreaterThan(2);
    // regard vers la cour, à 20 degrés près
    const nord = S.filter(p => Math.abs(p[1] - 63.3) < 0.6), sud = S.filter(p => Math.abs(p[1] + 64.3) < 0.6);
    expect(nord.length).toBeGreaterThan(15); expect(sud.length).toBeGreaterThan(15);
    for (const p of nord) expect(Math.sin(p[3])).toBeLessThan(-0.9);
    for (const p of sud) expect(Math.sin(p[3])).toBeGreaterThan(0.9);
    const c = paquet.inst.find(l => l.nom === 'i-cavalier').poses, haut = Math.max(...['louvre-mur-place', 'louvre-mur-cour', 'louvre-mur-dos-cour', 'louvre-mur-dos-place'].flatMap(sommets).filter(p => Math.hypot(p[0] + 62.5, p[1] + 16.8) < 2.5).map(p => p[2]));
    expect(Math.abs(c[1] - haut)).toBeLessThan(0.02);
  });
  it('la file et les visiteurs sont debout hors des solides, dans toute la profondeur', () => {
    const g = paquet.vie.gens.map(([x, y]) => { const a = x - 1189.2, b = y - 23.4; return [a * Math.cos(A) + b * Math.sin(A), b * Math.cos(A) - a * Math.sin(A)]; });
    expect(g.filter(([u, v]) => u > -39 && u < -21 && Math.abs(v - 2.2) < 0.8).length).toBe(16);
    for (const [u, v] of g) expect(atteint(k.g, u, v), `${u.toFixed(1)}, ${v.toFixed(1)}`).toBe(true);
    expect(g.some(p => p[0] < -100) && g.some(p => p[0] > 95)).toBe(true);
  });
  it('T505 : hommes illustres et cavalier dans le matériau lisse, le lointain à 160 triangles au moins', () => {
    const lots = paquet.inst.filter(l => l.nom.startsWith('i-homme-') || l.nom === 'i-cavalier'); expect(lots.length).toBe(6);
    // `vcFlat` rend chaque triangle plat : les statues s'y lisaient en papier froissé
    for (const l of lots) { expect(l.mat, l.nom).toBe('z-statue'); expect(l.niveaux.length).toBe(1); expect(l.niveaux[0][0]).toBe(''); }
    // T504 : le niveau léger des 76 statues et du cavalier est une seule copie, sous les figures fines
    const loin = paquet.inst.filter(l => l.mat === 'z-statue-loin'), m = paquet.mailles.find(q => q.nom === 'statues-loin'); expect(loin.length).toBe(1); expect(m.idx.length / 3 / 77).toBeGreaterThan(160);
    const [, , , , e] = loin[0].poses, P = m.att.position.a, bas = new Set(); expect(loin[0].poses.slice(0, 4).every((v, i) => i === 3 || Math.abs(v - [1189.2, 0, -23.4][i]) < 0.01)).toBe(true);
    for (let i = 1; i < P.length; i += 3) { expect(P[i]).toBeLessThan(3); if (Math.abs(P[i] * e - 9.05) < 0.4) bas.add(i); } expect(bas.size).toBeGreaterThan(76);
    expect(paquet.mats.find(q => q.nom === 'z-statue-loin').base).toBe('bois-arbre');
    expect(paquet.mats.find(m => m.nom === 'z-statue').base).toBe('bois-arbre');
  });
  it('T505 : aucun mur éclairé par le renvoi de la cour ne fait face au soleil (guichets)', () => {
    // le renvoi vaut 2,75 fois l'ombre : un mur de cette sorte tourné vers le soleil est surexposé
    const SOLEIL = { x: -0.7930, y: 0.5070, z: 0.3362 };                            // `VERS_SOLEIL`, tools/map/zones_outils.py, repère du rendu
    let n = 0;
    for (const m of paquet.mailles.filter(m => m.nom.startsWith('louvre-mur-dos'))) {
      const a = m.att.normal.a, e = Math.max(...a.slice(0, 3000).map(Math.abs)); for (let i = 0; i < a.length; i += 3) { n++; const d = (a[i] * SOLEIL.x + a[i + 1] * SOLEIL.y + a[i + 2] * SOLEIL.z) / e; if (d > 0.03) throw new Error(`${m.nom} ${i / 3} : ${d.toFixed(2)}`); }
    }
    expect(n).toBeGreaterThan(3000);
  });
  it('T505 : la galerie du sud est continue de l\'aile de Flore (`carrousel`, x = 1000) aux guichets', () => {
    const p = ['louvre-mur-place', 'louvre-mur-dos-place', 'louvre-mur-ombre'].flatMap(sommets).filter(q => q[1] < -108 && q[1] > -131 && q[2] > 15 && q[2] < 21);
    // une colonne de sommets tous les 6 m au plus, de l'aile de Flore au mur des guichets
    const u = [...new Set(p.map(q => Math.round(q[0] * 2) / 2))].filter(v => v > -202.5 && v < -170).sort((a, b) => a - b);
    expect(u[0]).toBeLessThan(-197); for (let i = 1; i < u.length; i++) expect(u[i] - u[i - 1], `${u[i - 1]}`).toBeLessThan(6);
  });
  it('T593 : les deux angles de l\'est de la cour sont fermés, du pavé au comble', () => {
    // les triangles du palais autour des deux angles, dans le repère du palais
    const T = [];
    for (const n of ['louvre-mur-cour', 'louvre-mur-dos-cour', 'louvre-mur-ombre']) {
      const S = sommets(n), I = paquet.mailles.find(q => q.nom === n).idx;
      for (let i = 0, nb = I ? I.length : S.length; i < nb; i += 3) { const t = [0, 1, 2].map(j => S[I ? I[i + j] : i + j]); if (t.some(p => p[0] > 118 && Math.abs(p[1]) > 55)) T.push(t); }
    }
    const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    /** Distance du premier triangle touché par le rayon parti de `o` vers `d` (unitaire), ou Infinity. */
    const touche = (o, d) => {
      let r = Infinity;
      for (const [a, b, c] of T) {
        const e1 = moins(b, a), e2 = moins(c, a), h = vect(d, e2), det = scal(e1, h);
        if (Math.abs(det) < 1e-9) continue;
        const s = moins(o, a), u = scal(s, h) / det, q = vect(s, e1), v = scal(d, q) / det, t = scal(e2, q) / det;
        if (u >= 0 && v >= 0 && u + v <= 1 && t > 0.01 && t < r) r = t;
      }
      return r;
    };
    // chaque angle : les bouts des étages reculés des deux ailes, tels qu'ils étaient (un trou de 7 m en diagonale), et la fente de 0,6 m au sol
    const ANGLES = [{ nom: 'nord', a: [125.2, 68.3], b: [130.23, 63.02], fente: [125.22, 63.0], oeil: [112, 30], bas: [118, 57] }, { nom: 'sud', a: [131.4, -69.3], b: [136.36, -63.41], fente: [131.38, -64.0], oeil: [116, -30], bas: [122, -58] }];
    const ouverts = [], masques = [];
    let rayons = 0;
    for (const { nom, a, b, fente, oeil, bas } of ANGLES) {
      const vise = (o, c, quoi) => {
        const d = moins(c, o), l = Math.hypot(...d), t = touche(o, d.map(v => v / l)); rayons++;
        // le mur neuf est au fond du carré de 5 m : à 9 m au plus derrière le trou ; rien devant, sinon le rayon ne prouverait rien
        if (!(t < l + 9)) ouverts.push(`${nom}, ${quoi}`);
        if (!(t > l - 0.7)) masques.push(`${nom}, ${quoi}`);
      };
      for (const k of [0.15, 0.3, 0.5, 0.7, 0.85]) for (const z of [12, 15, 18]) vise([...oeil, 1.7], [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z], `étages à ${k} de la diagonale, ${z} m`);
      for (const z of [1, 4, 7]) vise([...bas, 1.7], [...fente, z], `pilier d'angle à ${z} m`);
    }
    expect(rayons).toBe(36); expect(masques, 'rayons arrêtés avant l\'angle').toEqual([]); expect(ouverts, 'rayons qui traversent l\'angle').toEqual([]);
  });
});
