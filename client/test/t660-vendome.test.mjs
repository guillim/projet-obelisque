// T660 (Vendôme) : la colonne de la place Vendôme lue dans son paquet : ses 44,3 m, le fût en spirale continue (une bande en hélice de 22 pas qui lit
// les quatre frises de son image, pas des anneaux), le modèle de loin à la même silhouette, l'emprise pleine qui la contient, et les deux
// entrées (Chancellerie, hôtel). Mesures : tools/lieux/commun/colonne_vendome.py.
import { beforeAll, expect, it } from 'vitest';
import fs from 'node:fs';
import { charger } from './lieu/index.mjs';

const FICHE = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/vendome/fiche.json', import.meta.url), 'utf8')), ST = FICHE.paquet.style, O = ST.ordonnance;
const [CX, CY, CAP] = ST.repere, A = (CAP - 90) * Math.PI / 180, ca = Math.cos(A), sa = Math.sin(A);
const lieu = (x, y) => [(x - CX) * ca + (y - CY) * sa, (y - CY) * ca - (x - CX) * sa];
const HAUT = 44.3, Z_FUT = 7.7, PAS = 1.22, TOURS = 22, Z_CHAP = Z_FUT + TOURS * PAS, V_PANNEAUX = 256 / 768, V_BANDE = 128 / 768, DEMI_DE = 2.95, PORTEE = 45;
const TRAVEES = { L: 27, C: 5, D: 9 };
let L, fut, pres, loin, copie;
const haut = m => { const p = m.att.position.a; let h = -Infinity; for (let i = 1; i < p.length; i += 3) h = Math.max(h, p[i]); return h; };
// plus grand écart à l'axe, en x ou en y, entre deux hauteurs (modèle : axe à l'origine)
const large = (m, z0, z1) => { const p = m.att.position.a; let r = 0; for (let i = 0; i < p.length; i += 3) if (p[i + 1] >= z0 && p[i + 1] <= z1) r = Math.max(r, Math.abs(p[i]), Math.abs(p[i + 2])); return r; };
const devant = (rang, travee, avance) => { const [x0, y0, x1, y1, g] = O.fronts[rang], l = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / l, (y1 - y0) / l], s = (travee + 0.5) * l / TRAVEES[g]; return [x0 + t[0] * s + t[1] * avance, y0 + t[1] * s - t[0] * avance]; };
const pres_de = (p, r, tag) => L.paquet.sim.solides.filter(s => s.tag === tag && Math.hypot(lieu(s.x, s.y)[0] - p[0], lieu(s.x, s.y)[1] - p[1]) < r).length;
beforeAll(async () => {
  L = await charger('vendome'); const M = L.paquet.mailles;
  fut = M.find(m => m.nom === 'vendome-colonne'); pres = M.find(m => m.nom === 'colonne'); loin = M.find(m => m.nom === 'colonne-loin'); copie = L.paquet.inst.find(i => i.nom === 'i-colonne');
}, 60_000);

it('la colonne est là, à 44,3 m, sur son axe', () => {
  expect(fut, 'fût').toBeTruthy(); expect(pres, 'bronze').toBeTruthy(); expect(copie, 'copie').toBeTruthy();
  expect(Math.abs(haut(pres) - HAUT)).toBeLessThan(0.05);
  const [x, y] = lieu(copie.poses[0], -copie.poses[2]); expect(Math.hypot(x - O.centre[0], y - O.centre[1])).toBeLessThan(0.05); expect(copie.poses[1]).toBe(0);
  // le fût monte du dé au chapiteau, et son pied a le diamètre mesuré sur photo (3,6 m environ)
  const p = fut.att.position.a; let bas = 0, zmax = 0;
  for (let i = 0; i < p.length; i += 3) { const [u, v] = lieu(p[i], -p[i + 2]), r = Math.hypot(u - O.centre[0], v - O.centre[1]); zmax = Math.max(zmax, p[i + 1]); if (Math.abs(p[i + 1] - Z_FUT) < 0.02) bas = Math.max(bas, r); }
  expect(Math.abs(zmax - Z_CHAP)).toBeLessThan(0.02); expect(bas * 2).toBeGreaterThan(3.5); expect(bas * 2).toBeLessThan(3.75);
});

