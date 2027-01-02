// T1270 : la saleté des façades (`style.salete`), peinte dans l'atlas et les couleurs des sommets, sur le boulevard Haussmann, autour de l'Opéra et rue La Fayette (T1291),
// sur les boulevards des Capucines et Montmartre, rues Le Peletier et de Maubeuge (T1296, T1310 jusqu'à la gare du Nord),
// rues Tronchet, Vignon et des Mathurins (T1311), rue du Havre et boulevard jusqu'à Saint-Augustin (T1312), rues d'Amsterdam et de la Pépinière (T1340), quai d'Orsay et Notre-Dame (T1342), de la place de Clichy au parc Monceau (T1343) ; les autres lieux suivront.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { empreinte, SALIS } from './lieu/empreintes.mjs';
import { charger } from './lieu/index.mjs';
import { otees, rangee } from './lieu/raccord.mjs';
import { deBase64, decompresser } from '../src/zones/paquet';

const LIEUX = path.resolve(__dirname, '../../tools/lieux');
const Z_PIED = 27.1, HAUT = 1.3, ATLAS = 46;
let sale, opera, propre, atlasPropre, garnier, fayette, suite;
beforeAll(async () => { suite = {}; for (const n of ['capucines', 'montmartre', 'peletier', 'maubeuge1', 'maubeuge2', 'maubeuge3', 'maubeuge4', 'tronchet', 'vignon', 'mathurins', 'havre', 'augustin', 'amsterdam', 'pepiniere']) suite[n] = (await charger(n)).paquet; sale = (await charger('haussmann')).paquet; opera = (await charger('opera')).paquet; propre = (await charger('poissonniere')).paquet; atlasPropre = (await charger('malesherbes')).paquet; garnier = (await charger('garnier')).paquet; fayette = (await charger('fayette')).paquet; 
  for (const n of ['georgev', 'etoile', 'bourbon', 'notredame', 'clichy', 'batignolles', 'villiers', 'monceau']) suite[n] = (await charger(n)).paquet; });

/** Part des sous-faces des saillies dont la couleur change d'un sommet à l'autre (la suie vers le mur). */
function degrades(P) {
  let n = 0, d = 0;
  for (const m of P.mailles) { if (m.modele || !/^vcFlat/.test(m.mat) || /^(loin|repli|voisin|porte)/.test(m.nom) || !m.att.color) continue; const N = m.att.normal.a, C = m.att.color.a, I = m.idx.a ?? m.idx;
    for (let i = 0; i < I.length; i += 3) { const s = [I[i], I[i + 1], I[i + 2]]; if (s.some(v => N[v * 3 + 1] > -0.9)) continue; const c = s.map(v => C[v * 3]); n++; if (Math.min(...c) < 0.85 * Math.max(...c)) d++; } }
  return { n, part: d / n };
}
/** Sommets de mur qui lisent la bande des refends éclaboussés ; l'atlas d'`opera` a 32 rangs de moins dessous (`partage.VIDE`). */
const pieds = P => { const h = P.tex.find(t => t.nom === 'facade').h, b = Z_PIED / ATLAS * 2048 - (h < 2048 ? 32 : 0), c = b + HAUT / ATLAS * 2048;
  return P.mailles.filter(m => /^(haussmann|opera|poissonniere)-murs/.test(m.nom)).reduce((t, m) => { const U = m.att.uv.a; let k = 0; for (let i = 1; i < U.length; i += 2) if (U[i] * h > b && U[i] * h < c) k++; return t + k; }, 0); };

/** Le paquet avec son atlas de façades rendu à 2 048 rangs : `tronchet` et `georgev` (T1396) en ont cédé 288 aux photos de ses boutiques (`simple_pres.bandes`). */
const entiere = (P, B) => { const h = P.tex.find(t => t.nom === 'facade').h; if (!B.length) return P;
  return { ...P, tex: P.tex.map(t => (t.nom === 'facade' ? { ...t, h: 2048 } : t)), mailles: P.mailles.map(m => (m.modele || !/^z-mur(-dos)?$/.test(m.mat) ? m
    : { ...m, att: { ...m.att, uv: { ...m.att.uv, a: m.att.uv.a.map((v, i) => (i % 2 ? rangee(v, h, B) / 2048 : v)) } } })) }; };
