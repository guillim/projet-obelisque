// B961 : les façades de la rue La Fayette telles que le paquet les porte. `style.variantes` donne quatre hauts de maison, deux voisines n'ayant
// jamais le même haut travaillé ; `style.rdc_sobre` « retours » met refends, croisées et portes au bas des fronts et des retours sur les rues de côté.
// Échoue sur `fayette` v16 : arcades et boutiques peintes au bas des retours, glaces d'étage d'une seule teinte (`style.recente.reflet`).
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const lire = f => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/fayette/${f}`, import.meta.url), 'utf8'));
const style = lire('fiche.json').paquet.style, { rangees } = lire('rangees.json');
// l'atlas des façades (`maisons.py`, `zones_royale_facades.py`) : 23 m sur 46, le rez-de-chaussée dessiné de 0 à 3,56 m, les vitrines à 35,5 m, les refends à 38,9 m
const AL = 23, AH = 46;
let P;

/** Sommets { i, a, pr, z, face, u, v, c } des maillages `re` devant la rangée `r` : rang, abscisse le long du front,
 * avancée, hauteur, part de la normale tournée vers la rue, place dans l'atlas (m) ou couleur. */
function devant(r, re) {
  const [x0, y0, x1, y1, nx0, ny0] = r, L = Math.hypot(x1 - x0, y1 - y0), tx = (x1 - x0) / L, ty = (y1 - y0) / L, V = [];
  // la normale de `rangees.json` est arrondie au millième : sur 90 m de front, elle décale de 5 cm
  const g = Math.sign(ty * nx0 - tx * ny0), nx = g * ty, ny = -g * tx;
  for (const m of P.mailles.filter(q => re.test(q.nom))) {
    const p = m.att.position.a, uv = m.att.uv?.a, col = m.att.color?.a, n = m.att.normal.a;
    for (let i = 0; i < p.length / 3; i++) {
      const x = p[3 * i] - x0, y = -p[3 * i + 2] - y0, a = x * tx + y * ty, pr = x * nx + y * ny;
      if (a > -0.05 && a < L + 0.05 && Math.abs(pr) < 4) V.push({ i, a, pr, face: n[3 * i] * nx - n[3 * i + 2] * ny, z: p[3 * i + 1], u: uv && uv[2 * i] * AL, v: uv && uv[2 * i + 1] * AH, c: col && [col[3 * i], col[3 * i + 1], col[3 * i + 2]] });
    }
  }
  return V;
}

beforeAll(async () => { ({ paquet: P } = await charger('fayette')); });
// les rangées à toit de 3,4 m ferment la vue au bout des îlots, à 50 m de la rue : on ne les longe pas
// (l'immeuble récent et ses deux retours n'ont ni refend ni atlas)
const maisons = rangees.filter(r => r[8] !== 3.4), GRAINE = 6, FRONTS = [3, 6, 15, 132], RECENT = 119, RETOURS = [11, 96];

describe('B961 : façades de la rue La Fayette', () => {
  it('le bas de chaque rangée est fait de refends, sans arcade ni boutique peinte', () => {
    const peints = [], nus = [];
    for (const r of maisons.filter(q => ![RECENT, ...RETOURS].includes(q[GRAINE]))) {
      const V = devant(r, /^fayette-murs/).filter(q => q.face > 0.9 && Math.abs(q.pr) < 0.3 && q.z < 3.5);
      // bande des vitrines : les cases 6 et 7 sont des portes d'immeuble, les six autres des boutiques
      const mauvais = V.filter(q => q.v < 3.5 || q.v > 35.4 && q.v < 38.89 && q.u < 6 * AL / 8);
      if (mauvais.length) peints.push(`${r[GRAINE]} : ${mauvais.length}`);
      // T1291 : au sol, le rang de refends éclaboussé (`facades.Z_PIED`), plus celui qui est propre
      if (!V.some(q => q.z < 0.02 && q.v > 27.09 && q.v < 28.41)) nus.push(r[GRAINE]);
    }
    expect(peints).toEqual([]); expect(nus).toEqual([]);
  });

  it('les fronts longés portent quatre hauts de maison, jamais deux fois de suite le même haut travaillé', () => {
    const n = [0, 0, 0, 0];
    for (const r of rangees.filter(q => FRONTS.includes(q[GRAINE]))) {
      const V = devant(r, /^fayette-(mobilier|pierre)/), M = devant(r, /^fayette-murs/);
      const hauts = r[7].map(([s0, s1, h]) => {
        const dans = L => L.filter(q => q.a > s0 + 0.05 && q.a < s1 - 0.05);
        // persiennes à 5 cm du mur ; croisées de l'étage en retrait de 1,48 m ; second rang de lucarnes du haut comble
        if (dans(V).filter(q => Math.abs(q.pr - 0.05) < 0.006 && q.z > 5 && q.z < h).length > 100) return 1;
        if (dans(M).some(q => Math.abs(q.pr + 1.48) < 0.01 && q.z > h + 0.3 && q.z < h + 2.4)) return 2;
        return dans(V).filter(q => q.pr < -1 && q.pr > -3 && q.z > h + 2.2 && q.z < h + 4.2).length > 30 ? 3 : 0;
      });
      hauts.forEach((v, i) => { n[v]++; if (v && i) expect(v, `rangée ${r[GRAINE]}, maison ${i}`).not.toBe(hauts[i - 1]); });
    }
    expect(n).toEqual([9, 4, 2, 2]);
  });

  it("les glaces d'étage de l'immeuble récent portent un reflet en dégradé", () => {
    const r = rangees.find(q => q[GRAINE] === RECENT), V = devant(r, /^fayette-mobilier/).filter(q => Math.abs(q.pr + 0.06) < 0.006 && q.z > 4.6);
    let fondues = 0, unies = 0;
    for (let i = 0; i + 3 < V.length; i++) {
      const q = V.slice(i, i + 4);
      if (q[3].i !== q[0].i + 3 || q[0].z !== q[1].z || q[2].z !== q[3].z || q[2].z - q[0].z < 0.3) continue;
      if (Math.abs(q[0].c[2] - q[2].c[2]) > 0.002) fondues++; else unies++;
      i += 3;
    }
    expect(fondues, `${fondues} en dégradé, ${unies} d'une teinte`).toBeGreaterThan(4 * Math.max(1, unies));
  });
});
