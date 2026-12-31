// T1270 : la saleté des façades (`style.salete`), peinte dans l'atlas et les couleurs des sommets, sur le boulevard Haussmann, autour de l'Opéra et rue La Fayette (T1291) ; les autres lieux suivront.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const LIEUX = path.resolve(__dirname, '../../tools/lieux');
const Z_PIED = 27.1, HAUT = 1.3, ATLAS = 46;
let sale, opera, propre, garnier, fayette;
beforeAll(async () => { sale = (await charger('haussmann')).paquet; opera = (await charger('opera')).paquet; propre = (await charger('havre')).paquet; garnier = (await charger('garnier')).paquet; fayette = (await charger('fayette')).paquet; });

/** Part des sous-faces des saillies dont la couleur change d'un sommet à l'autre (la suie vers le mur). */
function degrades(P) {
  let n = 0, d = 0;
  for (const m of P.mailles) { if (m.modele || !/^vcFlat/.test(m.mat) || /^(loin|repli|voisin|porte)/.test(m.nom) || !m.att.color) continue; const N = m.att.normal.a, C = m.att.color.a, I = m.idx.a ?? m.idx;
    for (let i = 0; i < I.length; i += 3) { const s = [I[i], I[i + 1], I[i + 2]]; if (s.some(v => N[v * 3 + 1] > -0.9)) continue; const c = s.map(v => C[v * 3]); n++; if (Math.min(...c) < 0.85 * Math.max(...c)) d++; } }
  return { n, part: d / n };
}
/** Sommets de mur qui lisent la bande des refends éclaboussés ; l'atlas d'`opera` a 32 rangs de moins dessous (`partage.VIDE`). */
const pieds = P => { const h = P.tex.find(t => t.nom === 'facade').h, b = Z_PIED / ATLAS * 2048 - (h < 2048 ? 32 : 0), c = b + HAUT / ATLAS * 2048;
  return P.mailles.filter(m => /^(haussmann|opera|havre)-murs/.test(m.nom)).reduce((t, m) => { const U = m.att.uv.a; let k = 0; for (let i = 1; i < U.length; i += 2) if (U[i] * h > b && U[i] * h < c) k++; return t + k; }, 0); };

/** Pour chaque triangle de mur posé au sol (assise basse) : lit-il la bande éclaboussée ? */
const auSol = (P, noms) => { const h = P.tex.find(t => t.nom === 'facade').h, b = Z_PIED / ATLAS * 2048 - (h < 2048 ? 32 : 0), c = b + HAUT / ATLAS * 2048, r = [];
  for (const m of P.mailles) { if (m.modele || !noms.test(m.nom) || !/^z-mur(-dos)?$/.test(m.mat)) continue; const A = m.att.position.a, U = m.att.uv.a, I = m.idx;
    for (let i = 0; i < I.length; i += 3) { const s = [I[i], I[i + 1], I[i + 2]], hs = s.map(v => A[v * 3 + 1]), haut = Math.max(...hs); if (Math.min(...hs) > 0.05 || haut < 1.15 || haut > 1.35) continue;
      r.push(s.every(v => U[v * 2 + 1] * h > b - 1 && U[v * 2 + 1] * h < c + 1)); } }
  return r; };
/** sha1 (dix premiers signes) des atlas salis publiés. */
const SALIS = { haussmann: ['facade 2ed3b6c9bd', 'magasins 7b90bb479e'], opera: ['facade 04f9e3c0a8', 'magasins f287998b34'], garnier: ['facade 7bbfec5246'], fayette: ['facade 7bbfec5246'] };