/** Pour chaque triangle de mur posé au sol (assise basse) : lit-il la bande éclaboussée ? */
const auSol = (P, noms, B = null) => { if (B) P = entiere(P, B); const h = P.tex.find(t => t.nom === 'facade').h, b = Z_PIED / ATLAS * 2048 - (h < 2048 ? 32 : 0), c = b + HAUT / ATLAS * 2048, r = [];
  for (const m of P.mailles) { if (m.modele || !noms.test(m.nom) || !/^z-mur(-dos)?$/.test(m.mat)) continue; const A = m.att.position.a, U = m.att.uv.a, I = m.idx;
    for (let i = 0; i < I.length; i += 3) { const s = [I[i], I[i + 1], I[i + 2]], hs = s.map(v => A[v * 3 + 1]), haut = Math.max(...hs); if (Math.min(...hs) > 0.05 || haut < 1.15 || haut > 1.35) continue;
      r.push(s.every(v => U[v * 2 + 1] * h > b - 1 && U[v * 2 + 1] * h < c + 1)); } }
  return r; };
/** Les rangs de l'atlas de façades qu'`augustin` ôte de son paquet. */
const VIDE = () => JSON.parse(fs.readFileSync(`${LIEUX}/augustin/fiche.json`, 'utf8')).paquet.style.atlas_vide;
/** Triangles des maillages nommés : sommets au centimètre, triés, et leurs couleurs. */
const teintes = (P, noms, att = 'color') => { const r = [];
  for (const m of P.mailles) { if (m.modele || !m.att[att] || !noms.test(m.nom) || (att === 'uv' && !/^z-mur(-dos)?$/.test(m.mat))) continue; const A = m.att.position.a, C = m.att[att].a, I = m.idx, pas = att === 'uv' ? 2 : 3;
    for (let i = 0; i < I.length; i += 3) { const s = [I[i], I[i + 1], I[i + 2]].map(v => ({ p: [0, 1, 2].map(q => Math.round(A[v * 3 + q] * 100)).join(), c: [...C.subarray(v * pas, v * pas + pas)] })).sort((a, b) => (a.p < b.p ? -1 : 1));
      r.push([s.map(q => q.p).join(' '), s.map(q => q.c)]); } }
  return r; };
/** Les mêmes pour les murs : le point de l'atlas lu par chaque sommet. */
const points = (P, noms) => teintes(P, noms, 'uv');
/** Les triangles de `vue` dessinés aussi dans `vrai` : leur nombre, et la part qui n'y a pas la même couleur. */
const ecartTeinte = (vue, vrai, tolere = 0.05) => { const M = new Map(); for (const [k, c] of vrai) M.has(k) ? M.get(k).push(c) : M.set(k, [c]);
  const communs = vue.filter(([k]) => M.has(k)), autres = communs.filter(([k, c]) => !M.get(k).some(d => d.every((s, i) => s.every((v, j) => Math.abs(v - c[i][j]) < tolere))));
  return { n: communs.length, part: autres.length / communs.length }; };

