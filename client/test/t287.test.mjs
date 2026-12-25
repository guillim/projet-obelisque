// T287 (docs/domaines/zones.md) : le tour du jardin des Tuileries, par script. Deux règles, lues dans le paquet tel qu'il est servi :
// (A) partout où un marcheur est arrêté (solide ou bord de l'aire), quelque chose est dessiné à moins de 1,2 m : pas de mur invisible ;
// (B) rien de ce qui est dessiné à hauteur de corps (1 m) ou de genou (0,5 m) ne passe là où le centre d'un marcheur peut se tenir.
// Les points de la revue 4 ((149,6 ; ±90,2), (175,6 ; 90,2)) sont à l'intérieur des terrasses : on n'y arrive pas à pied, le mur en biais
// du relevé arrête avant, et il est dessiné. La revue y avait posé le marcheur par le crochet de test.
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { nomPaquet, ZONES } from '@shared/zones';
import { fermerZone, GRILLE, ouvrirZone, stepClosures } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { deBase64, decompresser, lirePaquet, MODELES_PLACE } from '../src/zones/paquet';

const DT = 1 / 60, CAT = ZONES.find(z => z.nom === 'tuileries'), FICHIER = path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT));
const texte = fs.readFileSync(FICHIER, 'utf8'), paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const pas = s => { for (let i = 0; i < s / DT; i++) stepClosures([], DT); };
const ouvrir = (sim = paquet.sim) => { ouvrirZone(sim, -1); pas(1.5); };
afterEach(() => { fermerZone(CAT.nom, -1); GRILLE.min = 0; pas(2); });

// grille de 0,25 m sur tout le jardin
const PAS = 0.25, X0 = 103, Y0 = -133, L = Math.round((592 - X0) / PAS), H = Math.round((161 - Y0) / PAS);
const cx = i => X0 + (i + 0.5) * PAS, cy = j => Y0 + (j + 0.5) * PAS, iX = x => Math.floor((x - X0) / PAS), iY = y => Math.floor((y - Y0) / PAS);
const borne = (v, n) => Math.max(0, Math.min(n - 1, v));
/** Distance du point au solide (boîte droite ou tournée), 0 dedans. */
function ecart(s, x, y) {
  let dx = x - s.x, dy = y - s.y;
  if (s.ca !== undefined) { const u = dx * s.ca + dy * s.sa; dy = -dx * s.sa + dy * s.ca; dx = u; }
  return Math.hypot(Math.max(Math.abs(dx) - s.hw, 0), Math.max(Math.abs(dy) - s.hh, 0));
}
/** Cases que le centre d'un marcheur peut occuper, de proche en proche depuis le portail (2 = atteinte). Libre : dans l'aire, à un rayon de
 *  marcheur de son bord, et à plus d'un rayon, moins 5 cm, de tout solide (le test est le plus sévère des deux, comme celui de T283). */
function atteint(sim) {
  const g = new Uint8Array(L * H);
  for (const b of sim.aire) for (let j = borne(iY(b.y - b.hh), H); j <= borne(iY(b.y + b.hh), H); j++) for (let i = borne(iX(b.x - b.hw), L); i <= borne(iX(b.x + b.hw), L); i++)
    if (Math.abs(cx(i) - b.x) <= b.hw - WALKER_R && Math.abs(cy(j) - b.y) <= b.hh - WALKER_R) g[j * L + i] = 1;
  for (const s of sim.solides) {
    const r = Math.hypot(s.hw, s.hh) + WALKER_R;
    for (let j = borne(iY(s.y - r), H); j <= borne(iY(s.y + r), H); j++) for (let i = borne(iX(s.x - r), L); i <= borne(iX(s.x + r), L); i++) if (ecart(s, cx(i), cy(j)) < WALKER_R - 0.05) g[j * L + i] = 0;
  }
  const file = [iY(0) * L + iX(108)]; expect(g[file[0]]).toBe(1); g[file[0]] = 2;
  for (let k = 0; k < file.length; k++) { const c = file[k], i = c % L; for (const v of [i > 0 ? c - 1 : -1, i < L - 1 ? c + 1 : -1, c - L, c + L]) if (v >= 0 && v < g.length && g[v] === 1) { g[v] = 2; file.push(v); } }
  return g;
}