describe('T1270 : saleté des façades', () => {
  it('option éteinte partout, sauf au boulevard Haussmann et chez ses voisins salis', () => {
    const oui = fs.readdirSync(LIEUX).filter(n => fs.existsSync(`${LIEUX}/${n}/fiche.json`) && JSON.parse(fs.readFileSync(`${LIEUX}/${n}/fiche.json`, 'utf8')).paquet?.style?.salete);
    expect(oui).toEqual(['fayette', 'garnier', 'haussmann', 'opera']);
  });
  it('les dessous de balcon et de bandeau noircissent vers le mur, le pied du mur est éclaboussé ; pas dans un lieu propre (`havre`)', () => {
    const [a, o, b] = [sale, opera, propre].map(degrades); for (const q of [a, o, b]) expect(q.n).toBeGreaterThan(200);
    // mesuré : 35 % des sous-faces au boulevard, 18 % à l'Opéra (les autres sont des boutiques et des auvents), 0 dans `havre`
    expect(a.part).toBeGreaterThan(0.25); expect(o.part).toBeGreaterThan(0.12); expect(b.part).toBeLessThan(0.05);
    // 319 et 159 sommets
    expect(pieds(sale)).toBeGreaterThan(200); expect(pieds(opera)).toBeGreaterThan(100); expect(pieds(propre)).toBe(0);
  });
  // sans Pillow (GitHub ne l'a pas) : les octets de l'atlas. Celui de `havre`, dont il est tiré, est resté propre ; le masque (vitres, métal) est le même. Les pixels : `lieu-raccord-avant.test.mjs`
  it('l’atlas du boulevard est celui de `havre`, sali : même taille, même masque, autre image ; `havre` et `malesherbes` gardent la même', async () => {
    const tex = (p, n) => p.tex.find(q => q.nom === n), sha = q => createHash('sha1').update(q.data).digest('hex'), havre = (await charger('havre')).paquet, autre = (await charger('malesherbes')).paquet;
    for (const n of ['l', 'h']) expect(tex(sale, 'facade')[n]).toBe(tex(havre, 'facade')[n]);
    expect(sha(tex(sale, 'facade-m'))).toBe(sha(tex(havre, 'facade-m'))); expect(sha(tex(autre, 'facade'))).toBe(sha(tex(havre, 'facade'))); expect(sha(tex(sale, 'facade'))).not.toBe(sha(tex(havre, 'facade')));
  });
  // T1291 (B1682) : la liste des images salies relues à l'œil, pas celle des propres : une image propre de plus, ou repeinte, est refusée tant qu'on ne l'a pas regardée
  it('chaque atlas de façade d’un lieu sali est une image salie connue ; `garnier` et `fayette` ont la même', () => {
    const lu = Object.entries({ haussmann: sale, opera, garnier, fayette }).map(([n, p]) => [n, p.tex.filter(t => /^(facade|magasins)$/.test(t.nom)).map(t => `${t.nom} ${createHash('sha1').update(t.data).digest('hex').slice(0, 10)}`).sort()]);
    expect(Object.fromEntries(lu)).toEqual(SALIS);
  });
  it('porte de `garnier` : ses murs, et ceux d’`opera` vus de chez lui, lisent au sol le pied éclaboussé, comme `opera` (témoin : `havre`, aucun)', () => {
    const part = (P, f) => { const l = auSol(P, f); return [l.length, l.filter(Boolean).length / Math.max(1, l.length)]; };
    // mesuré : 266 triangles à 94 % et 12 à 100 % ; 0 % avec `garnier` v11. `opera` : 57 %, les trumeaux de ses boutiques gardent des refends propres (B1683)
    for (const [nom, P, f, min, q] of [['garnier', garnier, /^garnier-murs/, 150, 0.9], ['opera vu de garnier', garnier, /^repli-mur/, 8, 0.9], ['opera', opera, /^opera-murs/, 80, 0.5]]) { const [n, p] = part(P, f); expect(n, nom).toBeGreaterThan(min); expect(p, nom).toBeGreaterThan(q); }
    const [n, p] = part(propre, /^havre-murs/); expect(n).toBeGreaterThan(20); expect(p).toBe(0);
    // les sous-faces des saillies noircissent vers le mur
    expect(degrades(garnier).part).toBeGreaterThan(0.12);
  });
  it('porte de `fayette` : les façades d’`opera` vues de la rue La Fayette ont les couleurs d’`opera` ; les siennes sont salies aussi', () => {
    const M = new Map(), tri = (P, nom) => { const m = P.mailles.find(q => q.nom === nom), A = m.att.position.a, C = m.att.color.a, r = []; for (let i = 0; i < m.idx.length; i += 3) { const c = [0, 1, 2].map(k => { const j = m.idx[i + k] * 3; return { p: [0, 1, 2].map(q => Math.round(A[j + q] * 100)).join(), c: [C[j], C[j + 1], C[j + 2]] }; }).sort((a, b) => (a.p < b.p ? -1 : 1)); r.push([c.map(q => q.p).join(' '), c.map(q => q.c)]); } return r; };
    for (const [k, c] of tri(opera, 'opera-volumes')) M.has(k) ? M.get(k).push(c) : M.set(k, [c]);
    const communs = tri(fayette, 'repli-volumes').filter(([k]) => M.has(k)), autres = communs.filter(([k, c]) => !M.get(k).some(d => d.every((s, i) => s.every((v, j) => Math.abs(v - c[i][j]) < 0.05))));
    // mesuré : 1 225 triangles communs, 18 % d'une autre couleur avec `fayette` v20, 0 avec v21
    expect(communs.length).toBeGreaterThan(800); expect(autres.length / communs.length).toBeLessThan(0.01);
    expect(degrades(fayette).part).toBeGreaterThan(0.12); const l = auSol(fayette, /^fayette-murs/); expect(l.length).toBeGreaterThan(20); expect(l.filter(Boolean).length / l.length).toBeGreaterThan(0.9);
  });
});