it('le fût est une spirale continue de 22 tours qui lit quatre frises, pas des anneaux', () => {
  const p = fut.att.position.a, t = fut.att.uv.a, tours = new Set(), frises = new Set(); let pieds = 0, justes = 0;
  for (let i = 0; i < p.length / 3; i++) {
    const z = p[3 * i + 1], v = t[2 * i + 1]; if (z < Z_FUT - 0.01 || v < V_PANNEAUX) continue;
    const [x, y] = lieu(p[3 * i], -p[3 * i + 2]), a = Math.atan2(y - O.centre[1], x - O.centre[0]), tour = ((a / (2 * Math.PI)) % 1 + 1) % 1, u = t[2 * i];
    // l'abscisse de l'image est l'angle autour du fût (le gain du côté à l'ombre y est cuit)
    expect(Math.min(Math.abs(u - tour), 1 - Math.abs(u - tour))).toBeLessThan(0.01);
    const f = (v - V_PANNEAUX) / V_BANDE; frises.add(Math.floor(f + 1e-6));
    if (f % 1 > 0.03 || z > Z_CHAP - 0.01) continue;
    // le pied de chaque frise monte d'un pas par tour : (z − pied du fût) / pas − tour est un entier, le rang du tour
    const k = (z - Z_FUT) / PAS - u; pieds++; if (Math.abs(k - Math.round(k)) < 0.03) { justes++; tours.add(Math.round(k)); }
  }
  expect(pieds).toBeGreaterThan(TOURS * 20); expect(justes / pieds).toBeGreaterThan(0.98); expect(tours.size).toBeGreaterThanOrEqual(TOURS); expect([...frises].sort()).toEqual([0, 1, 2, 3]);
  const img = L.paquet.tex.find(x => x.nom === 'colonne'), mat = L.paquet.mats.find(m => m.nom === 'z-colonne'), mur = L.paquet.mats.find(m => m.nom === 'z-mur');
  expect([img.l, img.h]).toEqual([1024, 768]); expect(mat.tex.map).toBe('colonne'); expect(mat.base).toBe(mur.base); expect(fut.mat).toBe('z-colonne');
});

it('de loin, un bronze léger à la même silhouette', () => {
  expect(copie.niveaux).toEqual([['colonne-loin', PORTEE]]);
  // la statue est à plus de 40 m du sol : la bascule se fait toujours à plus de 45 m d'elle
  expect(loin.tri).toBeLessThan(pres.tri * 0.5); expect(Math.abs(haut(loin) - haut(pres))).toBeLessThan(0.1);
  for (const [z0, z1] of [[5.9, 6.9], [Z_CHAP, Z_CHAP + 1.8], [Z_CHAP + 1.8, Z_CHAP + 5.7]]) expect(Math.abs(large(loin, z0, z1) - large(pres, z0, z1)), `largeur entre ${z0} et ${z1} m`).toBeLessThan(0.12);
  expect(fut.tri + pres.tri, 'coût de près').toBeLessThan(6000);
});

it('la colonne tient dans son emprise pleine', () => {
  const c = O.colonne, s = L.paquet.sim.solides.find(s => Math.hypot(lieu(s.x, s.y)[0] - O.centre[0], lieu(s.x, s.y)[1] - O.centre[1]) < 0.2 && Math.min(s.hw, s.hh) > c - 0.1);
  expect(s, 'solide de 14 × 14 m').toBeTruthy();
  const p = fut.att.position.a; for (let i = 0; i < p.length; i += 3) { const [x, y] = lieu(p[i], -p[i + 2]); expect(Math.max(Math.abs(x - O.centre[0]), Math.abs(y - O.centre[1]))).toBeLessThan(DEMI_DE + 0.02); }
  expect(large(pres, 0, HAUT)).toBeLessThan(c); expect(large(pres, 0, 2)).toBeGreaterThan(c - 0.3);
});

it('la Chancellerie a ses potelets à chaîne, l\'hôtel sa marquise et ses buis', () => {
  const [rc, c0, c1] = O.chancellerie, [rh, h0, h1] = O.hotel;
  // neuf potelets et six chaînes pleines (la porte reste ouverte), à moins de 12 m du milieu de l'avant-corps
  expect(pres_de(devant(rc, (c0 + c1) / 2, 3.9), 12, 'zone-potelet')).toBe(15);
  const h = devant(rh, (h0 + h1) / 2, 1.5); expect(pres_de(h, 4, 'zone-potelet')).toBe(2); expect(pres_de(h, 4, 'zone-corbeille')).toBe(2);
});

it('le paquet reste dans le budget de l\'étape', () => {
  const f = new URL(`../public/zones/vendome-v${FICHE.paquet.version}.txt`, import.meta.url); expect(FICHE.paquet.version).toBeGreaterThanOrEqual(4);
  expect(fs.statSync(f).size).toBeLessThan(1_500_000); expect(L.paquet.mailles.filter(m => !m.modele).length + L.paquet.inst.length).toBeLessThanOrEqual(20);
});