/** Points pris tous les 10 cm sur les triangles d'un maillage qui ont une partie entre 0,2 et 2 m du sol : [x, y, hauteur] dans le repère de la
 *  simulation (ou du modèle). `garder(hauteur la plus grande du triangle)` : pour le témoin. */
function points(m, garder = () => true) {
  const P = m.att.position.a, r = [];
  for (let k = 0; k < m.idx.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map(q => { const o = m.idx[k + q] * 3; return [P[o], -P[o + 2], P[o + 1]]; }), zmin = Math.min(a[2], b[2], c[2]), zmax = Math.max(a[2], b[2], c[2]);
    if (zmax < 0.2 || zmin > 2 || !garder(zmax)) continue;
    const n = Math.max(2, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])) / 0.1));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; r.push(a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v, a[2] * w + b[2] * u + c[2] * v); }
  }
  return r;
}
/** Ce que le paquet dessine, case par case : `bas` (au-dessus de 15 cm, sous 2 m), `corps` (entre 0,9 et 1,1 m), `genou` (entre 0,45 et 0,55 m). */
function dessin(garder) {
  const bas = new Uint8Array(L * H), corps = new Uint8Array(L * H), genou = new Uint8Array(L * H);
  const poser = (x, y, z) => { const i = iX(x), j = iY(y); if (i < 0 || j < 0 || i >= L || j >= H) return; const c = j * L + i;
    if (z > 0.15) bas[c] = 1; if (z > 0.9 && z < 1.1) corps[c] = 1; if (z > 0.45 && z < 0.55) genou[c] = 1; };
  for (const m of paquet.mailles) {
    if (m.modele || /-(sol|eau|jet)(-est)?$/.test(m.nom)) continue;
    const p = points(m, /feuillage/.test(m.nom) ? garder : undefined); for (let k = 0; k < p.length; k += 3) poser(p[k], p[k + 1], p[k + 2]);
  }
  const modeles = new Map(paquet.mailles.filter(m => m.modele).map(m => [m.nom, points(m)]));
  for (const lot of paquet.inst) {
    // un arbre de la place (`arbre`) : son tronc, un disque de 25 cm ; ses images lointaines (`arbre-loin`) sont sur les terrasses, hors d'atteinte
    const p = modeles.get(lot.modele) ?? (lot.modele === MODELES_PLACE[0] ? [0, 0, 1, 0.25, 0, 0.5, -0.25, 0, 0.5, 0, 0.25, 1, 0, -0.25, 1] : []);
    for (let q = 0; q < lot.poses.length; q += 5) { const x = lot.poses[q], y = -lot.poses[q + 2], c = Math.cos(lot.poses[q + 3]), s = Math.sin(lot.poses[q + 3]), e = lot.poses[q + 4];
      // point du modèle (x, y de la simulation = -z du rendu) tourné autour de la verticale comme le fait three.js (`rotation.y`)
      for (let k = 0; k < p.length; k += 3) poser(x + (p[k] * c - p[k + 1] * s) * e, y + (p[k] * s + p[k + 1] * c) * e, p[k + 2] * e); }
  }
  return { bas, corps, genou };
}
/** Cases d'arrêt (voisines d'une case atteinte, non atteintes, x ≥ 111 : plus à l'ouest c'est la grille de la place, dessinée par la place)
 *  sans rien de dessiné à moins de `d` m. */
