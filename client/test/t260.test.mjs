// T260 : la rue Royale et la Madeleine aux cotes du relevé (docs/details-royale-tuileries.md, § 2). Ce que la place montre de
// loin (lointain.ts, decor/palais.ts) et ce que le paquet de la zone pose de près disent les mêmes cotes : rien ne saute au relais.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { nomPaquet, ROYALE_MURS, ZONES } from '@shared/zones';
import { fermerZone, ouvrirZone, SLAB_H, surfaceAt } from '@shared/world';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { reunir } from './blocs-zone.mjs';
import { MADELEINE, ROYALE_HAUT, ROYALE_REBOND } from '../src/lointain';

const CAT = ZONES.find(z => z.nom === 'royale'), texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const maille = nom => reunir(paquet, nom), tex = nom => paquet.tex.find(t => t.nom === nom);
// sommets d'un maillage dans le repère de la simulation : [x, y, hauteur]
const points = m => { const p = m.att.position.a, q = []; for (let i = 0; i < p.length; i += 3) q.push([p[i], -p[i + 2], p[i + 1]]); return q; };
const bornes = (q, k) => [Math.min(...q.map(p => p[k])), Math.max(...q.map(p => p[k]))];
/** Texel de la texture `nom` sous le point (x, y) du sol à la hauteur h : le triangle de `royale-sol` qui le contient donne ses UV. */
function texel(nom, x, y, h) {
  const m = maille('royale-sol'), P = points(m), uv = m.att.uv.a, t = tex(nom);
  for (let i = 0; i < m.idx.length; i += 3) {
    const [a, b, c] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]], [A, B, C] = [P[a], P[b], P[c]];
    // T284 : le sol porte aussi des pans debout (murs de fond derrière les façades) ; seuls les triangles à plat à cette hauteur comptent
    if (Math.abs(A[2] - h) > 1e-3 || Math.abs(B[2] - h) > 1e-3 || Math.abs(C[2] - h) > 1e-3) continue;
    const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]), wa = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (y - C[1])) / d, wb = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (y - C[1])) / d, wc = 1 - wa - wb;
    if (wa < 0 || wb < 0 || wc < 0) continue;
    const u = wa * uv[2 * a] + wb * uv[2 * b] + wc * uv[2 * c], v = wa * uv[2 * a + 1] + wb * uv[2 * b + 1] + wc * uv[2 * c + 1];
    const px = Math.floor((u - Math.floor(u)) * t.l), py = Math.floor((v - Math.floor(v)) * t.h), k = (py * t.l + px) * t.c;
    return [...t.data.slice(k, k + t.c)];
  }
  throw new Error(`aucun triangle de sol sous (${x}, ${y}) à la hauteur ${h}`);
}