describe('T1270 : saleté des façades', () => {
  it('option éteinte partout, sauf au boulevard Haussmann et chez ses voisins salis', () => {
    const oui = fs.readdirSync(LIEUX).filter(n => fs.existsSync(`${LIEUX}/${n}/fiche.json`) && JSON.parse(fs.readFileSync(`${LIEUX}/${n}/fiche.json`, 'utf8')).paquet?.style?.salete);
    expect(oui).toEqual(['amsterdam', 'augustin', 'batignolles', 'bourbon', 'capucines', 'clichy', 'etoile', 'fayette', 'garnier', 'georgev', 'haussmann', 'havre', 'mathurins', 'maubeuge1', 'maubeuge2', 'maubeuge3', 'maubeuge4', 'monceau', 'montmartre', 'notredame', 'opera', 'peletier', 'pepiniere', 'tronchet', 'vignon', 'villiers']);
  });
  it('les dessous de balcon et de bandeau noircissent vers le mur, le pied du mur est éclaboussé ; pas dans un lieu propre (`poissonniere`)', () => {
    const [a, o, b] = [sale, opera, propre].map(degrades); for (const q of [a, o, b]) expect(q.n).toBeGreaterThan(200);
    // mesuré : 35 % des sous-faces au boulevard, 18 % à l'Opéra (les autres sont des boutiques et des auvents), 0 dans `poissonniere`
    expect(a.part).toBeGreaterThan(0.25); expect(o.part).toBeGreaterThan(0.12); expect(b.part).toBeLessThan(0.05);
    // 319 et 159 sommets
    expect(pieds(sale)).toBeGreaterThan(200); expect(pieds(opera)).toBeGreaterThan(100); expect(pieds(propre)).toBe(0);
  });
  // sans Pillow (GitHub ne l'a pas) : les octets de l'atlas. Celui de `malesherbes`, resté propre (T1340 : `pepiniere` ne l'est plus ; T1341 : ni `etoile`, qui avait la même image), est l'image dont il est tiré ; le masque (vitres, métal) est le même. Les pixels : `lieu-raccord-avant.test.mjs`
  it('l’atlas du boulevard est celui de `malesherbes`, sali : même taille, même masque, autre image ; `pepiniere` a celui du boulevard', () => {
    const tex = (p, n) => p.tex.find(q => q.nom === n), sha = q => createHash('sha1').update(q.data).digest('hex');
    for (const n of ['l', 'h']) expect(tex(sale, 'facade')[n]).toBe(tex(atlasPropre, 'facade')[n]);
    expect(sha(tex(sale, 'facade-m'))).toBe(sha(tex(atlasPropre, 'facade-m'))); expect(sha(tex(suite.pepiniere, 'facade'))).toBe(sha(tex(sale, 'facade'))); expect(sha(tex(sale, 'facade'))).not.toBe(sha(tex(atlasPropre, 'facade')));
  });
  // T1291 (B1682) : la liste des images salies relues à l'œil, pas celle des propres : une image propre de plus, ou repeinte, est refusée tant qu'on ne l'a pas regardée
  it('chaque atlas de façade d’un lieu sali est une image salie connue', () => {
    const lu = Object.entries({ haussmann: sale, opera, garnier, fayette, ...suite }).map(([n, p]) => [n, Object.fromEntries(p.tex.filter(q => /^(facade|magasins)$/.test(q.nom)).map(q => [q.nom, empreinte(q)]))]);
    expect(Object.fromEntries(lu)).toEqual(SALIS);
  });
  it('porte de `garnier` : ses murs, et ceux d’`opera` vus de chez lui, lisent au sol le pied éclaboussé, comme `opera` (témoin : `poissonniere`, aucun)', () => {
    const part = (P, f) => { const l = auSol(P, f); return [l.length, l.filter(Boolean).length / Math.max(1, l.length)]; };
    // mesuré : 266 triangles à 94 % et 12 à 100 % ; 0 % avec `garnier` v11. `opera` : 57 %, les trumeaux de ses boutiques gardent des refends propres (B1683)
    for (const [nom, P, f, min, q] of [['garnier', garnier, /^garnier-murs/, 150, 0.9], ['opera vu de garnier', garnier, /^repli-mur/, 8, 0.9], ['opera', opera, /^opera-murs/, 80, 0.5]]) { const [n, p] = part(P, f); expect(n, nom).toBeGreaterThan(min); expect(p, nom).toBeGreaterThan(q); }
    const [n, p] = part(propre, /^poissonniere-murs/); expect(n).toBeGreaterThan(20); expect(p).toBe(0);
    // les sous-faces des saillies noircissent vers le mur
    expect(degrades(garnier).part).toBeGreaterThan(0.12);
  });
  it('porte de `fayette` : les façades d’`opera` vues de la rue La Fayette ont les couleurs d’`opera` ; les siennes sont salies aussi', () => {
    // mesuré : 1 225 triangles communs, 18 % d'une autre couleur avec `fayette` v20, 0 avec v21
    const e = ecartTeinte(teintes(fayette, /^repli-volumes$/), teintes(opera, /^opera-volumes$/)); expect(e.n).toBeGreaterThan(800); expect(e.part).toBeLessThan(0.01);
    expect(degrades(fayette).part).toBeGreaterThan(0.12); const l = auSol(fayette, /^fayette-murs/); expect(l.length).toBeGreaterThan(20); expect(l.filter(Boolean).length / l.length).toBeGreaterThan(0.9);
  });
  // mesuré : 280 triangles sur 284, 163 sur 197 (le reste : piles d'un monument, B1683), 740 et 790, tous ; sous-faces 29, 27, 53 et 51 %. Avant T1296 : 0 triangle, au plus 6 %
  it('T1296 : `capucines`, `montmartre`, `peletier` et `maubeuge1` ont le pied de mur éclaboussé et le dessous des saillies noirci ; `poissonniere`, propre, non', () => {
    for (const n of ['capucines', 'montmartre', 'peletier', 'maubeuge1']) { const l = auSol(suite[n], new RegExp(`^${n}-murs`)), d = degrades(suite[n]);
      expect(l.length, n).toBeGreaterThan(150); expect(l.filter(Boolean).length / l.length, n).toBeGreaterThan(n === 'montmartre' ? 0.8 : 0.95); expect(d.n, n).toBeGreaterThan(100); expect(d.part, n).toBeGreaterThan(0.2); }
    const l = auSol(propre, /^poissonniere-murs/); expect(l.length).toBeGreaterThan(20); expect(l.filter(Boolean).length).toBe(0); expect(degrades(propre).part).toBeLessThan(0.05);
  });
  // mesuré : 748, 982 et 374 triangles, tous ; sous-faces 54, 46 et 16 % (`maubeuge4` : 97 % de celles de la pierre ; la gare du Nord et les immeubles récents n'ont pas cette matière et restent propres). Avant T1310 : 0 triangle
  it('T1310 : `maubeuge2`, `maubeuge3` et `maubeuge4` aussi, jusqu’à la gare du Nord', () => {
    for (const n of ['maubeuge2', 'maubeuge3', 'maubeuge4']) { const l = auSol(suite[n], new RegExp(`^${n}-murs`)), d = degrades(suite[n]);
      expect(l.length, n).toBeGreaterThan(300); expect(l.filter(Boolean).length / l.length, n).toBeGreaterThan(0.95); expect(d.n, n).toBeGreaterThan(100); expect(d.part, n).toBeGreaterThan(n === 'maubeuge4' ? 0.13 : 0.35); }
  });
  // `pied_nu` : sans lui, un triangle au sol sur trois restait net rue des Mathurins (le mur entre et sous les vitrines)
  it('T1311 : `tronchet`, `vignon` et `mathurins` aussi, jusqu’au mur entre les vitrines', () => {
    for (const [n, au] of [['tronchet', 200], ['vignon', 700], ['mathurins', 400]]) { const l = auSol(suite[n], new RegExp(`^${n}-murs`), otees(n)), d = degrades(suite[n]);
      expect(l.length, n).toBeGreaterThan(au); expect(l.filter(Boolean).length / l.length, n).toBeGreaterThan(0.99); expect(d.n, n).toBeGreaterThan(1000); expect(d.part, n).toBeGreaterThan(0.45); }
  });
  // mesuré : 168 et 22 triangles au sol, tous (`augustin` a presque partout un front à plat, peint d'un seul tenant) ; sous-faces 34 et 8 %, le reste est du mobilier, des boutiques et des moulures simples
  it('T1312 : `havre` et `augustin` aussi ; les rangs de l’atlas ôtés par `augustin` (`atlas_vide`) ne mordent pas sur le pied', () => {
    const [a, b] = VIDE(); expect(b <= Z_PIED / ATLAS * 2048 || a >= (Z_PIED + HAUT) / ATLAS * 2048, `${a} à ${b}`).toBe(true);
    for (const [n, B, au, part] of [['havre', [], 120, 0.25], ['augustin', [[a, b]], 15, 0.05]]) { const l = auSol(suite[n], new RegExp(`^${n}-murs`), B), d = degrades(suite[n]);
      expect(l.length, n).toBeGreaterThan(au); expect(l.every(Boolean), n).toBe(true); expect(d.n, n).toBeGreaterThan(1000); expect(d.part, n).toBeGreaterThan(part); }
  });
  it('T1340 : `amsterdam` et `pepiniere` aussi, pied du mur entre les vitrines compris', () => {
    // mesuré : 226 et 396 triangles au sol ; sous-faces 64 et 58 %
    for (const [n, au, part] of [['amsterdam', 200, 0.55], ['pepiniere', 350, 0.5]]) { const l = auSol(suite[n], new RegExp(`^${n}-murs`)), d = degrades(suite[n]);
      expect(l.length, n).toBeGreaterThan(au); expect(l.every(Boolean), n).toBe(true); expect(d.n, n).toBeGreaterThan(1000); expect(d.part, n).toBeGreaterThan(part); }
  });
  it('T1343 : `clichy`, `batignolles`, `villiers` et `monceau` aussi, pied du mur entre les vitrines compris', () => {
    // mesuré : 432, 257, 162 et 686 triangles au sol (744 avant T1297 : le bout du boulevard est passé à `courcelles`) ; sous-faces 27, 33, 15 et 33 %
    for (const [n, au, part] of [['clichy', 400, 0.25], ['batignolles', 240, 0.3], ['villiers', 150, 0.14], ['monceau', 640, 0.3]]) { const l = auSol(suite[n], new RegExp(`^${n}-murs`)), d = degrades(suite[n]);
      expect(l.length, n).toBeGreaterThan(au); expect(l.every(Boolean), n).toBe(true); expect(d.n, n).toBeGreaterThan(1000); expect(d.part, n).toBeGreaterThan(part); }
  });
  it('T1343 : de la rue d’Amsterdam au parc Monceau, un immeuble dessiné des deux côtés d’une porte a la même teinte et lit le même point de l’atlas', () => {
    // mesuré : 254 à 1 056 triangles de même couleur, 167 à 772 au même point, aucun écart. L'atlas de `clichy`, repris déjà sali d'`amsterdam`, était sali une seconde fois pour le comparer à celui de `batignolles` : 109 triangles sur 604 y perdaient leurs fenêtres, aplatis en un seul point (`voisin._atlas_ici`)
    for (const [p, e] of [['amsterdam', 'clichy'], ['clichy', 'batignolles'], ['batignolles', 'villiers'], ['villiers', 'monceau']]) {
      const vrai = /^(?!loin|repli|voisin|porte)/;
      for (const [vue, re, de] of [[e, /^repli/, p], [p, new RegExp(`^loin-${e}-`), e]]) {
        const c = ecartTeinte(teintes(suite[vue], re), teintes(suite[de], vrai)), u = ecartTeinte(teintes(suite[vue], re, 'uv'), teintes(suite[de], vrai, 'uv'), 0.001);
        expect(c.n, `${de} vu de ${vue}`).toBeGreaterThan(240); expect(c.part, `${de} vu de ${vue}`).toBe(0);
        expect(u.n, `${de} vu de ${vue}`).toBeGreaterThan(160); expect(Math.round(u.n * u.part), `${de} vu de ${vue}`).toBe(0); }
    }
  });
  // mesuré : 209 et 100 triangles au sol, tous ; sous-faces 67 % à l'est de x = 75 m (les maisons) et 0 sur 177 à l'ouest (palais, pont), 44 % à `notredame`. Propres : 0
  it('T1342 : `bourbon` et `notredame` aussi, pour leurs maisons ordinaires ; rien ne noircit du côté du palais Bourbon', () => {
    const cote = (P, garde) => ({ ...P, mailles: P.mailles.map(m => (m.modele ? m : { ...m, idx: Array.from(m.idx).filter((_, i, I) => garde(m.att.position.a[I[i - i % 3] * 3])) })) });
    for (const [n, au] of [['bourbon', 150], ['notredame', 70]]) { const l = auSol(suite[n], new RegExp(`^${n}-murs`)); expect(l.length, n).toBeGreaterThan(au); expect(l.every(Boolean), n).toBe(true); }
    const [palais, maisons, nord] = [cote(suite.bourbon, x => x < 75), cote(suite.bourbon, x => x >= 75), suite.notredame].map(degrades);
    expect(palais.n).toBeGreaterThan(100); expect(palais.part).toBe(0); expect(maisons.n).toBeGreaterThan(200); expect(maisons.part).toBeGreaterThan(0.5); expect(nord.n).toBeGreaterThan(500); expect(nord.part).toBeGreaterThan(0.35);
  });
  // l'annexe portait l'atlas d'`augustin`, coupé (`atlas_vide`), avec des murs qui visaient l'atlas entier : chacun montrait un autre étage. Elle lit maintenant celui d'ici, le même dessin
  it('T1340 : les murs d’`augustin` vus de la rue de la Pépinière sont les siens, au même rang de l’atlas ; l’annexe n’en porte pas un second', async () => {
    const d = path.resolve(__dirname, '../public/zones'), t = fs.readFileSync(path.join(d, fs.readdirSync(d).find(f => /^pepiniere-augustin-v\d+\.txt$/.test(f))), 'utf8');
    const b = Buffer.from(await decompresser(deBase64(t))), doc = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)).toString('utf8')); expect(doc.tex.map(q => q.nom)).not.toContain('facade');
    const u = ecartTeinte(points(suite.pepiniere, /^loin-augustin-/), points(entiere(suite.augustin, [VIDE()]), /^(?!loin|repli|voisin|porte)/), 0.001); expect(u.n).toBeGreaterThan(200); expect(u.part).toBeLessThan(0.01);
  });
  // avant : 15 % des saillies du boulevard copiées dans les deux lieux avaient une autre couleur, et 1 à 2 % de leurs murs lisaient un pied propre
  it('T1312 : le boulevard copié dans `havre` et `augustin` a les murs et les saillies du vrai', () => {
    const P = { havre: suite.havre, augustin: entiere(suite.augustin, [VIDE()]) }, vrai = /^(?!loin|repli|voisin|porte)/;
    for (const [e, saillies, murs] of [['havre', 400, 280], ['augustin', 1300, 500]]) for (const [att, au, tolere] of [['color', saillies, 0.05], ['uv', murs, 0.001]]) { const c = ecartTeinte(teintes(P[e], /^(repli|voisin)/, att), teintes(sale, vrai, att), tolere);
      expect(c.n, `${e}, ${att}`).toBeGreaterThan(au); expect(c.part, `${e}, ${att}`).toBe(0); }
  });
  // `amsterdam`, propre jusqu'à T1340, est vue de `havre` dans l'atlas sali d'ici : ses pans unis ne se choisissent pas dans la bande éclaboussée (18 triangles y tombaient, `voisin._atlas_ici`)
  it('T1312 : `havre` ne montre pas la pierre éclaboussée en haut des murs d’`amsterdam` ; l’annexe de `pepiniere` ne porte pas un second atlas', async () => {
    const H = suite.havre, b = Z_PIED / ATLAS, c = b + HAUT / ATLAS; let n = 0, dedans = 0;
    for (const m of H.mailles) { if (!/^loin-amsterdam/.test(m.nom) || !/^z-mur/.test(m.mat)) continue; const U = m.att.uv.a, A = m.att.position.a; for (let i = 0; i < U.length; i += 2) { n++; if (U[i + 1] > b && U[i + 1] < c && A[i / 2 * 3 + 1] > 1.4) dedans++; } }
    expect(n).toBeGreaterThan(300); expect(dedans).toBe(0);
    const v = JSON.parse(fs.readFileSync(`${LIEUX}/havre/fiche.json`, 'utf8')); expect(v.paquet.style.pied_nu).toBe(true);
    for (const f of fs.readdirSync(path.resolve(__dirname, '../public/zones')).filter(q => /^havre-pepiniere-v/.test(q))) expect(fs.statSync(path.resolve(__dirname, '../public/zones', f)).size, f).toBeLessThan(150000);
  });
  // le rebâti d'`augustin` ôtait 8 potelets et un feu trop près d'un arbre ou d'un réverbère (`degage`, T710) : `passages_tenus` les décale
  it('T1312 : les passages du boulevard à `augustin` gardent leurs feux et leurs potelets, à moins de 1 m', () => {
    const S = suite.augustin.sim.solides, pres = (tag, x, y) => Math.min(...S.filter(s => s.tag === tag).map(s => Math.hypot(s.x - x, s.y - y)));
    for (const [tag, x, y] of [['feu', -224.85, 955.55], ['potelet', -226.56, 955.37], ['potelet', -230.53, 970.73], ['potelet', -232.85, 970.13], ['potelet', -246.08, 951.33], ['potelet', -180.04, 983.8], ['potelet', -318.03, 949.72], ['potelet', -549.62, 905.01], ['potelet', -576.96, 962.54]]) expect(pres(`zone-${tag}`, x, y), `${tag} ${x} ; ${y}`).toBeLessThan(1);
    expect([S.filter(s => s.tag === 'zone-feu').length, S.filter(s => s.tag === 'zone-potelet').length]).toEqual([28, 69]);
  });
  // mesuré : 306 des 326 triangles au sol (les 20 autres sont des bouts entre deux vitrines, `Maisons.refends`), 73 % des sous-faces ; à `etoile`, ni rez-de-chaussée à refends ni balcon en relief : seul l'atlas change
  it('T1341 : `georgev` et `etoile` aussi, et la porte entre les deux ; `elysees` reste propre (l’hôtel peint sur la bande du pied)', async () => {
    const G = suite.georgev, E = suite.etoile, Y = (await charger('elysees')).paquet, l = auSol(G, /^georgev-murs/, otees('georgev')), d = degrades(G), vrai = /^(?!loin|repli|voisin|porte)/;
    expect(l.length).toBeGreaterThan(250); expect(l.filter(Boolean).length / l.length).toBeGreaterThan(0.9); expect(d.n).toBeGreaterThan(2000); expect(d.part).toBeGreaterThan(0.6);
    const a = ecartTeinte(teintes(E, /^repli/), teintes(G, vrai)), b = ecartTeinte(teintes(G, /^loin-etoile-/), teintes(E, vrai)); expect([a.n > 1000, b.n > 600]).toEqual([true, true]); expect([a.part, b.part]).toEqual([0, 0]);
    // le lieu propre à côté : aucun pied éclaboussé, et sa copie dans `georgev` a les couleurs du vrai
    const y = auSol(Y, /^elysees-murs/); expect(y.length).toBeGreaterThan(200); expect(y.filter(Boolean).length).toBe(0);
    const c = ecartTeinte(teintes(G, /^repli/), teintes(Y, vrai)); expect(c.n).toBeGreaterThan(900); expect(c.part).toBe(0);
  });
  // sans matériau à elle, l'annexe portait l'atlas de `malesherbes` et ses murs lisaient celui d'`augustin`, coupé : ni les mêmes rangs ni le même dessin
  it('T1312 : les murs et les feuilles de `malesherbes` vus d’`augustin` lisent l’image que porte leur annexe', async () => {
    const d = path.resolve(__dirname, '../public/zones'), t = fs.readFileSync(path.join(d, fs.readdirSync(d).find(f => /^augustin-malesherbes-v\d+\.txt$/.test(f))), 'utf8');
    const b = Buffer.from(await decompresser(deBase64(t))), doc = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)).toString('utf8')), lues = new Set(doc.mats.flatMap(m => Object.values(m.tex)));
    expect(doc.tex.map(q => q.nom)).toContain('facade'); expect(doc.tex.map(q => q.nom).filter(n => !lues.has(n))).toEqual([]);
    for (const m of ['z-mur', 'z-mur-dos', 'z-feuilles']) { expect(doc.mailles.some(q => q.mat === m), m).toBe(true); expect(doc.mats.some(q => q.nom === m), m).toBe(true); }
  });
  // Entre `tronchet` et `vignon` ou `mathurins`, aucun triangle de mur commun : rien à y comparer. Avant, 26 % des saillies du boulevard avaient une autre couleur
  it('T1311 : du boulevard à la rue Tronchet, les mêmes murs et les mêmes saillies des deux côtés de la porte', () => {
    const E = n => entiere({ haussmann: sale, tronchet: suite.tronchet }[n], otees(n)), vrai = /^(?!loin|repli|voisin|porte)/, [T, H] = [E('tronchet'), E('haussmann')], loin = /^loin-haussmann/, chez = /^(repli|voisin)/;
    const c = ecartTeinte(teintes(T, loin), teintes(H, vrai)); expect(c.n).toBeGreaterThan(1500); expect(c.part).toBe(0);
    for (const [vue, de, n] of [[T, H, 500], [H, T, 70]]) { const u = ecartTeinte(teintes(vue, vue === T ? loin : chez, 'uv'), teintes(de, vrai, 'uv'), 0.001); expect(u.n).toBeGreaterThan(n); expect(u.part).toBe(0); }
  });
  // T1310 : avant, `maubeuge1` montrait `maubeuge2` avec son atlas sali (0,93 fois la lumière du vrai mur, médiane), et `maubeuge2` montrait `maubeuge1` avec le sien, propre
  it('T1310 : rue de Maubeuge, un mur dessiné des deux côtés d’une porte lit le même point de la même image', () => {
    for (const [p, e, chez, loin] of [['peletier', 'maubeuge1', 700, 380], ['maubeuge1', 'maubeuge2', 220, 480], ['maubeuge2', 'maubeuge3', 260, 90], ['maubeuge3', 'maubeuge4', 770, 300]]) {
      const vrai = n => new RegExp(`^${n}-murs`), image = n => empreinte(suite[n].tex.find(q => q.nom === 'facade')), a = ecartTeinte(points(suite[e], /^repli/), points(suite[p], vrai(p)), 0.001), b = ecartTeinte(points(suite[p], new RegExp(`^loin-${e}-`)), points(suite[e], vrai(e)), 0.001);
      expect(image(p), `${p} / ${e}`).toBe(image(e)); expect(a.n, `${p}, copié dans ${e}`).toBeGreaterThan(chez); expect(b.n, `${e}, vu de ${p}`).toBeGreaterThan(loin); expect([a.part, b.part], `${p} / ${e}`).toEqual([0, 0]); }
  });
  // `opera` / `garnier` n'y est pas : 5 et 13 triangles communs seulement, les deux paquets n'y dessinent pas les mêmes façades (B1708)
  it('T1296 : aux portes entre deux lieux salis, un immeuble dessiné des deux côtés a la même teinte', () => {
    const P = { haussmann: sale, opera, garnier, fayette, ...suite };
    // [parent, enfant, triangles communs exigés chez l'enfant, chez le parent] ; mesuré : 0 % partout. Avant T1296 : 14,4 % à `garnier` / `capucines`, 14,2 % à `fayette` / `peletier`
    const sali = n => empreinte(P[n].tex.find(q => q.nom === 'facade')) === SALIS[n]?.facade;
    for (const [p, e, chez, loin] of [['haussmann', 'opera', 2000, 2000], ['opera', 'fayette', 900, 180], ['garnier', 'capucines', 400, 500], ['capucines', 'montmartre', 600, 900], ['fayette', 'peletier', 900, 700], ['peletier', 'maubeuge1', 450, 180], ['maubeuge1', 'maubeuge2', 180, 400], ['maubeuge2', 'maubeuge3', 180, 100], ['maubeuge3', 'maubeuge4', 500, 700]]) {
      const vrai = /^(?!loin|repli|voisin|porte)/, a = ecartTeinte(teintes(P[e], /^repli/), teintes(P[p], vrai)), b = ecartTeinte(teintes(P[p], new RegExp(`^loin-${e}-`)), teintes(P[e], vrai));
      expect(a.n, `${p}, copié dans ${e}`).toBeGreaterThan(chez); expect(b.n, `${e}, vu de ${p}`).toBeGreaterThan(loin); expect(a.part, `${p}, copié dans ${e}`).toBeLessThan(0.01); expect(b.part, `${e}, vu de ${p}`).toBeLessThan(0.01);
      // T1310 : la couleur des sommets ne dit rien de l'image qu'ils lisent
      expect([sali(p), sali(e)], `atlas salis, ${p} / ${e}`).toEqual([true, true]); }
  });
});