function arretsNus(g, bas, d = 1.2) {
  const k = Math.ceil(d / PAS), pres = new Uint8Array(L * H), r = [];
  for (let c = 0; c < bas.length; c++) if (bas[c]) { const i = c % L, j = (c - i) / L;
    for (let b = Math.max(0, j - k); b <= Math.min(H - 1, j + k); b++) for (let a = Math.max(0, i - k); a <= Math.min(L - 1, i + k); a++) if (Math.hypot(a - i, b - j) * PAS <= d) pres[b * L + a] = 1; }
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < L - 1; i++) { const c = j * L + i;
    if (g[c] !== 2 && !pres[c] && cx(i) >= 111 && (g[c - 1] === 2 || g[c + 1] === 2 || g[c - L] === 2 || g[c + L] === 2)) r.push([cx(i), cy(j)]); }
  return r;
}
/** Plus grand amas (cases voisines, diagonales comprises) de cases atteintes où passe une face dessinée ; [taille, x, y d'une de ses cases]. */
function amas(g, face) {
  const vu = new Uint8Array(L * H); let pire = [0, 0, 0];
  for (let c = 0; c < vu.length; c++) { if (vu[c] || g[c] !== 2 || !face[c]) continue;
    const file = [c]; vu[c] = 1;
    for (let k = 0; k < file.length; k++) { const i = file[k] % L, j = (file[k] - i) / L;
      for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { const v = b * L + a; if (a >= 0 && b >= 0 && a < L && b < H && !vu[v] && g[v] === 2 && face[v]) { vu[v] = 1; file.push(v); } } }
    if (file.length > pire[0]) pire = [file.length, cx(c % L), cy((c - c % L) / L)]; }
  return pire;
}
const G = atteint(paquet.sim), D = dessin(), ok = (x, y) => G[iY(y) * L + iX(x)] === 2;
// les deux murs en biais du relevé (contour des terrasses du Jeu de Paume et de l'Orangerie, `tools/map/releves.py`)
const BIAIS = [[[142.0, 46.9], [206.5, 90.9]], [[139.3, -45.8], [207.2, -90.6]]];
/** Marche tout droit `s` secondes dans la zone ouverte. */
function marche(x, y, dx, dy, s) { const w = makeWalker(x, y, Math.atan2(dy, dx)); for (let i = 0; i < s * 60; i++) stepWalker(w, dx, dy, DEFAULT_WALKER, [], DT); return w; }