describe('T260 : rue Royale et Madeleine aux cotes du relevé', () => {
  it('église : centrée à y = 561,7, plancher à 4,4 m, faîte à 36,2 m, marches de y = 497,5 à 625,9 ; elle enveloppe le temple lointain de la place', () => {
    const Q = [...points(maille('royale-eglise')), ...points(maille('royale-eglise-dos'))], corps = paquet.sim.solides.find(s => s.tag === 'zone-eglise'), marches = paquet.sim.solides.filter(s => s.tag === 'zone-marches');
    expect(corps.y).toBeCloseTo(561.7, 2); expect(corps.y).toBeCloseTo(MADELEINE.y, 2);
    const [y0, y1] = bornes(Q, 1), [, haut] = bornes(Q, 2), [x0, x1] = bornes(Q, 0);
    // (les massifs qui encadrent les marches ont une moulure de 0,1 m)
    expect(y0).toBeCloseTo(497.5 - 0.1, 1); expect(y1).toBeCloseTo(625.9 + 0.1, 1); expect(haut).toBeGreaterThan(36.15); expect(haut).toBeLessThan(36.3);
    expect((y0 + y1) / 2).toBeCloseTo(MADELEINE.y, 1); expect(-x0).toBeCloseTo(x1, 2);
    expect(marches.length).toBe(2);
    // la grille de l'enclos laisse le portail de l'axe ouvert, devant et derrière
    const grille = paquet.sim.solides.filter(s => s.tag === 'zone-grille'); expect(grille.length).toBe(6);
    for (const g of grille) expect(Math.abs(g.x) - g.hw).toBeGreaterThan(4.5); expect(marches[0].y - marches[0].hh).toBeCloseTo(497.5, 2); expect(marches[1].y + marches[1].hh).toBeCloseTo(625.9, 2);
    // le temple lointain reste dessiné sous l'église : socle, faîte et fûts juste en dedans des siens (de 0,05 à 0,3 m)
    const loinX = (MADELEINE.w + MADELEINE.debord) / 2, loinY = (MADELEINE.d + MADELEINE.debord) / 2, faite = MADELEINE.socle + MADELEINE.col + MADELEINE.ent + MADELEINE.fronton;
    for (const [dedans, dehors] of [[loinX, corps.hw], [loinY, corps.hh], [faite, haut], [MADELEINE.socle, 4.43]]) { expect(dehors - dedans).toBeGreaterThan(0.02); expect(dehors - dedans).toBeLessThan(0.8); }
    // fûts : à l'axe de chaque colonne de face du temple lointain, les sommets du fût de la zone sont tous plus loin que son rayon
    const pas = (MADELEINE.w - 3.4) / (MADELEINE.nf - 1), ys = MADELEINE.y - MADELEINE.d / 2 + 1.7;
    for (let k = 0; k < MADELEINE.nf; k++) {
      const cx = -MADELEINE.w / 2 + 1.7 + k * pas, fut = Q.filter(p => p[2] > 5.3 && p[2] < 21.9 || (Math.abs(p[2] - 22) < 0.05 || Math.abs(p[2] - 5.18) < 0.01) ? Math.hypot(p[0] - cx, p[1] - ys) < 0.96 : false);
      expect(fut.length).toBeGreaterThanOrEqual(48);
      const r = fut.map(p => Math.hypot(p[0] - cx, p[1] - ys)); expect(Math.min(...r)).toBeGreaterThan(MADELEINE.rayon + 0.05); expect(Math.max(...r)).toBeLessThan(0.96);
    }
  });
  it('façades aux plans du relevé : 16 m sous la corniche au sud du carrefour, comme les murs et les combles lointains de la place ; au nord des immeubles distincts de 4 à 7 étages, dont le lointain porte la hauteur moyenne', () => {
    // T302 : les immeubles du second ton de pierre ont leurs maillages (`-b`)
    const Q = ['royale-murs', 'royale-murs-dos', 'royale-murs-ombre', 'royale-murs-b', 'royale-murs-dos-b', 'royale-murs-ombre-b'].flatMap(n => points(maille(n))), distinctes = new Set();
    for (const [k, [ya, yb, xo, xe]] of ROYALE_MURS.entries()) for (const x of [-xo, xe]) {
      // (à 14 m des bouts : les toits des immeubles en retour ont des sommets dans ce plan)
      const mur = Q.filter(p => Math.abs(p[0] - x) < 0.005 && p[1] > ya + 14 && p[1] < yb - 14);
      expect(mur.length).toBeGreaterThan(8);
      const hauts = [...new Set(mur.filter(p => p[2] > 1).map(p => +p[2].toFixed(2)))].sort((a, b) => a - b), toit = Q.filter(p => Math.sign(p[0]) === Math.sign(x) && Math.abs(p[0]) > Math.abs(x) + 0.2 && Math.abs(p[0]) < Math.abs(x) + 13 && p[1] > ya + 6 && p[1] < yb - 6);
      if (k === 0) {
        // une seule ordonnance, et le comble en retrait jusqu'au faîte
        // (les sommets plus bas sont ceux de la ligne d'ombre taillée dans le mur)
        expect(hauts.at(-1)).toBeCloseTo(ROYALE_HAUT[0][0], 3); expect(Math.max(...toit.map(p => p[2]))).toBeCloseTo(ROYALE_HAUT[0][1], 3);
      } else {
        // immeubles distincts : plusieurs hauteurs de corniche par côté, de 16,8 m (5 étages) à 23 m (7), autour de celle du lointain
        for (const h of hauts) distinctes.add(h);
        expect(hauts.length).toBeGreaterThanOrEqual(2); expect(hauts[0]).toBeGreaterThan(16.7); expect(hauts.at(-1)).toBeLessThan(23.05);
        expect(hauts[0]).toBeLessThan(ROYALE_HAUT[1][0]); expect(hauts.at(-1)).toBeGreaterThan(ROYALE_HAUT[1][0]);
        expect(Math.max(...toit.map(p => p[2]))).toBeGreaterThan(ROYALE_HAUT[1][1]); expect(Math.max(...toit.map(p => p[2]))).toBeLessThan(ROYALE_HAUT[1][1] + 2.5);
      }
    }
    expect(distinctes.size).toBeGreaterThanOrEqual(3);
  });
  it('bordures : chaussée de −8,7 à 9,3 m au sud du carrefour, de −13,4 à 14,4 m au nord (±0,2 m de chaque ligne)', () => {
    ouvrirZone(paquet.sim, CAT.porte);
    try {
      for (const [y, o, e] of [[300, -8.7, 9.3], [230, -8.7, 9.3], [420, -13.4, 14.4]]) {
        expect([surfaceAt(o + 0.2, y), surfaceAt(o - 0.2, y), surfaceAt(e - 0.2, y), surfaceAt(e + 0.2, y)]).toEqual(['road', 'walk', 'road', 'walk']);
      }
    } finally { fermerZone(CAT.nom, CAT.porte); }
  });
  it('sol : chaussée en pavés en éventail (canal rouge du masque), enrobé au seul carrefour Saint-Honoré, dalles sur les trottoirs ; l\'ombre cuite laisse la part de soleil renvoyée par les façades', () => {
    expect(texel('sol-m', 0, 300, 0).slice(0, 3)).toEqual([255, 0, 0]); expect(texel('sol-m', 0, 420, 0).slice(0, 3)).toEqual([255, 0, 0]); expect(texel('sol-m', 40, 480, 0).slice(0, 3)).toEqual([255, 0, 0]);
    expect(texel('sol-m', 0, 356, 0).slice(0, 3)).toEqual([0, 0, 255]);
    expect(texel('sol-m', 11.5, 300, SLAB_H).slice(0, 3)).toEqual([0, 255, 0]); expect(texel('sol-m', -40, 560, SLAB_H).slice(0, 3)).toEqual([0, 255, 0]);
    // ombre : au milieu de la rue, à l'ombre des immeubles de l'ouest ; au soleil devant la place de la Madeleine
    const pleine = Math.round((1 - ROYALE_REBOND) * 255);
    expect(Math.abs(texel('sol', -4, 300, 0)[1] - pleine)).toBeLessThanOrEqual(1); expect(texel('sol', -10, 484, 0)[1]).toBe(0);
    let max = 0; const s = tex('sol'); for (let i = 1; i < s.data.length; i += 2) if (s.data[i] > max) max = s.data[i];
    expect(Math.abs(max - pleine)).toBeLessThanOrEqual(1);
  });
});