describe('tour du jardin des Tuileries (T287)', () => {
  it('les trois points de la revue 4 sont dans une terrasse, hors d\'atteinte : le mur en biais arrête le marcheur, et il est dessiné', () => {
    for (const [x, y] of [[149.6, 90.2], [175.6, 90.2], [149.6, -90.2]]) {
      expect(paquet.sim.solides.some(s => s.tag === 'zone-terrasse' && ecart(s, x, y) === 0), `${x} ${y} dans un solide`).toBe(true);
      expect(ok(x, y), `${x} ${y} atteint`).toBe(false);
    }
    // le long de chaque biais, tous les 2 m : un pan dessiné à hauteur de corps, la pelouse atteinte 1,5 m devant, rien d'atteint 1,5 m derrière
    for (const [a, b] of BIAIS) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = a[1] > 0 ? [u[1], -u[0]] : [-u[1], u[0]];
      for (let s = 3; s < l - 3; s += 2) { const x = a[0] + u[0] * s, y = a[1] + u[1] * s; let mur = false;
        for (let j = iY(y) - 2; j <= iY(y) + 2; j++) for (let i = iX(x) - 2; i <= iX(x) + 2; i++) if (D.corps[j * L + i]) mur = true;
        expect(mur, `mur dessiné en ${x.toFixed(1)} ${y.toFixed(1)}`).toBe(true);
        expect(ok(x + n[0] * 1.5, y + n[1] * 1.5), `jardin atteint devant ${x.toFixed(1)} ${y.toFixed(1)}`).toBe(true);
        expect(ok(x - n[0] * 1.5, y - n[1] * 1.5), `terrasse atteinte derrière ${x.toFixed(1)} ${y.toFixed(1)}`).toBe(false); } }
    // le vrai marcheur, droit sur chaque biais depuis 2,5 m devant, en trois endroits : il ne passe jamais le pied du mur de plus de 5 cm ;
    // témoin sans les solides des terrasses : il s'enfonce de plus de 5 m
    const sansTer = { ...paquet.sim, solides: paquet.sim.solides.filter(s => s.tag !== 'zone-terrasse') };
    for (const [a, b] of BIAIS) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = a[1] > 0 ? [-u[1], u[0]] : [u[1], -u[0]];
      for (const s of [22, 40, 60]) { const x = a[0] + u[0] * s - n[0] * 2.5, y = a[1] + u[1] * s - n[1] * 2.5, outre = w => (w.x - a[0]) * n[0] + (w.y - a[1]) * n[1];
        expect(ok(x, y), `départ ${x.toFixed(1)} ${y.toFixed(1)}`).toBe(true);
        ouvrir(); const w = marche(x, y, n[0], n[1], 8); expect(outre(w), `arrêt ${x.toFixed(1)} ${y.toFixed(1)}`).toBeLessThan(-WALKER_R + 0.05); expect(outre(w)).toBeGreaterThan(-WALKER_R - 0.3); fermerZone(CAT.nom, -1); pas(2);
        ouvrir(sansTer); expect(outre(marche(x, y, n[0], n[1], 8)), 'témoin').toBeGreaterThan(5); fermerZone(CAT.nom, -1); pas(2); } }
  });

  it('(A) aucun arrêt à plus de 1,2 m de tout dessin ; témoin sans les haies basses : les marges se rouvrent', () => {
    const nus = arretsNus(G, D.bas);
    expect(nus.length, `arrêts sans dessin : ${nus.slice(0, 6).map(p => p.join(' ')).join(' ; ')}`).toBe(0);
    // témoin : le même tour sans ce que le feuillage dessine sous 1,2 m (haies basses, buis au pied des murs, massifs) : 12 666 cases, dont
    // les marges que les buis remplissent. Sur le paquet d'avant, sans les buis, ce test en trouvait 340 : les deux recoins de la grille, le
    // pied et le retour de la terrasse du Jeu de Paume, le couloir
    const sansBas = arretsNus(G, dessin(zmax => zmax > 1.2).bas);
    expect(sansBas.length).toBeGreaterThan(10000);
    for (const [x0, y0, x1, y1] of [[111, 13.5, 116.5, 14.6], [111, -14.6, 115.5, -13.5], [257, 92, 258, 116], [258, 136.8, 270, 137.8]])
      expect(sansBas.some(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1), `marge ${x0} ${y0}`).toBe(true);
  });

  it('(B) aucune face dessinée à hauteur de corps là où un marcheur peut se tenir ; à hauteur de genou, rien de plus gros qu\'un angle de haie', () => {
    const haut = amas(G, D.corps); expect(haut[0], `à hauteur de corps, amas en ${haut[1]} ${haut[2]}`).toBe(0);
    // à hauteur de corps, sur le paquet d'avant : 36 cases (la tablette du comptoir d'un kiosque, les bouts des socles couchés du fer à cheval).
    // À hauteur de genou, mesuré : 2 cases (un angle de massif) ; 80 sans le solide du massif posé sur l'allée au pied est de la terrasse du
    // Jeu de Paume, qu'on traversait
    const pire = amas(G, D.genou); expect(pire[0], `amas en ${pire[1]} ${pire[2]}`).toBeLessThanOrEqual(4);
    // témoin : sans le solide de ce massif, le test le retrouve
    const massif = paquet.sim.solides.filter(s => s.tag === 'zone-massif'); expect(massif.length).toBeGreaterThan(3);
    const t = amas(atteint({ ...paquet.sim, solides: paquet.sim.solides.filter(s => s.tag !== 'zone-massif') }), D.genou);
    expect(t[0]).toBeGreaterThan(60); expect(t[1]).toBeGreaterThan(256); expect(t[1]).toBeLessThan(264); expect(t[2]).toBeGreaterThan(117); expect(t[2]).toBeLessThan(127);
  });
});

// luminance de la face de pierre verticale la plus sombre des pavillons : 0,386 mesuré ; 0,033 avant (les vitres plates, presque noires)
const SEUIL_SOMBRE = 0.2;
// Point 2 : les deux pavillons des terrasses. Emprises du relevé (docs/details-royale-tuileries.md §1.9) ; le dessus des terrasses est à 3,4 m.
const BAT = { jeu: [137.0, 120.5, 220.0, 135.0], orangerie: [132.5, -130.6, 236.0, -115.0] }, H_TER = 3.4, H_MUR = 6.9;
/** Triangles d'un maillage dont le centre est dans l'emprise élargie de `marge` : sommets [x, y, hauteur], uv, couleurs, normale (repère de la simulation). */
function faces(nom, [x0, y0, x1, y1], marge = 2) {
  const m = paquet.mailles.find(q => q.nom === nom), P = m.att.position.a, U = m.att.uv?.a, C = m.att.color.a, N = m.att.normal.a, r = [];
  for (let k = 0; k < m.idx.length; k += 3) {
    const i = [m.idx[k], m.idx[k + 1], m.idx[k + 2]], p = i.map(q => [P[q * 3], -P[q * 3 + 2], P[q * 3 + 1]]), cx = (p[0][0] + p[1][0] + p[2][0]) / 3, cy = (p[0][1] + p[1][1] + p[2][1]) / 3;
    if (cx > x0 - marge && cx < x1 + marge && cy > y0 - marge && cy < y1 + marge) r.push({ p, uv: U ? i.map(q => [U[q * 2], U[q * 2 + 1]]) : [], c: i.map(q => [C[q * 3], C[q * 3 + 1], C[q * 3 + 2]]), n: [N[i[0] * 3], -N[i[0] * 3 + 2], N[i[0] * 3 + 1]] });
  }
  return r;
}
// la bande `pavillon` de l'atlas : rangs 1024 à 1408 sur 1536 (v de 0,6676 à 0,917 ; les feuilles s'arrêtent à 0,6663), cinq tuiles en colonnes (zones_tuileries_feuil.py, `PAV`)
const tuile = f => { const u = (f.uv[0][0] + f.uv[1][0] + f.uv[2][0]) / 3, v = (f.uv[0][1] + f.uv[1][1] + f.uv[2][1]) / 3;
  return v < 0.667 || v > 0.92 ? '' : u < 0.25 ? 'travee' : u < 0.5 ? 'vitre' : u < 0.75 ? 'arche' : u < 0.9375 ? 'verriere' : 'pierre'; };

describe('pavillons des terrasses (T287)', () => {
  for (const [nom, e] of Object.entries(BAT)) it(`${nom} : baies découpées avec leur fond en retrait, assis sur la terrasse, corniche débordante, plus de vitre noire`, () => {
    const F = faces('tuileries-feuillage', e).map(f => ({ ...f, t: tuile(f) })), de = t => F.filter(f => f.t === t), [x0, y0, x1, y1] = e;
    // une travée tous les 4,6 m environ sur chaque long côté, deux triangles chacune, dans le plan du mur, du dessus de la terrasse à la corniche
    const nb = Math.round((x1 - x0 - 1.2) / 4.6); expect(de('travee').length).toBe(nb * 2 * 2);
    for (const f of de('travee')) for (const p of f.p) { expect(Math.min(Math.abs(p[1] - y0), Math.abs(p[1] - y1))).toBeLessThan(0.02); expect(Math.min(Math.abs(p[2] - H_TER), Math.abs(p[2] - H_TER - H_MUR))).toBeLessThan(0.02); }
    // le fond de chaque baie est un autre pan, 45 cm derrière le mur, tourné comme lui : vitré, sauf le côté jardin de l'Orangerie (arcade aveugle)
    const fonds = F.filter(f => (f.t === 'vitre' || f.t === 'pierre') && f.p.every(p => Math.abs(Math.min(Math.abs(p[1] - y0), Math.abs(p[1] - y1)) - 0.45) < 0.02));
    expect(fonds.length).toBe(nb * 2 * 2); expect(de('vitre').length).toBe(nom === 'jeu' ? nb * 4 : nb * 2);
    for (const f of fonds) { expect(Math.abs(f.n[1])).toBeGreaterThan(0.99); expect(f.n[1] > 0).toBe(f.p[0][1] > (y0 + y1) / 2); }
    // petits côtés : une grande arcade découpée et sa verrière 55 cm derrière, à chaque bout
    expect(de('arche').length).toBe(4); expect(de('verriere').length).toBe(4);
    for (const f of de('verriere')) for (const p of f.p) expect(Math.abs(Math.min(Math.abs(p[0] - x0), Math.abs(p[0] - x1)) - 0.55)).toBeLessThan(0.02);
    // le verre n'est pas noir : sa teinte de sommet reste claire (la tuile peinte, gris-bleu, n'est pas décodée ici : vue sur les captures)
    for (const f of [...de('vitre'), ...de('verriere')]) for (const c of f.c) expect(Math.min(...c)).toBeGreaterThan(0.6);
    // pierre : le dessous de la corniche, à 6,9 m, déborde le mur de 40 cm ; huit colonnes de portique ; aucune face sombre posée à plat
    // sur le mur (les vitres d'avant : 0,2 de luminance ; mesuré ici, la plus sombre : `SEUIL_SOMBRE`)
    const Pi = faces('tuileries-pierre', e, 3), dessous = Pi.filter(f => f.n[2] < -0.9 && f.p.every(p => Math.abs(p[2] - H_TER - H_MUR) < 0.02));
    expect(Math.min(...dessous.flatMap(f => f.p.map(p => p[1])))).toBeCloseTo(y0 - 0.4, 1); expect(Math.max(...dessous.flatMap(f => f.p.map(p => p[1])))).toBeCloseTo(y1 + 0.4, 1);
    const futs = Pi.filter(f => Math.abs(f.n[2]) < 0.2 && f.p.some(p => Math.abs(p[2] - H_TER - 1.2) < 0.02) && f.p.some(p => Math.abs(p[2] - H_TER - 5.9) < 0.02));
    expect(futs.length).toBe(8 * 6 * 2);
    const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; expect(Math.min(...Pi.filter(f => Math.abs(f.n[2]) < 0.2).flatMap(f => f.c.map(lum)))).toBeGreaterThan(SEUIL_SOMBRE);
  });
});

describe('sable des allées (T287, point 3)', () => {
  it('le grain fin domine sur les allées et sous les bosquets : plus la moyenne de deux grains, floue de près', () => {
    // le shader du sol (decor/sol.ts) pèse les quatre grains par le masque, poids au cube puis ramenés à une somme de 1 : R pavés, V dalles,
    // B grain fin, le reste gravier. À B = 128 (avant) grain fin et gravier pesaient 0,5 chacun ; il faut ici au moins 0,9 de grain fin
    const t = paquet.tex.find(q => q.nom === 'sol-m'), lire = (x, y) => { const u = Math.floor((y + 165) / 330 * t.l), v = Math.floor((x - 100) / 533 * t.h), k = (v * t.l + u) * 4; return [...t.data.slice(k, k + 4)].map(q => q / 255); };
    for (const [x, y] of [[160, 3], [200, 0], [400, 0], [330, 70], [280, 100], [300, -122]]) {
      const [r, g, b] = lire(x, y), w = [r, g, b, Math.max(0, 1 - r - g - b)].map(q => q ** 3), fin = w[2] / (w[0] + w[1] + w[2] + w[3]);
      expect(fin, `${x} ${y}`).toBeGreaterThan(0.9); expect(fin, `${x} ${y} : un peu de gravier reste`).toBeLessThan(0.97);
    }
  });
});
